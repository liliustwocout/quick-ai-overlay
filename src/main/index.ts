import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { app, ipcMain, nativeTheme } from 'electron';
import { describeHotkeyChanges } from '../shared/hotkeys';
import { isProviderId } from '../shared/providers';
import { IPC, type AiApiConfig, type ChatMessage } from '../shared/types';
import { ConfigStore } from './config';
import { registerShortcuts, unregisterShortcuts } from './shortcuts';
import { TrayManager } from './tray';
import { WindowManager } from './windowManager';

const isSmokeTest = process.argv.includes('--smoke-test');

if (!isSmokeTest) {
  const gotLock = app.requestSingleInstanceLock();
  if (!gotLock) {
    app.quit();
    process.exit(0);
  }
}

let configStore: ConfigStore | null = null;
let windowManager: WindowManager | null = null;
let trayManager: TrayManager | null = null;
let cleanupStarted = false;

function registerIpc(wm: WindowManager, tray: TrayManager): void {
  ipcMain.handle(IPC.DOT_GET_OPACITY, () => wm.getConfig().dotOpacity);
  ipcMain.handle(IPC.DOT_GET_THEME, () => wm.getConfig().textTheme);
  ipcMain.on(IPC.DOT_HOVER_ENTER, () => {
    if (!wm.isPanelVisible() && !wm.isFullyHidden()) {
      wm.expand(false);
    }
  });
  ipcMain.on(IPC.DOT_HOVER_LEAVE, () => {
    // Panel leave-collapse is handled by main-process cursor polling.
  });
  ipcMain.on(IPC.DOT_CLICK, () => wm.expand(true));
  ipcMain.on(IPC.DOT_CONTEXT_MENU, () => tray.showContextMenu());

  ipcMain.handle(IPC.PANEL_GET_STATE, () => wm.getState());
  ipcMain.on(IPC.PANEL_SWITCH_PROVIDER, (_event, id: unknown) => {
    if (typeof id === 'string' && isProviderId(id)) {
      wm.switchProvider(id);
    }
  });
  ipcMain.on(IPC.PANEL_TOGGLE_PROVIDER_VISIBILITY, (_event, id: unknown) => {
    if (typeof id === 'string' && isProviderId(id)) {
      wm.toggleProviderVisibility(id);
    }
  });
  ipcMain.on(IPC.PANEL_SET_OPACITY, (_event, value: unknown) => {
    if (typeof value === 'number') {
      wm.setPanelOpacity(value);
    }
  });
  ipcMain.on(IPC.PANEL_TOGGLE_PIN, () => wm.togglePin());
  ipcMain.on(IPC.PANEL_TOGGLE_TEXT_THEME, () => wm.toggleTextTheme());
  ipcMain.on(IPC.PANEL_CYCLE_CORNER, () => wm.cycleCorner());
  ipcMain.on(IPC.PANEL_COLLAPSE, () => wm.collapse());
  ipcMain.on(IPC.PANEL_REOPEN_TAB, () => wm.reopenActiveTab());
  ipcMain.on(IPC.PANEL_NAVIGATE_URL, (_event, url: unknown) => {
    if (typeof url === 'string') {
      wm.navigateCustomUrl(url);
    }
  });
  ipcMain.on(IPC.PANEL_OPEN_EXTERNAL, () => wm.openCurrentUrlExternal());
  ipcMain.on(IPC.PANEL_OPEN_URL_EXTERNAL, (_event, url: unknown) => {
    if (typeof url === 'string') {
      wm.openUrlExternal(url);
    }
  });
  ipcMain.on(IPC.PANEL_SET_INTERACTING, (_event, interacting: unknown) => {
    if (typeof interacting === 'boolean') {
      wm.setInteracting(interacting);
    }
  });
  ipcMain.on(IPC.PANEL_UPDATE_API_CONFIG, (_event, patch: unknown) => {
    if (patch && typeof patch === 'object') {
      wm.updateApiConfig(patch as Partial<AiApiConfig>);
    }
  });
  ipcMain.on(IPC.PANEL_MOVE_PANEL, (_event, payload: unknown) => {
    if (
      payload &&
      typeof payload === 'object' &&
      typeof (payload as any).x === 'number' &&
      typeof (payload as any).y === 'number'
    ) {
      wm.movePanel((payload as any).x, (payload as any).y);
    }
  });
  ipcMain.on(IPC.PANEL_RESIZE_PANEL, (_event, payload: unknown) => {
    if (
      payload &&
      typeof payload === 'object' &&
      typeof (payload as any).width === 'number' &&
      typeof (payload as any).height === 'number'
    ) {
      wm.resizePanel((payload as any).width, (payload as any).height);
    }
  });
  ipcMain.on(IPC.CHAT_SEND, (_event, messages: unknown) => {
    if (Array.isArray(messages)) {
      wm.sendChat(messages as ChatMessage[]);
    }
  });
  ipcMain.on(IPC.CHAT_ABORT, () => wm.abortChat());
  ipcMain.on(IPC.PANEL_CAPTURE_AND_ASK, (_event, prompt: unknown) => {
    void wm.captureScreenAndAsk(typeof prompt === 'string' ? prompt : undefined);
  });
  ipcMain.on(IPC.PANEL_CAPTURE_REGION, (_event, prompt: unknown) => {
    void wm.captureRegionAndAsk(typeof prompt === 'string' ? prompt : undefined);
  });
}

async function setUpHotkeys(
  wm: WindowManager,
  tray: TrayManager,
  config: ConfigStore
): Promise<void> {
  const altGrKeys = await wm
    .getBridge()
    .getAltGrKeys()
    .catch((err) => {
      console.warn('[main] Could not read the keyboard layout:', err);
      return [];
    });
  const hotkeys = registerShortcuts(wm, altGrKeys);
  wm.setHotkeys(hotkeys);

  const changes = describeHotkeyChanges(hotkeys);
  if (changes === config.get().hotkeyNotice) {
    return;
  }
  config.update({ hotkeyNotice: changes });
  if (changes && !isSmokeTest) {
    tray.notifyHotkeyChanges(changes);
  }
}

async function runSmokeTest(wm: WindowManager, tempProfileRoot: string): Promise<void> {
  const bridge = wm.getBridge();
  const controller = wm.getBrowserController();

  const pong = await bridge.ping();
  assert.strictEqual(pong, true, 'Win32Bridge ping() should return true');

  const detected = controller.getDetectedBrowser('auto');
  assert.ok(detected, 'Expected Chrome or Edge to be detected on Windows');

  const showRes = await controller.showKey(
    'auto',
    'smoke',
    'about:blank',
    { x: 120, y: 120, width: 420, height: 500 },
    0.01,
    false
  );
  assert.ok(showRes.hwnd > 0, 'Expected valid Chrome/Edge HWND');

  const rectRes = await bridge.getRect(showRes.hwnd);
  assert.strictEqual(rectRes.exists, true, 'Smoke window should exist');
  assert.strictEqual(rectRes.visible, true, 'Smoke window should be visible');

  await bridge.setOpacity(showRes.hwnd, 3);
  await bridge.hide(showRes.hwnd);
  await controller.closeAll();

  let captureStatus = 'ok';
  try {
    const shot = await bridge.captureScreen({ x: 0, y: 0, width: 640, height: 360 }, 640, 360, 75);
    assert.ok(shot.base64 && shot.base64.length > 100, 'Expected non-empty JPEG screenshot');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('The handle is invalid')) {
      captureStatus = 'skipped_no_desktop_dc';
    } else {
      throw err;
    }
  }

  wm.expand(false);
  wm.movePanel(120, 120);
  wm.resizePanel(440, 500);
  wm.collapse();

  // Opened from the keyboard, the panel has to wait for the cursor instead of closing again.
  wm.openAndHold();
  await new Promise((resolve) => setTimeout(resolve, wm.getConfig().collapseDelayMs + 600));
  assert.ok(wm.isPanelVisible(), 'Panel opened from the keyboard should stay open');
  wm.collapse();

  await new Promise((resolve) => setTimeout(resolve, 400));
  await wm.destroy();
  try {
    fs.rmSync(tempProfileRoot, { recursive: true, force: true });
  } catch {
    // Ignore transient Chrome file locks on teardown.
  }

  console.log(`SMOKE_TEST_OK browser=${detected.name} hwnd=${showRes.hwnd} capture=${captureStatus}`);
}

app.on('second-instance', () => {
  windowManager?.openAndHold();
});

app.on('window-all-closed', () => {
  // Keep tray app alive on Windows until user quits explicitly.
});

app.on('before-quit', (event) => {
  if (cleanupStarted) {
    return;
  }
  cleanupStarted = true;
  windowManager?.setQuitting(true);
  configStore?.saveSync();
  unregisterShortcuts();
  trayManager?.destroy();

  if (windowManager) {
    event.preventDefault();
    void windowManager.destroy().finally(() => {
      app.exit(0);
    });
  }
});

app
  .whenReady()
  .then(async () => {
    const tempProfileRoot = isSmokeTest
      ? fs.mkdtempSync(path.join(os.tmpdir(), 'quick-ai-smoke-'))
      : undefined;

    configStore = new ConfigStore(
      tempProfileRoot ? path.join(tempProfileRoot, 'config.json') : undefined
    );
    const showWelcome = configStore.isFirstRun() && !isSmokeTest;
    if (showWelcome) {
      // The overlay has no background of its own, so start with the text color that suits
      // the windows and wallpaper it will sit on.
      configStore.update({ textTheme: nativeTheme.shouldUseDarkColors ? 'light' : 'dark' });
    }
    let trayRef: TrayManager | null = null;
    windowManager = new WindowManager(
      configStore,
      () => {
        trayRef?.refresh();
      },
      tempProfileRoot
    );
    trayManager = new TrayManager(windowManager);
    trayRef = trayManager;

    await windowManager.init();
    trayManager.init();
    registerIpc(windowManager, trayManager);
    if (showWelcome) {
      windowManager.openAndHold();
    }
    await setUpHotkeys(windowManager, trayManager, configStore);

    if (isSmokeTest && tempProfileRoot) {
      try {
        await runSmokeTest(windowManager, tempProfileRoot);
        cleanupStarted = true;
        unregisterShortcuts();
        trayManager.destroy();
        app.exit(0);
      } catch (err) {
        console.error('SMOKE_TEST_FAILED:', err);
        cleanupStarted = true;
        await windowManager.destroy().catch(() => {});
        unregisterShortcuts();
        trayManager.destroy();
        app.exit(1);
      }
    }
  })
  .catch((err) => {
    console.error('[main] Fatal startup error:', err);
    app.exit(1);
  });
