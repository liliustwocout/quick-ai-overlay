# Contributing

Bug reports, ideas and pull requests are welcome. For anything bigger than a small fix, please open an issue first so we can agree on the approach.

## Run from source

You need Windows 10 or 11, Node.js 22 or newer, and Chrome or Edge for the web tabs.

```bash
git clone https://github.com/liliustwocout/quick-ai-overlay.git
cd quick-ai-overlay
npm install
npm start
```

| Command | What it does |
| :--- | :--- |
| `npm start` | Builds and starts the app |
| `npm test` | Builds, then runs the unit tests with Node's own test runner |
| `npm run smoke` | Starts the real app with a temporary profile and checks the window helper, a Chrome or Edge window, opacity, moving, resizing and screen capture |
| `npm run dist` | Builds the portable `.exe` |

## Build the .exe

```bash
npm run dist
```

The file ends up in `release/`. `win32-helper.ps1` is unpacked from the archive (`asarUnpack`) because PowerShell has to read it from disk.

## How the code is laid out

```text
src/
├── main/
│   ├── index.ts              App start, IPC, single-instance lock, smoke test
│   ├── windowManager.ts      The dot, the panel, collapsing, asking about the screen
│   ├── regionSelector.ts     The dimmed overlay for dragging over an area
│   ├── browserController.ts  Starts Chrome or Edge with its own profile and tracks the windows
│   ├── win32Bridge.ts        Talks to win32-helper.ps1 over JSON lines
│   ├── win32-helper.ps1      Win32 and GDI+ calls: move, fade, capture, keyboard layout
│   ├── aiClient.ts           Streaming requests to Gemini and OpenAI-style APIs
│   ├── config.ts             Reads, checks and saves config.json
│   ├── shortcuts.ts          Registers the global shortcuts
│   └── tray.ts               Tray icon and menu
├── preload/                  One small bridge per window
├── renderer/
│   ├── dot/                  The dot
│   ├── panel/                Toolbar, chat and settings
│   └── region/               The area picker
└── shared/                   Types, defaults, geometry, shortcuts and prompts, all without Electron
tests/                        Unit tests for shared/, config and aiClient
```

The renderer pages run sandboxed, with `contextIsolation` on and `nodeIntegration` off. Chat Markdown is built with DOM calls, never with `innerHTML`.

## Before you open a pull request

1. Keep it to one change, and add a test in `tests/` when the logic changes.
2. Run `npm test` and `npm run smoke`.
3. If the look changes, add a screenshot.
