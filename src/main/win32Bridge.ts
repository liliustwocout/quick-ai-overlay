import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import path from 'path';
import readline from 'readline';
import type { Rect } from '../shared/types';

export interface WindowInfo {
  hwnd: number;
  visible: boolean;
  title: string;
  rect: Rect;
}

export interface RectResult {
  exists: boolean;
  visible: boolean;
  rect: Rect | null;
}

interface PendingRequest {
  resolve: (value: any) => void;
  reject: (reason: Error) => void;
  timer: NodeJS.Timeout;
}

export class Win32Bridge {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private rl: readline.Interface | null = null;
  private nextId = 1;
  private readonly pending = new Map<number, PendingRequest>();
  private readonly helperPath: string;
  private destroyed = false;

  constructor(helperPath?: string) {
    const defaultHelperPath = path
      .join(__dirname, 'win32-helper.ps1')
      .replace(/app\.asar([\\/])/i, 'app.asar.unpacked$1');
    this.helperPath = helperPath ?? defaultHelperPath;
  }

  private ensureStarted(): ChildProcessWithoutNullStreams {
    if (this.destroyed) {
      throw new Error('Win32Bridge has been destroyed');
    }
    if (this.proc && !this.proc.killed && this.proc.exitCode === null) {
      return this.proc;
    }

    const proc = spawn(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-NoLogo',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        this.helperPath,
      ],
      {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      }
    );

    const rl = readline.createInterface({ input: proc.stdout, crlfDelay: Infinity });
    rl.on('line', (line) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith('{')) {
        return;
      }
      try {
        const msg = JSON.parse(trimmed) as { id?: number; ok?: boolean; error?: string };
        if (typeof msg.id !== 'number') {
          return;
        }
        const entry = this.pending.get(msg.id);
        if (!entry) {
          return;
        }
        clearTimeout(entry.timer);
        this.pending.delete(msg.id);
        if (msg.ok) {
          entry.resolve(msg);
        } else {
          entry.reject(new Error(msg.error || 'Win32 helper error'));
        }
      } catch (err) {
        console.warn('[win32Bridge] Failed to parse helper line:', trimmed, err);
      }
    });

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString().trim();
      if (text) {
        console.warn('[win32Bridge stderr]', text);
      }
    });

    proc.on('exit', (code) => {
      const error = new Error(`Win32 helper exited with code ${code}`);
      for (const entry of this.pending.values()) {
        clearTimeout(entry.timer);
        entry.reject(error);
      }
      this.pending.clear();
      this.proc = null;
      this.rl?.close();
      this.rl = null;
    });

    this.proc = proc;
    this.rl = rl;
    return proc;
  }

  private send<T = any>(payload: Record<string, unknown>, timeoutMs = 15000): Promise<T> {
    const proc = this.ensureStarted();
    const id = this.nextId++;
    const line = JSON.stringify({ ...payload, id }) + '\n';

    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Win32 helper timed out on command: ${String(payload.cmd)}`));
      }, timeoutMs);

      this.pending.set(id, { resolve, reject, timer });
      proc.stdin.write(line, 'utf-8', (err) => {
        if (err) {
          clearTimeout(timer);
          this.pending.delete(id);
          reject(err);
        }
      });
    });
  }

  async ping(): Promise<boolean> {
    const res = await this.send<{ pong?: boolean }>({ cmd: 'ping' }, 20000);
    return Boolean(res.pong);
  }

  /** Letters that AltGr types on the default Windows keyboard, e.g. Q for "@" in German. */
  async getAltGrKeys(): Promise<string[]> {
    const res = await this.send<{ letters?: string }>({ cmd: 'altGrLetters' }, 8000);
    return typeof res.letters === 'string' ? [...res.letters] : [];
  }

  async findBrowserPid(profileDir: string, exeName: string): Promise<number | null> {
    const res = await this.send<{ pid: number | null }>({
      cmd: 'findBrowserPid',
      profileDir,
      exeName,
    });
    return typeof res.pid === 'number' ? res.pid : null;
  }

  async listWindows(pid: number): Promise<WindowInfo[]> {
    const res = await this.send<{ windows?: WindowInfo[] }>({
      cmd: 'listWindows',
      pid,
    });
    return Array.isArray(res.windows) ? res.windows : [];
  }

  async adoptAndShow(
    hwnd: number,
    bounds: Rect,
    alpha: number,
    focus: boolean,
    hideFromTaskbar = true
  ): Promise<Rect> {
    const res = await this.send<{ rect: Rect }>({
      cmd: 'adoptAndShow',
      hwnd,
      x: Math.round(bounds.x),
      y: Math.round(bounds.y),
      width: Math.round(bounds.width),
      height: Math.round(bounds.height),
      alpha: Math.round(alpha),
      focus,
      hideFromTaskbar,
    });
    return res.rect;
  }

  async setOpacity(hwnd: number, alpha: number): Promise<void> {
    await this.send({
      cmd: 'setOpacity',
      hwnd,
      alpha: Math.round(alpha),
    });
  }

  async setBounds(hwnd: number, bounds: Rect): Promise<void> {
    await this.send({
      cmd: 'setBounds',
      hwnd,
      x: Math.round(bounds.x),
      y: Math.round(bounds.y),
      width: Math.round(bounds.width),
      height: Math.round(bounds.height),
    });
  }

  async hide(hwnd: number): Promise<void> {
    await this.send({ cmd: 'hide', hwnd });
  }

  async getRect(hwnd: number): Promise<RectResult> {
    const res = await this.send<RectResult>({ cmd: 'getRect', hwnd });
    return {
      exists: Boolean(res.exists),
      visible: Boolean(res.visible),
      rect: res.rect ?? null,
    };
  }

  async closeWindow(hwnd: number): Promise<void> {
    await this.send({ cmd: 'closeWindow', hwnd });
  }

  async stripWindowChrome(hwnd: number): Promise<void> {
    await this.send({ cmd: 'stripWindowChrome', hwnd });
  }

  async captureScreen(
    bounds: Rect,
    maxWidth = 1920,
    maxHeight = 1080,
    quality = 82
  ): Promise<{ base64: string; width: number; height: number }> {
    const res = await this.send<{ base64: string; width: number; height: number }>(
      {
        cmd: 'captureScreen',
        x: Math.round(bounds.x),
        y: Math.round(bounds.y),
        width: Math.round(bounds.width),
        height: Math.round(bounds.height),
        maxWidth: Math.round(maxWidth),
        maxHeight: Math.round(maxHeight),
        quality: Math.round(quality),
      },
      20000
    );
    return { base64: res.base64, width: res.width, height: res.height };
  }

  async destroy(): Promise<void> {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    const proc = this.proc;
    if (proc && !proc.killed && proc.exitCode === null) {
      try {
        proc.stdin.write(JSON.stringify({ id: this.nextId++, cmd: 'exit' }) + '\n');
      } catch {
        // Ignore write error on teardown.
      }
      await new Promise<void>((resolve) => {
        const timeout = setTimeout(() => {
          try {
            proc.kill();
          } catch {
            // Ignore.
          }
          resolve();
        }, 600);
        proc.once('exit', () => {
          clearTimeout(timeout);
          resolve();
        });
      });
    }
    this.rl?.close();
    this.rl = null;
    this.proc = null;
  }
}
