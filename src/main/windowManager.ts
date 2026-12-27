import path from 'path';
import { app, BrowserWindow, desktopCapturer, screen, shell, type Display } from 'electron';
import {
  clampOpacity,
  clampRectToWorkArea,
  computeAnchoredBounds,
  computeStackedOverlayLayout,
  isPointInRect,
  nextCorner,
  stepOpacity,
  unionRects,
} from '../shared/geometry';
import type { ActiveHotkeys } from '../shared/hotkeys';
import { buildScreenshotPrompt, SCREENSHOT_QUESTION } from '../shared/prompts';
import { DEFAULT_PROVIDERS, getProviderById, normalizeUrl } from '../shared/providers';
import {
  DEFAULT_CONFIG,
  IPC,
  type AiApiConfig,
  type AppConfig,
  type BrowserPreference,
  type ChatMessage,
  type Corner,
  type PanelState,
  type ProviderId,
  type Rect,
  type TextTheme,
} from '../shared/types';
import { AiClient } from './aiClient';
import { BrowserController } from './browserController';
import type { ConfigStore } from './config';
import { RegionSelector } from './regionSelector';
import { Win32Bridge } from './win32Bridge';

export const DOT_WINDOW_SIZE = 18;
export const DOT_MARGIN = 6;
export const PANEL_MARGIN = 12;
export const TOOLBAR_HEIGHT = 58;
const POLL_INTERVAL_MS = 140;
const CURSOR_GRACE_MARGIN_PX = 16;
// Long enough for Windows to repaint after our own windows are hidden.
const HIDE_SETTLE_MS = 120;
const CAPTURE_MAX_WIDTH = 1920;
const CAPTURE_MAX_HEIGHT = 1080;

function rectsClose(a: Rect, b: Rect, tolerance = 2): boolean {
  return (
    Math.abs(a.x - b.x) <= tolerance &&
    Math.abs(a.y - b.y) <= tolerance &&
    Math.abs(a.width - b.width) <= tolerance &&
    Math.abs(a.height - b.height) <= tolerance
  );
}

function getNativeHwnd(win: BrowserWindow): number {
  const buf = win.getNativeWindowHandle();
  if (buf.length >= 8) {
    return Number(buf.readBigInt64LE(0));
  }
  return buf.readInt32LE(0);
}

export class WindowManager {
  private readonly configStore: ConfigStore;
  private readonly onStateChanged?: () => void;
  private readonly bridge: Win32Bridge;
  private readonly browserController: BrowserController;
  private readonly aiClient: AiClient;
  private readonly regionSelector = new RegionSelector();

  private dotWindow: BrowserWindow | null = null;
  private toolbarWindow: BrowserWindow | null = null;

  private pollTimer: NodeJS.Timeout | null = null;
  private pollInFlight = false;
  private outsideSince: number | null = null;
  private holdOpenUntilHover = false;
  private lastBrowserDipRect: Rect | null = null;
  private customUrl: string | null = null;
  private customUrlActive = false;

  private isQuitting = false;
  private isHidden = false;
  private isInteracting = false;
  private isLaunching = false;
  private isCapturing = false;
  private isRefreshingBlur = false;
  private blurRefreshTimer: NodeJS.Timeout | null = null;
  private isSyncingMove = false;
  private lastToolbarMoveAt = 0;
  private statusMessage: string | null = null;
  private hotkeys: ActiveHotkeys | null = null;

  constructor(
    configStore: ConfigStore,
    onStateChanged?: () => void,
    profileRootOverride?: string
  ) {
    this.configStore = configStore;
    this.onStateChanged = onStateChanged;
    this.bridge = new Win32Bridge();
    this.browserController = new BrowserController(
      this.bridge,
      profileRootOverride ?? app.getPath('userData')
    );
    this.aiClient = new AiClient();
  }

  async init(): Promise<void> {
    this.createDotWindow();
    this.createToolbarWindow();
    this.showDot();
    void this.bridge.ping().catch((err) => {
      console.warn('[windowManager] Win32 bridge warmup failed:', err);
    });
  }

  getBridge(): Win32Bridge {
    return this.bridge;
  }

  getToolbarNativeHwnd(): number | null {
    if (!this.toolbarWindow || this.toolbarWindow.isDestroyed()) {
      return null;
    }
    return getNativeHwnd(this.toolbarWindow);
  }

  getBrowserController(): BrowserController {
    return this.browserController;
  }

  setQuitting(quitting: boolean): void {
    this.isQuitting = quitting;
  }

  isChatMode(): boolean {
    return this.configStore.get().activeProvider === 'chat' && !this.customUrlActive;
  }

  isPanelVisible(): boolean {
    return Boolean(
      this.toolbarWindow && !this.toolbarWindow.isDestroyed() && this.toolbarWindow.isVisible()
    );
  }

  isFullyHidden(): boolean {
    return this.isHidden;
  }

  getHotkeys(): ActiveHotkeys | null {
    return this.hotkeys;
  }

  setHotkeys(hotkeys: ActiveHotkeys): void {
    this.hotkeys = hotkeys;
    this.broadcastState();
    this.onStateChanged?.();
  }

  getConfig(): AppConfig {
    return this.configStore.get();
  }

  getState(): PanelState {
    const config = this.configStore.get();
    const detected = this.browserController.getDetectedBrowser(config.browser);
    return {
      config: { ...config, aiApi: { ...config.aiApi } },
      detectedBrowser: detected ? detected.name : 'No browser found',
      isLaunching: this.isLaunching,
      isChatMode: this.isChatMode(),
      statusMessage: this.statusMessage,
      hidden: this.isHidden,
      hotkeys: this.hotkeys,
      providers: DEFAULT_PROVIDERS,
    };
  }

  private getTargetWorkArea(): Rect {
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursor) ?? screen.getPrimaryDisplay();
    return display.workArea;
  }

  private getPanelBounds(): Rect {
    const config = this.configStore.get();
    if (config.panelX !== null && config.panelY !== null) {
      const display =
        screen.getDisplayNearestPoint({ x: config.panelX, y: config.panelY }) ??
        screen.getPrimaryDisplay();
      return clampRectToWorkArea(
        {
          x: config.panelX,
          y: config.panelY,
          width: config.panelWidth,
          height: config.panelHeight,
        },
        display.workArea
      );
    }
    const workArea = this.getTargetWorkArea();
    return computeAnchoredBounds(
      workArea,
      config.corner,
      config.panelWidth,
      config.panelHeight,
      PANEL_MARGIN
    );
  }

  private getStackedLayout(): { toolbar: Rect; browser: Rect } {
    return computeStackedOverlayLayout(this.getPanelBounds(), TOOLBAR_HEIGHT);
  }

  private createDotWindow(): void {
    const config = this.configStore.get();
    const bounds = computeAnchoredBounds(
      screen.getPrimaryDisplay().workArea,
      config.corner,
      DOT_WINDOW_SIZE,
      DOT_WINDOW_SIZE,
      DOT_MARGIN
    );

    const win = new BrowserWindow({
      ...bounds,
      title: '',
      frame: false,
      thickFrame: false,
      roundedCorners: false,
      transparent: true,
      hasShadow: false,
      backgroundColor: '#00000000',
      backgroundMaterial: 'none',
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      focusable: false,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, '../preload/dotPreload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    win.setTitle('');
    win.on('page-title-updated', (e) => e.preventDefault());
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setMenuBarVisibility(false);

    win.on('close', (e) => {
      if (!this.isQuitting) {
        e.preventDefault();
        win.hide();
      }
    });

    win.webContents.on('did-finish-load', () => {
      if (!win.isDestroyed()) {
        const cfg = this.configStore.get();
        win.webContents.send(IPC.DOT_OPACITY_CHANGED, cfg.dotOpacity);
        win.webContents.send(IPC.DOT_THEME_CHANGED, cfg.textTheme);
      }
    });

    void win.loadFile(path.join(__dirname, '../renderer/dot/index.html'));
    this.dotWindow = win;
  }

  private createToolbarWindow(): void {
    const initialBounds = this.isChatMode() ? this.getPanelBounds() : this.getStackedLayout().toolbar;

    const win = new BrowserWindow({
      ...initialBounds,
      title: '',
      frame: false,
      thickFrame: false,
      roundedCorners: false,
      transparent: true,
      hasShadow: false,
      backgroundColor: '#00000000',
      backgroundMaterial: 'none',
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      show: false,
      webPreferences: {
        preload: path.join(__dirname, '../preload/panelPreload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false,
      },
    });

    win.setTitle('');
    win.on('page-title-updated', (e) => e.preventDefault());
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setMenuBarVisibility(false);

    win.on('focus', () => {
      if (this.blurRefreshTimer) {
        clearTimeout(this.blurRefreshTimer);
        this.blurRefreshTimer = null;
      }
    });

    // Workaround for Windows 11 + Electron 35 DWM bug: losing focus paints an inactive
    // white/blue caption band over transparent windows; a fast hide+showInactive clears it
    // without stealing focus back from the user's active app.
    win.on('blur', () => {
      if (this.isRefreshingBlur || this.isLaunching || this.isCapturing || !win.isVisible()) {
        return;
      }
      if (this.blurRefreshTimer) {
        clearTimeout(this.blurRefreshTimer);
      }
      this.blurRefreshTimer = setTimeout(() => {
        this.blurRefreshTimer = null;
        if (
          win.isDestroyed() ||
          !win.isVisible() ||
          win.isFocused() ||
          this.isLaunching ||
          this.isCapturing
        ) {
          return;
        }
        this.isRefreshingBlur = true;
        try {
          win.hide();
          win.showInactive();
          win.setAlwaysOnTop(true, 'screen-saver');
        } finally {
          setTimeout(() => {
            this.isRefreshingBlur = false;
          }, 120);
        }
      }, 20);
    });

    win.on('move', () => {
      if (this.isSyncingMove || !win.isVisible() || this.isLaunching) {
        return;
      }
      this.lastToolbarMoveAt = Date.now();
      const config = this.configStore.get();
      const tbBounds = win.getBounds();
      this.configStore.update({ panelX: tbBounds.x, panelY: tbBounds.y });
      if (this.isChatMode()) {
        return;
      }
      const browserDip: Rect = {
        x: tbBounds.x,
        y: tbBounds.y + TOOLBAR_HEIGHT,
        width: tbBounds.width,
        height: Math.max(200, config.panelHeight - TOOLBAR_HEIGHT),
      };
      this.lastBrowserDipRect = browserDip;
      const phys = screen.dipToScreenRect(null, browserDip);
      void this.browserController.setActiveBounds(phys).catch(() => {
        // Ignore transient sync error during drag.
      });
    });

    win.on('close', (e) => {
      if (!this.isQuitting) {
        e.preventDefault();
        this.collapse();
      }
    });

    win.webContents.on('did-finish-load', () => {
      this.broadcastState();
    });

    void win.loadFile(path.join(__dirname, '../renderer/panel/index.html'));
    this.toolbarWindow = win;
  }

  private positionDot(): void {
    if (!this.dotWindow || this.dotWindow.isDestroyed()) {
      return;
    }
    const config = this.configStore.get();
    const bounds = computeAnchoredBounds(
      screen.getPrimaryDisplay().workArea,
      config.corner,
      DOT_WINDOW_SIZE,
      DOT_WINDOW_SIZE,
      DOT_MARGIN
    );
    this.dotWindow.setBounds(bounds);
  }

  private setToolbarBoundsSafe(bounds: Rect): void {
    if (!this.toolbarWindow || this.toolbarWindow.isDestroyed()) {
      return;
    }
    this.isSyncingMove = true;
    try {
      this.toolbarWindow.setBounds(bounds);
    } finally {
      this.isSyncingMove = false;
    }
  }

  private showDot(): void {
    if (this.isHidden || !this.dotWindow || this.dotWindow.isDestroyed()) {
      return;
    }
    this.positionDot();
    this.dotWindow.setAlwaysOnTop(true, 'screen-saver');
    const cfg = this.configStore.get();
    this.dotWindow.webContents.send(IPC.DOT_OPACITY_CHANGED, cfg.dotOpacity);
    this.dotWindow.webContents.send(IPC.DOT_THEME_CHANGED, cfg.textTheme);
    this.dotWindow.showInactive();
  }

  private async showProviderWindow(
    key: string,
    url: string,
    browserDip: Rect,
    focus: boolean,
    forceReopen = false
  ): Promise<void> {
    const config = this.configStore.get();
    const browser = this.browserController.getDetectedBrowser(config.browser);
    const label = browser ? browser.name : 'browser';

    this.isLaunching = true;
    this.statusMessage = forceReopen ? `Reopening ${label}...` : `Opening ${label}...`;
    this.broadcastState();

    try {
      const phys = screen.dipToScreenRect(null, browserDip);
      const res = forceReopen
        ? await this.browserController.reopenKey(
            config.browser,
            key,
            url,
            phys,
            config.panelOpacity
          )
        : await this.browserController.showKey(
            config.browser,
            key,
            url,
            phys,
            config.panelOpacity,
            focus
          );
      this.lastBrowserDipRect = screen.screenToDipRect(null, res.rect);
      this.statusMessage = null;
      if (this.toolbarWindow && !this.toolbarWindow.isDestroyed() && this.toolbarWindow.isVisible()) {
        this.toolbarWindow.setAlwaysOnTop(true, 'screen-saver');
        this.toolbarWindow.moveTop();
      }
    } catch (err) {
      this.statusMessage = err instanceof Error ? err.message : String(err);
      console.error('[windowManager] Failed to open browser window:', err);
    } finally {
      this.isLaunching = false;
      this.broadcastState();
    }
  }

  expand(focus = true): void {
    if (!this.toolbarWindow || this.toolbarWindow.isDestroyed()) {
      return;
    }

    this.isHidden = false;
    const config = this.configStore.get();

    if (this.dotWindow && !this.dotWindow.isDestroyed()) {
      this.dotWindow.hide();
    }

    if (this.isChatMode()) {
      const panelBounds = this.getPanelBounds();
      this.setToolbarBoundsSafe(panelBounds);
      this.toolbarWindow.setAlwaysOnTop(true, 'screen-saver');
      void this.browserController.hideAll().catch(() => {});

      if (focus) {
        this.toolbarWindow.show();
        this.toolbarWindow.focus();
      } else {
        this.toolbarWindow.showInactive();
      }

      this.outsideSince = null;
      this.startPoll();
      this.broadcastState();
      this.onStateChanged?.();
      return;
    }

    const { toolbar, browser } = this.getStackedLayout();
    this.lastBrowserDipRect = browser;

    this.setToolbarBoundsSafe(toolbar);
    this.toolbarWindow.setAlwaysOnTop(true, 'screen-saver');

    if (focus) {
      this.toolbarWindow.show();
      this.toolbarWindow.focus();
    } else {
      this.toolbarWindow.showInactive();
    }

    const key = this.customUrlActive && this.customUrl ? 'custom' : config.activeProvider;
    const url =
      this.customUrlActive && this.customUrl
        ? this.customUrl
        : getProviderById(config.activeProvider).url;

    this.outsideSince = null;
    this.startPoll();
    this.onStateChanged?.();

    void this.showProviderWindow(key, url, browser, focus, false);
  }

  /** Opens the panel and keeps it open until the cursor has been over it once. */
  openAndHold(): void {
    if (this.isCapturing) {
      return;
    }
    this.holdOpenUntilHover = true;
    this.expand(true);
  }

  collapse(): void {
    this.stopPoll();
    this.holdOpenUntilHover = false;
    if (this.blurRefreshTimer) {
      clearTimeout(this.blurRefreshTimer);
      this.blurRefreshTimer = null;
    }
    this.outsideSince = null;
    this.isInteracting = false;

    if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
      this.toolbarWindow.hide();
    }

    void this.browserController.hideAll().catch(() => {
      // Ignore.
    });

    if (!this.isHidden) {
      this.showDot();
    }

    this.onStateChanged?.();
  }

  toggleExpand(): void {
    if (this.isCapturing) {
      return;
    }
    if (this.isPanelVisible()) {
      this.collapse();
    } else {
      // Opened from the keyboard or the tray, so the cursor is usually somewhere else.
      this.openAndHold();
    }
  }

  toggleFullyHidden(): void {
    if (this.isCapturing) {
      return;
    }
    this.isHidden = !this.isHidden;
    if (this.isHidden) {
      this.stopPoll();
      this.outsideSince = null;
      if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
        this.toolbarWindow.hide();
      }
      if (this.dotWindow && !this.dotWindow.isDestroyed()) {
        this.dotWindow.hide();
      }
      void this.browserController.hideAll().catch(() => {
        // Ignore.
      });
    } else {
      this.showDot();
    }
    this.broadcastState();
    this.onStateChanged?.();
  }

  switchProvider(id: ProviderId): void {
    this.customUrlActive = false;
    this.configStore.update({ activeProvider: id });
    this.onStateChanged?.();

    if (!this.isPanelVisible()) {
      this.openAndHold();
      return;
    }

    if (id === 'chat') {
      void this.browserController.hideAll().catch(() => {});
      const panelBounds = this.getPanelBounds();
      this.setToolbarBoundsSafe(panelBounds);
      this.toolbarWindow?.focus();
      this.statusMessage = null;
      this.broadcastState();
      return;
    }

    const { toolbar, browser } = this.getStackedLayout();
    const currentTb = this.toolbarWindow?.getBounds();
    const targetToolbar: Rect = currentTb
      ? { x: currentTb.x, y: currentTb.y, width: this.configStore.get().panelWidth, height: TOOLBAR_HEIGHT }
      : toolbar;
    const targetBrowser: Rect = currentTb
      ? {
          x: currentTb.x,
          y: currentTb.y + TOOLBAR_HEIGHT,
          width: this.configStore.get().panelWidth,
          height: Math.max(200, this.configStore.get().panelHeight - TOOLBAR_HEIGHT),
        }
      : browser;

    this.setToolbarBoundsSafe(targetToolbar);
    this.lastBrowserDipRect = targetBrowser;
    void this.showProviderWindow(id, getProviderById(id).url, targetBrowser, true, false);
  }

  toggleProviderVisibility(id: ProviderId): void {
    const config = this.configStore.get();
    const current = [...config.visibleProviders];
    const index = current.indexOf(id);

    if (index >= 0) {
      if (current.length <= 1) {
        return;
      }
      current.splice(index, 1);
      const nextActive = config.activeProvider === id ? current[0] : config.activeProvider;
      this.configStore.update({ visibleProviders: current, activeProvider: nextActive });
      if (config.activeProvider === id && this.isPanelVisible()) {
        this.switchProvider(nextActive);
        return;
      }
    } else {
      current.push(id);
      this.configStore.update({ visibleProviders: current });
    }

    this.broadcastState();
    this.onStateChanged?.();
  }

  updateApiConfig(patch: Partial<AiApiConfig>): void {
    this.configStore.updateApiConfig(patch);
    this.broadcastState();
    this.onStateChanged?.();
  }

  movePanel(x: number, y: number): void {
    if (!this.toolbarWindow || this.toolbarWindow.isDestroyed()) {
      return;
    }
    const nextX = Math.round(x);
    const nextY = Math.round(y);
    this.lastToolbarMoveAt = Date.now();

    const cur = this.toolbarWindow.getBounds();
    this.setToolbarBoundsSafe({ x: nextX, y: nextY, width: cur.width, height: cur.height });
    this.configStore.update({ panelX: nextX, panelY: nextY });

    if (!this.isChatMode()) {
      const config = this.configStore.get();
      const browserDip: Rect = {
        x: nextX,
        y: nextY + TOOLBAR_HEIGHT,
        width: cur.width,
        height: Math.max(200, config.panelHeight - TOOLBAR_HEIGHT),
      };
      this.lastBrowserDipRect = browserDip;
      const phys = screen.dipToScreenRect(null, browserDip);
      void this.browserController.setActiveBounds(phys).catch(() => {
        // Ignore transient sync error during drag.
      });
    }
  }

  resizePanel(width: number, height: number): void {
    const w = Math.max(320, Math.min(1200, Math.round(width)));
    const h = Math.max(300, Math.min(1100, Math.round(height)));
    this.configStore.update({ panelWidth: w, panelHeight: h });

    if (this.toolbarWindow && !this.toolbarWindow.isDestroyed() && this.isChatMode()) {
      const cur = this.toolbarWindow.getBounds();
      this.setToolbarBoundsSafe({ x: cur.x, y: cur.y, width: w, height: h });
    }
  }

  sendChat(messages: ChatMessage[]): void {
    const apiConfig = this.configStore.get().aiApi;
    void this.aiClient.streamChat(apiConfig, messages, {
      onChunk: (text) => {
        if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
          this.toolbarWindow.webContents.send(IPC.CHAT_CHUNK, text);
        }
      },
      onDone: () => {
        if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
          this.toolbarWindow.webContents.send(IPC.CHAT_DONE);
        }
      },
      onError: (message) => {
        if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
          this.toolbarWindow.webContents.send(IPC.CHAT_ERROR, message);
        }
      },
    });
  }

  abortChat(): void {
    this.aiClient.abort();
  }

  /** Asks about the whole screen in the background; the panel only comes back if it was open. */
  async captureScreenAndAsk(customPrompt?: string): Promise<void> {
    await this.captureAndAsk(customPrompt, false);
  }

  /** Lets the user drag over part of the screen, then opens the panel with the answer. */
  async captureRegionAndAsk(customPrompt?: string): Promise<void> {
    await this.captureAndAsk(customPrompt, true);
  }

  private async captureAndAsk(customPrompt: string | undefined, pickRegion: boolean): Promise<void> {
    if (this.isCapturing) {
      return;
    }
    this.isCapturing = true;
    const wasPanelVisible = this.isPanelVisible();
    const reveal = pickRegion || wasPanelVisible;

    try {
      if (reveal) {
        await this.hideOwnWindows();
      }

      const display =
        screen.getDisplayNearestPoint(screen.getCursorScreenPoint()) ?? screen.getPrimaryDisplay();
      const area = pickRegion ? await this.regionSelector.select(display.bounds) : display.bounds;
      if (!area) {
        if (wasPanelVisible) {
          this.expand(true);
        } else {
          this.showDot();
        }
        return;
      }

      if (reveal) {
        await new Promise((resolve) => setTimeout(resolve, HIDE_SETTLE_MS));
      }
      const imageBase64 = await this.grabScreen(display, area, pickRegion ? 90 : 82);
      if (!imageBase64) {
        throw new Error('the screenshot came back empty.');
      }

      const config = this.configStore.get();
      const visible: ProviderId[] = config.visibleProviders.includes('chat')
        ? config.visibleProviders
        : ['chat', ...config.visibleProviders];
      this.customUrlActive = false;
      this.configStore.update({ visibleProviders: visible, activeProvider: 'chat' });
      this.broadcastState();
      this.onStateChanged?.();

      if (reveal) {
        this.showCaptureResult();
      }

      const typed = customPrompt?.trim() ?? '';
      if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
        this.toolbarWindow.webContents.send(IPC.CHAT_SCREENSHOT_TRIGGERED, {
          prompt:
            typed ||
            buildScreenshotPrompt(
              config.aiApi.systemPrompt,
              app.getPreferredSystemLanguages()[0] ?? app.getLocale()
            ),
          label: typed || SCREENSHOT_QUESTION,
          imageBase64,
          imageMimeType: 'image/jpeg',
        });
      }
    } catch (err) {
      this.customUrlActive = false;
      this.configStore.update({ activeProvider: 'chat' });
      this.broadcastState();
      if (reveal) {
        this.showCaptureResult();
      }
      const msg = err instanceof Error ? err.message : String(err);
      if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
        this.toolbarWindow.webContents.send(IPC.CHAT_ERROR, `Could not capture the screen: ${msg}`);
      }
    } finally {
      this.isCapturing = false;
    }
  }

  private showCaptureResult(): void {
    // The cursor is usually still on the question, and without the hold the answer would
    // collapse before anyone could read it.
    this.holdOpenUntilHover = true;
    this.expand(false);
  }

  private async hideOwnWindows(): Promise<void> {
    this.stopPoll();
    for (const win of [this.toolbarWindow, this.dotWindow]) {
      if (win && !win.isDestroyed()) {
        win.hide();
      }
    }
    await this.browserController.hideAll().catch(() => {});
  }

  /** Returns part of a display as a base64 JPEG, or an empty string when nothing was captured. */
  private async grabScreen(display: Display, area: Rect, quality: number): Promise<string> {
    try {
      const shot = await this.bridge.captureScreen(
        screen.dipToScreenRect(null, area),
        CAPTURE_MAX_WIDTH,
        CAPTURE_MAX_HEIGHT,
        quality
      );
      return shot.base64;
    } catch (gdiErr) {
      console.warn('[windowManager] Win32 GDI capture failed, trying desktopCapturer:', gdiErr);
    }

    const scale = display.scaleFactor;
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: {
        width: Math.max(1, Math.round(display.size.width * scale)),
        height: Math.max(1, Math.round(display.size.height * scale)),
      },
    });
    const source = sources.find((s) => s.display_id === String(display.id)) ?? sources[0];
    if (!source || source.thumbnail.isEmpty()) {
      return '';
    }
    const cropped = source.thumbnail.crop({
      x: Math.round((area.x - display.bounds.x) * scale),
      y: Math.round((area.y - display.bounds.y) * scale),
      width: Math.max(1, Math.round(area.width * scale)),
      height: Math.max(1, Math.round(area.height * scale)),
    });
    const size = cropped.getSize();
    const shrink = Math.min(1, CAPTURE_MAX_WIDTH / size.width, CAPTURE_MAX_HEIGHT / size.height);
    const image =
      shrink < 1 ? cropped.resize({ width: Math.max(1, Math.round(size.width * shrink)) }) : cropped;
    return image.toJPEG(quality).toString('base64');
  }

  reopenActiveTab(): void {
    if (this.isChatMode()) {
      return;
    }
    const config = this.configStore.get();
    const key = this.customUrlActive && this.customUrl ? 'custom' : config.activeProvider;
    const url =
      key === 'custom' && this.customUrl
        ? this.customUrl
        : getProviderById(config.activeProvider).url;
    const browserDip = this.lastBrowserDipRect ?? this.getStackedLayout().browser;
    void this.showProviderWindow(key, url, browserDip, true, true);
  }

  navigateCustomUrl(rawUrl: string): boolean {
    const normalized = normalizeUrl(rawUrl);
    if (!normalized) {
      return false;
    }
    this.customUrl = normalized;
    this.customUrlActive = true;

    const { toolbar, browser } = this.getStackedLayout();
    const currentTb = this.toolbarWindow?.getBounds();
    const targetToolbar: Rect = currentTb
      ? { x: currentTb.x, y: currentTb.y, width: this.configStore.get().panelWidth, height: TOOLBAR_HEIGHT }
      : toolbar;
    const targetBrowser: Rect = currentTb
      ? {
          x: currentTb.x,
          y: currentTb.y + TOOLBAR_HEIGHT,
          width: this.configStore.get().panelWidth,
          height: Math.max(200, this.configStore.get().panelHeight - TOOLBAR_HEIGHT),
        }
      : browser;

    this.setToolbarBoundsSafe(targetToolbar);
    this.lastBrowserDipRect = targetBrowser;
    void this.showProviderWindow('custom', normalized, targetBrowser, true, true);
    return true;
  }

  openCurrentUrlExternal(): void {
    const url =
      this.customUrlActive && this.customUrl
        ? this.customUrl
        : getProviderById(this.configStore.get().activeProvider).url ||
          'https://aistudio.google.com/apikey';
    void shell.openExternal(url);
  }

  openUrlExternal(rawUrl: string): void {
    const normalized = normalizeUrl(rawUrl);
    if (normalized) {
      void shell.openExternal(normalized);
    }
  }

  setPanelOpacity(value: number): void {
    const clamped = clampOpacity(value);
    this.configStore.update({ panelOpacity: clamped });
    void this.browserController.setActiveOpacity(clamped).catch(() => {
      // Ignore.
    });
    this.broadcastState();
    this.onStateChanged?.();
  }

  stepPanelOpacity(direction: 'up' | 'down'): void {
    const next = stepOpacity(this.configStore.get().panelOpacity, direction);
    this.setPanelOpacity(next);
  }

  setTextTheme(theme: TextTheme): void {
    this.configStore.update({ textTheme: theme });
    if (this.dotWindow && !this.dotWindow.isDestroyed()) {
      this.dotWindow.webContents.send(IPC.DOT_THEME_CHANGED, theme);
    }
    this.broadcastState();
    this.onStateChanged?.();
  }

  toggleTextTheme(): void {
    const next: TextTheme = this.configStore.get().textTheme === 'dark' ? 'light' : 'dark';
    this.setTextTheme(next);
  }

  setDotOpacity(value: number): void {
    const clamped = clampOpacity(value);
    this.configStore.update({ dotOpacity: clamped });
    if (this.dotWindow && !this.dotWindow.isDestroyed()) {
      this.dotWindow.webContents.send(IPC.DOT_OPACITY_CHANGED, clamped);
    }
    this.broadcastState();
    this.onStateChanged?.();
  }

  setBrowserPreference(pref: BrowserPreference): void {
    if (this.configStore.get().browser === pref) {
      return;
    }
    this.configStore.update({ browser: pref });
    void this.browserController.closeAll().then(() => {
      if (this.isPanelVisible() && !this.isChatMode()) {
        const provider = getProviderById(this.configStore.get().activeProvider);
        const browserDip = this.lastBrowserDipRect ?? this.getStackedLayout().browser;
        void this.showProviderWindow(provider.id, provider.url, browserDip, true, false);
      }
      this.broadcastState();
      this.onStateChanged?.();
    });
  }

  setCorner(corner: Corner): void {
    this.configStore.update({ corner, panelX: null, panelY: null });
    if (this.isPanelVisible()) {
      if (this.isChatMode()) {
        this.setToolbarBoundsSafe(this.getPanelBounds());
      } else {
        const { toolbar, browser } = this.getStackedLayout();
        this.lastBrowserDipRect = browser;
        this.setToolbarBoundsSafe(toolbar);
        const phys = screen.dipToScreenRect(null, browser);
        void this.browserController.setActiveBounds(phys).catch(() => {});
      }
    } else {
      this.positionDot();
    }
    this.broadcastState();
    this.onStateChanged?.();
  }

  cycleCorner(): void {
    this.setCorner(nextCorner(this.configStore.get().corner));
  }

  setPinned(pinned: boolean): void {
    this.configStore.update({ pinned });
    if (pinned) {
      this.outsideSince = null;
    }
    this.broadcastState();
    this.onStateChanged?.();
  }

  togglePin(): void {
    this.setPinned(!this.configStore.get().pinned);
  }

  setInteracting(interacting: boolean): void {
    this.isInteracting = interacting;
    if (interacting) {
      this.outsideSince = null;
    }
  }

  setStartWithWindows(enabled: boolean): void {
    this.configStore.update({ startWithWindows: enabled });
    try {
      app.setLoginItemSettings({ openAtLogin: enabled });
    } catch (err) {
      console.warn('[windowManager] Failed to update login item settings:', err);
    }
    this.broadcastState();
    this.onStateChanged?.();
  }

  resetLayout(): void {
    const { corner, panelWidth, panelHeight, panelX, panelY, panelOpacity, dotOpacity } =
      DEFAULT_CONFIG;
    this.configStore.update({
      corner,
      panelWidth,
      panelHeight,
      panelX,
      panelY,
      panelOpacity,
      dotOpacity,
    });
    if (this.dotWindow && !this.dotWindow.isDestroyed()) {
      this.dotWindow.webContents.send(IPC.DOT_OPACITY_CHANGED, dotOpacity);
    }
    this.positionDot();
    if (this.isPanelVisible()) {
      if (this.isChatMode()) {
        this.setToolbarBoundsSafe(this.getPanelBounds());
      } else {
        const { toolbar, browser } = this.getStackedLayout();
        this.lastBrowserDipRect = browser;
        this.setToolbarBoundsSafe(toolbar);
        const phys = screen.dipToScreenRect(null, browser);
        void this.browserController.setActiveBounds(phys).catch(() => {});
        void this.browserController.setActiveOpacity(panelOpacity).catch(() => {});
      }
    }
    this.broadcastState();
    this.onStateChanged?.();
  }

  broadcastState(): void {
    if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
      this.toolbarWindow.webContents.send(IPC.PANEL_STATE_CHANGED, this.getState());
    }
  }

  private startPoll(): void {
    this.stopPoll();
    this.pollTimer = setInterval(() => {
      if (this.pollInFlight) {
        return;
      }
      this.pollInFlight = true;
      void this.pollTick().finally(() => {
        this.pollInFlight = false;
      });
    }, POLL_INTERVAL_MS);
  }

  private async pollTick(): Promise<void> {
    if (this.isRefreshingBlur) {
      return;
    }
    if (!this.toolbarWindow || this.toolbarWindow.isDestroyed() || !this.toolbarWindow.isVisible()) {
      this.stopPoll();
      return;
    }
    if (this.isLaunching || this.isCapturing) {
      this.outsideSince = null;
      return;
    }

    const config = this.configStore.get();
    const tbBounds = this.toolbarWindow.getBounds();

    if (this.isChatMode()) {
      if (config.pinned || this.isInteracting) {
        this.outsideSince = null;
        return;
      }
      this.collapseOnceCursorLeaves(tbBounds, config.collapseDelayMs);
      return;
    }

    let combinedBounds = tbBounds;
    const activeRect = await this.browserController.getActiveRect().catch(() => null);
    if (activeRect) {
      if (!activeRect.exists) {
        this.collapse();
        return;
      }
      if (activeRect.rect && activeRect.visible) {
        const browserDip = screen.screenToDipRect(null, activeRect.rect);
        const expectedTb: Rect = {
          x: browserDip.x,
          y: browserDip.y - TOOLBAR_HEIGHT,
          width: browserDip.width,
          height: TOOLBAR_HEIGHT,
        };
        const draggingToolbar = Date.now() - this.lastToolbarMoveAt < 350;
        if (!draggingToolbar) {
          const movedByUser = !rectsClose(tbBounds, expectedTb, 2);
          const newPanelW = Math.max(320, browserDip.width);
          const newPanelH = Math.max(300, browserDip.height + TOOLBAR_HEIGHT);
          const resizedByUser =
            Math.abs(newPanelW - config.panelWidth) > 3 ||
            Math.abs(newPanelH - config.panelHeight) > 3;

          if (movedByUser) {
            this.setToolbarBoundsSafe(expectedTb);
          }
          if (movedByUser || resizedByUser) {
            this.configStore.update({
              panelX: expectedTb.x,
              panelY: expectedTb.y,
              panelWidth: newPanelW,
              panelHeight: newPanelH,
            });
          }
          this.lastBrowserDipRect = browserDip;
          combinedBounds = unionRects(expectedTb, browserDip);
        } else {
          combinedBounds = unionRects(tbBounds, browserDip);
        }
      }
    }

    if (config.pinned || this.isInteracting) {
      this.outsideSince = null;
      return;
    }

    const hasPopup = await this.browserController.hasActivePopup();
    if (hasPopup) {
      this.outsideSince = null;
      return;
    }

    this.collapseOnceCursorLeaves(combinedBounds, config.collapseDelayMs);
  }

  private collapseOnceCursorLeaves(bounds: Rect, delayMs: number): void {
    if (isPointInRect(screen.getCursorScreenPoint(), bounds, CURSOR_GRACE_MARGIN_PX)) {
      this.outsideSince = null;
      this.holdOpenUntilHover = false;
      return;
    }
    if (this.holdOpenUntilHover) {
      this.outsideSince = null;
      return;
    }
    const now = Date.now();
    if (this.outsideSince === null) {
      this.outsideSince = now;
    } else if (now - this.outsideSince >= delayMs) {
      this.collapse();
    }
  }

  private stopPoll(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  async destroy(): Promise<void> {
    this.stopPoll();
    if (this.blurRefreshTimer) {
      clearTimeout(this.blurRefreshTimer);
      this.blurRefreshTimer = null;
    }
    this.aiClient.abort();
    this.regionSelector.cancel();
    await this.browserController.closeAll().catch(() => {});
    await this.bridge.destroy().catch(() => {});
    if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
      this.toolbarWindow.destroy();
    }
    if (this.dotWindow && !this.dotWindow.isDestroyed()) {
      this.dotWindow.destroy();
    }
  }
}
