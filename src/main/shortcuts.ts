import { globalShortcut } from 'electron';
import type { WindowManager } from './windowManager';

interface ShortcutBinding {
  accelerator: string;
  handler: () => void;
}

const CAPTURE_CANDIDATES = [
  'CommandOrControl+Alt+Q',
  'Alt+Shift+S',
  'CommandOrControl+Alt+A',
];

function formatAccelerator(accel: string): string {
  return accel.replace('CommandOrControl', 'Ctrl');
}

export function registerShortcuts(windowManager: WindowManager): { captureHotkey: string } {
  const bindings: ShortcutBinding[] = [
    {
      accelerator: 'Alt+Space',
      handler: () => windowManager.toggleExpand(),
    },
    {
      accelerator: 'CommandOrControl+Alt+Up',
      handler: () => windowManager.stepPanelOpacity('up'),
    },
    {
      accelerator: 'CommandOrControl+Alt+Down',
      handler: () => windowManager.stepPanelOpacity('down'),
    },
    {
      accelerator: 'CommandOrControl+Alt+H',
      handler: () => windowManager.toggleStealthHide(),
    },
    {
      accelerator: 'CommandOrControl+Alt+P',
      handler: () => windowManager.togglePin(),
    },
    {
      accelerator: 'CommandOrControl+Alt+T',
      handler: () => windowManager.toggleTextTheme(),
    },
  ];

  for (const { accelerator, handler } of bindings) {
    try {
      const ok = globalShortcut.register(accelerator, handler);
      if (!ok) {
        console.warn(`[shortcuts] Could not register shortcut: ${accelerator}`);
      }
    } catch (err) {
      console.warn(`[shortcuts] Failed to register ${accelerator}:`, err);
    }
  }

  let captureHotkey = 'Ctrl+Alt+Q';
  for (const accel of CAPTURE_CANDIDATES) {
    try {
      const ok = globalShortcut.register(accel, () => {
        void windowManager.captureScreenAndAsk();
      });
      if (ok) {
        captureHotkey = formatAccelerator(accel);
        break;
      }
      console.warn(`[shortcuts] Could not register capture shortcut: ${accel}`);
    } catch (err) {
      console.warn(`[shortcuts] Failed to register capture shortcut ${accel}:`, err);
    }
  }

  return { captureHotkey };
}

export function unregisterShortcuts(): void {
  globalShortcut.unregisterAll();
}
