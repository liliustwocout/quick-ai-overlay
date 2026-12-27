import path from 'path';
import { BrowserWindow } from 'electron';
import { regionFromDrag } from '../shared/geometry';
import { IPC, type Rect } from '../shared/types';

/** Dims one display and lets the user drag over the part they want to ask about. */
export class RegionSelector {
  private win: BrowserWindow | null = null;

  /** Resolves with a screen rect, or null when the user backs out. */
  select(display: Rect): Promise<Rect | null> {
    this.cancel();

    return new Promise((resolve) => {
      const win = new BrowserWindow({
        ...display,
        title: '',
        frame: false,
        thickFrame: false,
        roundedCorners: false,
        transparent: true,
        hasShadow: false,
        backgroundColor: '#00000000',
        alwaysOnTop: true,
        skipTaskbar: true,
        resizable: false,
        movable: false,
        minimizable: false,
        maximizable: false,
        fullscreenable: false,
        show: false,
        webPreferences: {
          preload: path.join(__dirname, '../preload/regionPreload.js'),
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
        },
      });
      this.win = win;

      let region: Rect | null = null;
      const close = () => {
        if (!win.isDestroyed()) {
          win.destroy();
        }
      };

      win.on('closed', () => {
        if (this.win === win) {
          this.win = null;
        }
        resolve(region);
      });

      win.webContents.ipc.on(
        IPC.REGION_SELECTED,
        (_event, startX: number, startY: number, endX: number, endY: number) => {
          region = regionFromDrag({ x: startX, y: startY }, { x: endX, y: endY }, display);
          close();
        }
      );
      win.webContents.ipc.on(IPC.REGION_CANCELLED, close);
      win.webContents.once('render-process-gone', close);

      win.webContents.once('did-finish-load', () => {
        win.setAlwaysOnTop(true, 'screen-saver');
        // Electron can missize a window created on a display with another scale factor.
        win.setBounds(display);
        win.show();
        win.focus();
        // Switching to another app must not leave the screen dimmed.
        win.once('blur', close);
      });

      win.loadFile(path.join(__dirname, '../renderer/region/index.html')).catch(close);
    });
  }

  cancel(): void {
    if (this.win && !this.win.isDestroyed()) {
      this.win.destroy();
    }
  }
}
