import { globalShortcut } from 'electron';
import { claimHotkeys, type ActiveHotkeys, type HotkeyId } from '../shared/hotkeys';
import type { WindowManager } from './windowManager';

export function registerShortcuts(
  windowManager: WindowManager,
  altGrKeys: readonly string[]
): ActiveHotkeys {
  const handlers: Record<HotkeyId, () => void> = {
    toggle: () => windowManager.toggleExpand(),
    captureRegion: () => void windowManager.captureRegionAndAsk(),
    captureScreen: () => void windowManager.captureScreenAndAsk(),
    opacityUp: () => windowManager.stepPanelOpacity('up'),
    opacityDown: () => windowManager.stepPanelOpacity('down'),
    theme: () => windowManager.toggleTextTheme(),
    pin: () => windowManager.togglePin(),
    hide: () => windowManager.toggleFullyHidden(),
  };

  return claimHotkeys((accelerator, id) => {
    try {
      return globalShortcut.register(accelerator, handlers[id]);
    } catch (err) {
      console.warn(`[shortcuts] Failed to register ${accelerator}:`, err);
      return false;
    }
  }, altGrKeys);
}

export function unregisterShortcuts(): void {
  globalShortcut.unregisterAll();
}
