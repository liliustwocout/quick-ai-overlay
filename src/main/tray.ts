import zlib from 'zlib';
import { app, Menu, nativeImage, Tray, type NativeImage } from 'electron';
import { DEFAULT_PROVIDERS } from '../shared/providers';
import type { BrowserPreference, Corner } from '../shared/types';
import { detectBrowsers } from './browserController';
import type { WindowManager } from './windowManager';

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function createTrayIcon(): NativeImage {
  const size = 32;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const center = (size - 1) / 2;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const dx = x - center;
      const dy = y - center;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const px = rowStart + 1 + x * 4;

      if (dist <= 13.5) {
        if (dist <= 5.2) {
          raw[px] = 165;
          raw[px + 1] = 243;
          raw[px + 2] = 252;
          raw[px + 3] = 255;
        } else if (dist >= 11.8) {
          raw[px] = 100;
          raw[px + 1] = 140;
          raw[px + 2] = 175;
          raw[px + 3] = 255;
        } else {
          raw[px] = 24;
          raw[px + 1] = 28;
          raw[px + 2] = 38;
          raw[px + 3] = 255;
        }
      } else {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw);
  const png = Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);

  return nativeImage.createFromBuffer(png);
}

const PANEL_OPACITY_PRESETS = [0.01, 0.05, 0.15, 0.35, 0.7, 1.0];
const DOT_OPACITY_PRESETS = [0.01, 0.05, 0.15, 0.35, 0.7, 1.0];

const CORNER_LABELS: Array<{ id: Corner; label: string }> = [
  { id: 'bottom-right', label: 'Bottom Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-right', label: 'Top Right' },
];

function withHotkey(label: string, hotkey: string | null | undefined): string {
  return hotkey ? `${label} (${hotkey})` : label;
}

export class TrayManager {
  private tray: Tray | null = null;
  private readonly windowManager: WindowManager;

  constructor(windowManager: WindowManager) {
    this.windowManager = windowManager;
  }

  init(): void {
    this.tray = new Tray(createTrayIcon());
    this.tray.on('click', () => {
      this.windowManager.toggleExpand();
    });
    this.refresh();
  }

  private buildMenu(): Menu {
    const config = this.windowManager.getConfig();
    const isVisible = this.windowManager.isPanelVisible();
    const isHidden = this.windowManager.isFullyHidden();
    const hotkeys = this.windowManager.getHotkeys();
    const installed = detectBrowsers();
    const hasChrome = installed.some((b) => b.kind === 'chrome');
    const hasEdge = installed.some((b) => b.kind === 'edge');

    const browserChoices: Array<{ id: BrowserPreference; label: string; enabled: boolean }> = [
      { id: 'auto', label: 'Auto (Chrome → Edge)', enabled: installed.length > 0 },
      { id: 'chrome', label: hasChrome ? 'Google Chrome' : 'Google Chrome (not found)', enabled: hasChrome },
      { id: 'edge', label: hasEdge ? 'Microsoft Edge' : 'Microsoft Edge (not found)', enabled: hasEdge },
    ];

    return Menu.buildFromTemplate([
      {
        label: withHotkey(isVisible ? 'Collapse to Dot' : 'Open Panel', hotkeys?.toggle),
        click: () => this.windowManager.toggleExpand(),
      },
      {
        label: withHotkey('Ask About an Area', hotkeys?.captureRegion),
        click: () => {
          void this.windowManager.captureRegionAndAsk();
        },
      },
      {
        label: withHotkey('Ask About the Whole Screen', hotkeys?.captureScreen),
        click: () => {
          void this.windowManager.captureScreenAndAsk();
        },
      },
      {
        label: withHotkey('Pin Open', hotkeys?.pin),
        type: 'checkbox',
        checked: config.pinned,
        click: (item) => this.windowManager.setPinned(item.checked),
      },
      {
        label: withHotkey('Hide Dot Completely', hotkeys?.hide),
        type: 'checkbox',
        checked: isHidden,
        click: () => this.windowManager.toggleFullyHidden(),
      },
      { type: 'separator' },
      {
        label: 'AI Provider',
        submenu: DEFAULT_PROVIDERS.filter((p) => config.visibleProviders.includes(p.id)).map(
          (p) => ({
            label: p.label,
            type: 'radio' as const,
            checked: config.activeProvider === p.id,
            click: () => this.windowManager.switchProvider(p.id),
          })
        ),
      },
      {
        label: 'Settings',
        submenu: [
          {
            label: withHotkey('Text Color', hotkeys?.theme),
            submenu: [
              {
                label: 'Black (#000000)',
                type: 'radio' as const,
                checked: config.textTheme === 'dark',
                click: () => this.windowManager.setTextTheme('dark'),
              },
              {
                label: 'White (#FFFFFF)',
                type: 'radio' as const,
                checked: config.textTheme === 'light',
                click: () => this.windowManager.setTextTheme('light'),
              },
            ],
          },
          { type: 'separator' },
          {
            label: 'Visible AI Tabs',
            submenu: DEFAULT_PROVIDERS.map((p) => {
              const isShown = config.visibleProviders.includes(p.id);
              return {
                label: p.label,
                type: 'checkbox' as const,
                checked: isShown,
                enabled: !isShown || config.visibleProviders.length > 1,
                click: () => this.windowManager.toggleProviderVisibility(p.id),
              };
            }),
          },
        ],
      },
      {
        label: 'Browser',
        submenu: browserChoices.map((b) => ({
          label: b.label,
          type: 'radio' as const,
          enabled: b.enabled,
          checked: config.browser === b.id,
          click: () => this.windowManager.setBrowserPreference(b.id),
        })),
      },
      {
        label: `Panel Opacity (${Math.round(config.panelOpacity * 100)}%)`,
        submenu: PANEL_OPACITY_PRESETS.map((value) => ({
          label: `${Math.round(value * 100)}%`,
          type: 'radio' as const,
          checked: Math.abs(config.panelOpacity - value) < 0.005,
          click: () => this.windowManager.setPanelOpacity(value),
        })),
      },
      {
        label: `Dot Opacity (${Math.round(config.dotOpacity * 100)}%)`,
        submenu: DOT_OPACITY_PRESETS.map((value) => ({
          label: `${Math.round(value * 100)}%`,
          type: 'radio' as const,
          checked: Math.abs(config.dotOpacity - value) < 0.005,
          click: () => this.windowManager.setDotOpacity(value),
        })),
      },
      {
        label: 'Corner',
        submenu: CORNER_LABELS.map((c) => ({
          label: c.label,
          type: 'radio' as const,
          checked: config.corner === c.id,
          click: () => this.windowManager.setCorner(c.id),
        })),
      },
      { type: 'separator' },
      {
        label: 'Start with Windows',
        type: 'checkbox',
        checked: config.startWithWindows,
        click: (item) => this.windowManager.setStartWithWindows(item.checked),
      },
      {
        label: 'Reset Size & Position',
        click: () => this.windowManager.resetLayout(),
      },
      { type: 'separator' },
      {
        label: 'Quit Quick AI Overlay',
        click: () => {
          this.windowManager.setQuitting(true);
          app.quit();
        },
      },
    ]);
  }

  refresh(): void {
    if (!this.tray || this.tray.isDestroyed()) {
      return;
    }
    this.tray.setToolTip(withHotkey('Quick AI Overlay', this.windowManager.getHotkeys()?.toggle));
    this.tray.setContextMenu(this.buildMenu());
  }

  notifyHotkeyChanges(changes: string): void {
    this.tray?.displayBalloon({
      iconType: 'info',
      title: 'Some shortcuts are different on this PC',
      content: changes,
    });
  }

  showContextMenu(): void {
    this.buildMenu().popup();
  }

  destroy(): void {
    if (this.tray && !this.tray.isDestroyed()) {
      this.tray.destroy();
    }
    this.tray = null;
  }
}
