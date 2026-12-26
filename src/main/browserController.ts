import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import type { BrowserPreference, Rect } from '../shared/types';
import type { RectResult, Win32Bridge } from './win32Bridge';

export type BrowserKind = 'chrome' | 'edge';

export interface DetectedBrowser {
  kind: BrowserKind;
  name: string;
  exeName: string;
  exePath: string;
}

function getCandidatePaths(): Array<{ kind: BrowserKind; name: string; exeName: string; paths: string[] }> {
  const pf = process.env.ProgramFiles ?? 'C:\\Program Files';
  const pf86 = process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)';
  const localAppData = process.env.LocalAppData ?? '';

  return [
    {
      kind: 'chrome',
      name: 'Google Chrome',
      exeName: 'chrome.exe',
      paths: [
        path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        ...(localAppData
          ? [path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe')]
          : []),
      ],
    },
    {
      kind: 'edge',
      name: 'Microsoft Edge',
      exeName: 'msedge.exe',
      paths: [
        path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      ],
    },
  ];
}

export function detectBrowsers(): DetectedBrowser[] {
  const found: DetectedBrowser[] = [];
  for (const candidate of getCandidatePaths()) {
    const exePath = candidate.paths.find((p) => fs.existsSync(p));
    if (exePath) {
      found.push({
        kind: candidate.kind,
        name: candidate.name,
        exeName: candidate.exeName,
        exePath,
      });
    }
  }
  return found;
}

export function resolveBrowser(pref: BrowserPreference): DetectedBrowser | null {
  const detected = detectBrowsers();
  if (detected.length === 0) {
    return null;
  }
  if (pref === 'chrome' || pref === 'edge') {
    const exact = detected.find((b) => b.kind === pref);
    if (exact) {
      return exact;
    }
  }
  return detected[0];
}

export function opacityToAlpha(opacity: number): number {
  const clamped = Math.min(1.0, Math.max(0.01, opacity));
  return Math.max(3, Math.min(255, Math.round(clamped * 255)));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class BrowserController {
  private readonly bridge: Win32Bridge;
  private readonly baseProfileRoot: string;

  private activeBrowser: DetectedBrowser | null = null;
  private browserPid: number | null = null;
  private readonly keyHwnds = new Map<string, number>();
  private activeKey: string | null = null;

  constructor(bridge: Win32Bridge, baseProfileRoot: string) {
    this.bridge = bridge;
    this.baseProfileRoot = baseProfileRoot;
  }

  getDetectedBrowser(pref: BrowserPreference): DetectedBrowser | null {
    return resolveBrowser(pref);
  }

  getActiveKey(): string | null {
    return this.activeKey;
  }

  getActiveHwnd(): number | null {
    if (!this.activeKey) {
      return null;
    }
    return this.keyHwnds.get(this.activeKey) ?? null;
  }

  getProfileDir(kind: BrowserKind): string {
    return path.join(this.baseProfileRoot, `browser-profile-${kind}`);
  }

  private async resolveActivePid(browser: DetectedBrowser): Promise<number | null> {
    const profileDir = this.getProfileDir(browser.kind);
    if (this.browserPid !== null) {
      try {
        const wins = await this.bridge.listWindows(this.browserPid);
        if (wins.length > 0) {
          return this.browserPid;
        }
      } catch {
        // Fall through to process lookup.
      }
    }
    const foundPid = await this.bridge.findBrowserPid(profileDir, browser.exeName);
    this.browserPid = foundPid;
    return foundPid;
  }

  private async launchBrowserWindow(
    browser: DetectedBrowser,
    url: string,
    physBounds: Rect
  ): Promise<number> {
    const profileDir = this.getProfileDir(browser.kind);
    fs.mkdirSync(profileDir, { recursive: true });

    let pid = await this.resolveActivePid(browser);
    const knownHwnds = new Set<number>(this.keyHwnds.values());
    if (pid !== null) {
      const existingWins = await this.bridge.listWindows(pid);
      for (const w of existingWins) {
        knownHwnds.add(w.hwnd);
      }
    }

    // Clean launch flags ONLY — NO --remote-debugging-port and NO --enable-automation
    // so Google OAuth recognizes this as a genuine trusted browser.
    const args = [
      `--user-data-dir=${profileDir}`,
      `--app=${url}`,
      `--window-size=${Math.max(320, Math.round(physBounds.width))},${Math.max(240, Math.round(physBounds.height))}`,
      `--window-position=${Math.round(physBounds.x)},${Math.round(physBounds.y)}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-session-crashed-bubble',
    ];

    const child = spawn(browser.exePath, args, {
      detached: true,
      stdio: 'ignore',
      windowsHide: false,
    });
    child.unref();

    const startedAt = Date.now();
    const timeoutMs = 12000;
    let candidatePid: number | null = pid ?? (child.pid ?? null);

    while (Date.now() - startedAt < timeoutMs) {
      await sleep(150);

      // Re-resolve the owning browser process if Chrome handed off to an existing process.
      if (candidatePid === null || Date.now() - startedAt > 500) {
        const discovered = await this.bridge.findBrowserPid(profileDir, browser.exeName);
        if (discovered !== null) {
          candidatePid = discovered;
          this.browserPid = discovered;
        }
      }

      if (candidatePid === null) {
        continue;
      }

      const windows = await this.bridge.listWindows(candidatePid);
      const fresh = windows.find((w) => !knownHwnds.has(w.hwnd));
      if (fresh) {
        this.browserPid = candidatePid;
        return fresh.hwnd;
      }
    }

    throw new Error(`Timed out waiting for ${browser.name} window to open`);
  }

  async showKey(
    pref: BrowserPreference,
    key: string,
    url: string,
    physBounds: Rect,
    opacity: number,
    focus: boolean
  ): Promise<{ browser: DetectedBrowser; hwnd: number; rect: Rect; launched: boolean }> {
    const browser = resolveBrowser(pref);
    if (!browser) {
      throw new Error('Neither Google Chrome nor Microsoft Edge was found on this PC.');
    }

    if (this.activeBrowser && this.activeBrowser.kind !== browser.kind) {
      await this.closeAll();
    }
    this.activeBrowser = browser;

    // Hide other provider windows while keeping them alive (no reload on switch).
    for (const [k, hwnd] of this.keyHwnds.entries()) {
      if (k !== key) {
        try {
          await this.bridge.hide(hwnd);
        } catch {
          // Ignore stale HWND.
        }
      }
    }

    let hwnd = this.keyHwnds.get(key) ?? null;
    let launched = false;
    if (hwnd !== null) {
      const check = await this.bridge.getRect(hwnd);
      if (!check.exists) {
        this.keyHwnds.delete(key);
        hwnd = null;
      }
    }

    if (hwnd === null) {
      hwnd = await this.launchBrowserWindow(browser, url, physBounds);
      this.keyHwnds.set(key, hwnd);
      launched = true;
    }

    this.activeKey = key;
    const rect = await this.bridge.adoptAndShow(
      hwnd,
      physBounds,
      opacityToAlpha(opacity),
      focus,
      true
    );
    return { browser, hwnd, rect, launched };
  }

  async reopenKey(
    pref: BrowserPreference,
    key: string,
    url: string,
    physBounds: Rect,
    opacity: number
  ): Promise<{ browser: DetectedBrowser; hwnd: number; rect: Rect; launched: boolean }> {
    const existing = this.keyHwnds.get(key);
    if (existing !== undefined) {
      try {
        await this.bridge.closeWindow(existing);
      } catch {
        // Ignore.
      }
      this.keyHwnds.delete(key);
      await sleep(250);
    }
    return this.showKey(pref, key, url, physBounds, opacity, true);
  }

  async openCustomUrl(
    pref: BrowserPreference,
    url: string,
    physBounds: Rect,
    opacity: number
  ): Promise<{ browser: DetectedBrowser; hwnd: number; rect: Rect; launched: boolean }> {
    return this.reopenKey(pref, 'custom', url, physBounds, opacity);
  }

  async setActiveOpacity(opacity: number): Promise<void> {
    const hwnd = this.getActiveHwnd();
    if (hwnd !== null) {
      await this.bridge.setOpacity(hwnd, opacityToAlpha(opacity));
    }
  }

  async setActiveBounds(physBounds: Rect): Promise<void> {
    const hwnd = this.getActiveHwnd();
    if (hwnd !== null) {
      await this.bridge.setBounds(hwnd, physBounds);
    }
  }

  async getActiveRect(): Promise<RectResult | null> {
    const hwnd = this.getActiveHwnd();
    if (hwnd === null) {
      return null;
    }
    return this.bridge.getRect(hwnd);
  }

  async hasActivePopup(): Promise<boolean> {
    if (this.browserPid === null) {
      return false;
    }
    try {
      const windows = await this.bridge.listWindows(this.browserPid);
      const known = new Set<number>(this.keyHwnds.values());
      return windows.some((w) => w.visible && !known.has(w.hwnd));
    } catch {
      return false;
    }
  }

  async hideAll(): Promise<void> {
    for (const hwnd of this.keyHwnds.values()) {
      try {
        await this.bridge.hide(hwnd);
      } catch {
        // Ignore.
      }
    }
  }

  async closeAll(): Promise<void> {
    for (const hwnd of this.keyHwnds.values()) {
      try {
        await this.bridge.closeWindow(hwnd);
      } catch {
        // Ignore.
      }
    }
    this.keyHwnds.clear();
    this.activeKey = null;
    this.browserPid = null;
    this.activeBrowser = null;
  }
}
