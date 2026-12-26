# Quick AI Overlay

**English** · [Tiếng Việt](README.vi.md)

[![CI](https://github.com/liliustwocout/quick-ai-overlay/actions/workflows/ci.yml/badge.svg)](https://github.com/liliustwocout/quick-ai-overlay/actions/workflows/ci.yml)
[![Platform: Windows 10/11](https://img.shields.io/badge/platform-Windows%2010%2F11-0078D6?logo=windows&logoColor=white)](https://github.com/liliustwocout/quick-ai-overlay)
[![Electron 35](https://img.shields.io/badge/Electron-35-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Release v1.0.0](https://img.shields.io/badge/download-v1.0.0%20(.exe)-brightgreen?logo=github&logoColor=white)](https://github.com/liliustwocout/quick-ai-overlay/releases/download/v1.0.0/Quick.AI.Overlay.1.0.0.exe)

> ### Download for Windows
> **[Download Quick.AI.Overlay.1.0.0.exe](https://github.com/liliustwocout/quick-ai-overlay/releases/download/v1.0.0/Quick.AI.Overlay.1.0.0.exe)** (~80 MB, portable — no install required) · [All Releases](https://github.com/liliustwocout/quick-ai-overlay/releases/latest)
>
> *Builds & checksums (`SHA256SUMS.txt`) are automated via [GitHub Actions](https://github.com/liliustwocout/quick-ai-overlay/actions). Because the binary is unsigned, Windows SmartScreen may prompt on first launch (**More info → Run anyway**).*

<p align="center">
  <img src="assets/demo.gif" alt="Quick AI Overlay Demo" width="820" />
</p>

A minimalist, always-on-top AI lookup overlay for Windows that sleeps as a tiny **8 px dot** in the corner of your screen. Hover over it (or press `Alt + Space`) to bring up your AI assistant immediately with **1%–100% adjustable opacity** and a **fully transparent, text-only interface** — no clutter, no taskbar entry, no reload delays.

---

## How It Works

Quick AI Overlay supports **two complementary modes** inside one compact control bar:

1. **Direct AI Chat (`Chat` tab) — 100% transparent, text only**
   - Renders inside a truly frameless, transparent Electron window with zero background fill and zero drop shadow.
   - Streams answers directly from official APIs: **Gemini** (free tier available), **OpenAI**, **DeepSeek**, **OpenRouter**, or any **OpenAI-compatible endpoint** (Ollama, LM Studio, etc.).
   - Pre-configured with a concise **System Prompt** so answers go straight to the point (fully editable in Settings).
   - Supports **silent one-hotkey screen capture** (`Ctrl + Alt + Q`) that captures your active screen in the background and streams the answer without popping up or stealing focus.

2. **Web AI Tabs (`GPT`, `Gemini`, plus optional `Claude` and `Perp`) — real Chrome / Edge**
   - Launches genuine **Google Chrome** or **Microsoft Edge** in `--app` mode inside an isolated `--user-data-dir` profile.
   - Positioned flush below the floating control bar, hidden from the taskbar (`WS_EX_TOOLWINDOW`), always on top, and dimmed uniformly via Win32 `LWA_ALPHA` (`1%–100%`).
   - Switching tabs or collapsing only hides/shows windows — your conversations stay alive with zero reloads.

> **Why real Chrome/Edge instead of an embedded WebView?**  
> Google blocks Google Account sign-in inside embedded Electron/WebView browsers (*"This browser or app may not be secure"*). Launching real Chrome or Edge with clean flags and an isolated profile lets Google OAuth, 2FA, Passkeys, ChatGPT, and Claude sign-in work normally without touching your main browser profile.

---

## Features

- **Tiny Corner Dot Mode:** Sleeps as a flat `8 px` dot (black or white) tucked in a screen corner with adjustable dot opacity (`1%–100%`).
- **Hover-to-Open & Auto-Collapse:** Opens after a short `80 ms` hover debounce and collapses automatically when your cursor leaves (`450 ms`). Toggle **Pin** (`Ctrl + Alt + P`) to keep it open.
- **1%–100% Opacity Control:** Smooth slider, quick presets (`1%`, `5%`, `15%`, `40%`, `100%`), and global hotkeys.
- **Black / White Text Contrast Toggle:** Switch the entire transparent overlay (and dot) between `#000000` and `#FFFFFF` with one click (`◐`) or `Ctrl + Alt + T` to stay readable over any wallpaper or app.
- **Silent Screenshot Lookup (`Ctrl + Alt + Q`):** Captures your active display via Win32/GDI+ (with Electron `desktopCapturer` fallback) without popping up when collapsed, and sends it straight to your Vision-capable API backend.
- **Concise Customizable System Prompt:** Defaults to shortest-possible direct answers; customize anytime in **Settings (`⚙`) → System Prompt**.
- **Drag & Resize Memory:** Pure pointer dragging (avoiding Windows 11 DWM caption artifacts) with automatic persistence for window position (`panelX`, `panelY`), size, corner, opacity, theme, and visible tabs.
- **System Tray Control:** Switch browser engine (`Auto` / `Chrome` / `Edge`), toggle visible AI tabs, change corner, adjust dot opacity, enable **Start with Windows**, or reset layout.

---

## Requirements

- **Windows 10 or Windows 11** (x64)
- **Node.js 22+** and **npm** (to run from source or build the portable `.exe`)
- **Google Chrome** or **Microsoft Edge** (only required for Web AI tabs)
- *(Optional)* An API key for the transparent **`Chat`** tab (e.g., a free key from [Google AI Studio](https://aistudio.google.com/apikey))

---

## Quick Start

### Option 1: Download Prebuilt `.exe` (Recommended)

Download the latest portable Windows executable from **[GitHub Releases](https://github.com/liliustwocout/quick-ai-overlay/releases/latest)** and run `Quick AI Overlay 1.0.0.exe` directly — no installation or Node.js required.

> **Note:** Because the binary is unsigned, Windows SmartScreen may prompt on first run (**More info → Run anyway**).

### Option 2: Run from Source

```bash
# Clone the repository
git clone https://github.com/liliustwocout/quick-ai-overlay.git
cd quick-ai-overlay

# Install dependencies
npm install

# Run in development / desktop mode
npm start
```

### Build a Portable Windows `.exe`

```bash
npm run dist
```

The standalone portable executable is written to `release/Quick AI Overlay 1.0.0.exe` (and unpacked under `release/win-unpacked/`).

> **Note:** `scripts/copy-assets.js` copies `src/main/win32-helper.ps1` to `dist/main/`, and `electron-builder` unpacks it via `asarUnpack` so PowerShell can execute it reliably from the packaged binary.

---

## API Configuration (`Chat` Tab)

Open **Settings (`⚙`)** inside the **`Chat`** tab, choose a backend, paste your API key, and click **Save & Back**.

| Backend | Default Model | Endpoint | Vision (`Ctrl + Alt + Q`) | API Key Portal |
| :--- | :--- | :--- | :---: | :--- |
| **Gemini** *(default)* | `gemini-3.5-flash-lite` | Google AI Studio SSE | Yes | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| **OpenAI** | `gpt-4o-mini` | `api.openai.com/v1/chat/completions` | Yes | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| **DeepSeek** | `deepseek-chat` | `api.deepseek.com/chat/completions` | Text only | [platform.deepseek.com/api_keys](https://platform.deepseek.com/api_keys) |
| **OpenRouter** | `google/gemini-3.5-flash-lite` | `openrouter.ai/api/v1/chat/completions` | Yes (model-dependent) | [openrouter.ai/keys](https://openrouter.ai/keys) |
| **Custom** | `llama3.2` | Custom OpenAI-compatible URL (e.g. Ollama) | Model-dependent | Optional |

- **Free Gemini Quota Tip:** On Google AI Studio's free tier, `gemini-3.5-flash-lite` typically allows ~**15 RPM**, ~**500 RPD** (resets daily at `00:00` PT), and ~**250,000 TPM** per Google Cloud project. Check your live quotas directly in Google AI Studio as Google may adjust limits over time.
- **DeepSeek Note:** DeepSeek supports `deepseek-chat` and `deepseek-reasoner` for text chat. If you trigger screenshot lookup while DeepSeek is selected, the app prompts you to switch to a Vision-capable backend (Gemini, OpenAI, or OpenRouter).
- **Local Config Path:** Settings are persisted in `%APPDATA%\quick-ai-overlay\config.json` (and automatically migrated across versions).

---

## Global Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Alt + Space` | Expand / collapse the overlay to the corner dot |
| `Ctrl + Alt + Q` | Silent screenshot capture & instant AI lookup *(falls back to `Alt+Shift+S` / `Ctrl+Alt+A` if occupied)* |
| `Ctrl + Alt + T` | Toggle text & dot color (**Black** `#000000` ↔ **White** `#FFFFFF`) |
| `Ctrl + Alt + ↑` / `↓` | Increase / decrease opacity (`1%` → `100%`) |
| `Ctrl + Alt + P` | Pin / unpin the overlay open |
| `Ctrl + Alt + H` | Stealth hide both overlay and dot / show again |

> Right-click either the **corner dot** or the **System Tray icon** to access all settings, switch browsers, toggle `Claude` / `Perplexity` tab visibility, change anchor corner, enable **Start with Windows**, or quit.

---

## Scripts & Testing

| Command | Description |
| :--- | :--- |
| `npm run build` | Compile main, preload, shared, and renderer TypeScript + copy static assets & `win32-helper.ps1` |
| `npm start` | Build and launch Electron |
| `npm test` | Build app + tests and run Node's built-in test runner (`node --test`) |
| `npm run smoke` | Run end-to-end Electron smoke test (`--smoke-test`): Win32 bridge, Chrome `--app` launch, opacity `1%`, move/resize, and screen capture check |
| `npm run dist` | Build portable Windows `.exe` with `electron-builder` |

---

## Architecture & Project Structure

```text
quick-ai-overlay/
├── scripts/
│   └── copy-assets.js          # Copies renderer HTML/CSS and win32-helper.ps1 into dist/
├── src/
│   ├── main/
│   │   ├── index.ts            # App bootstrap, IPC registration, single-instance lock, --smoke-test
│   │   ├── windowManager.ts    # Two-window orchestrator (dot + transparent toolbar/chat) & sync loop
│   │   ├── browserController.ts# Real Chrome/Edge --app launcher with isolated profiles & HWND tracking
│   │   ├── win32Bridge.ts      # Persistent JSON-line IPC client wrapping win32-helper.ps1
│   │   ├── win32-helper.ps1    # Win32/DWM/GDI+ helper (SetWindowPos, LWA_ALPHA, CopyFromScreen)
│   │   ├── aiClient.ts         # Streaming SSE client (Gemini, OpenAI, DeepSeek, OpenRouter, Custom)
│   │   ├── config.ts           # Validated config.json store with automatic schema migrations
│   │   ├── shortcuts.ts        # Global hotkey bindings with capture-key fallback
│   │   └── tray.ts             # Programmatic PNG tray icon & dynamic context menu
│   ├── preload/
│   │   ├── dotPreload.ts       # Sandboxed preload bridge for dotWindow
│   │   └── panelPreload.ts     # Sandboxed preload bridge for toolbar/chat window
│   ├── renderer/
│   │   ├── dot/                # Minimal 8 px corner dot UI (HTML/CSS/TS)
│   │   └── panel/              # Transparent toolbar, direct AI chat UI & inline settings
│   └── shared/
│       ├── types.ts            # Shared types, defaults, and IPC channel constants
│       ├── providers.ts        # Default AI providers, default models, URL normalization
│       └── geometry.ts         # Opacity steps, corner anchoring, work-area clamping, stacked layout
└── tests/
    ├── aiClient.test.ts        # Request builder & SSE parser unit tests
    └── geometry.test.ts        # Opacity, bounds, clamping & URL helper unit tests
```

---

## Privacy & Security

- **Zero Telemetry:** No analytics, no tracking, and no intermediate proxy server. API requests go directly from your machine to the provider you configure.
- **Local Storage Only:** API keys, preferences, and browser sessions stay strictly on your PC (`%APPDATA%\quick-ai-overlay\`).
- **Isolated Browser Profiles:** Web AI tabs use a dedicated `--user-data-dir` without `--remote-debugging-port` or `--enable-automation`.
- **Sandboxed Renderers:** Both preload scripts run with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`. Chat Markdown rendering uses DOM APIs only (no raw `innerHTML` injection).

---

## Known Limitations

- **Windows only:** Window opacity layering, taskbar hiding, and GDI+ capture rely on Win32 / DWM APIs.
- **Web AI transparency:** Genuine Chrome/Edge windows apply uniform opacity (`LWA_ALPHA`) across both text and page background. Use the **`Chat`** (API) tab for true 100% background-free, text-only transparency.
- **Unsigned portable binary:** `electron-builder` is configured with `signAndEditExecutable: false`, so Windows SmartScreen may show an unrecognized-app prompt the first time you run a self-built `.exe`.

---

## Roadmap

- [ ] Region/area screenshot selector (snip a specific part of the screen instead of full display)
- [ ] In-app hotkey remapping UI
- [ ] Click-through toggle mode (read answers while clicking straight through the overlay)
- [ ] English / Vietnamese UI language toggle
- [ ] Optional auto-update check against GitHub Releases

---

## Contributing

Contributions, bug reports, and feature requests are welcome!

1. Fork this repository and create a feature branch (`git checkout -b feat/my-feature`).
2. Keep changes focused and add unit tests under `tests/` when changing logic.
3. Run `npm test` and `npm run smoke` before opening a pull request.

## License

Released under the [MIT License](LICENSE).
