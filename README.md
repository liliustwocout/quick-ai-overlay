# Quick AI Overlay

**English** · [Tiếng Việt](README.vi.md)

**Ask AI about whatever is on your screen with one shortcut.** The rest of the time it is a small dot in the corner of Windows. Answers float over your work as plain text, with no window around them.

<p align="center">
  <img src="assets/demo.gif" alt="A practice quiz asks what console.log(typeof null) prints. Ctrl + Alt + Q is pressed, the dot in the corner opens into a see-through chat, and the answer reads: B, object." width="820" />
  <br />
  <sub>Stuck on a practice question: press <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>Q</kbd>, hover the dot, read the answer.</sub>
</p>

### [Download for Windows](https://github.com/liliustwocout/quick-ai-overlay/releases/latest)

One portable `.exe`, about 80 MB, nothing to install. Windows 10 and 11.

[![Release](https://img.shields.io/github/v/release/liliustwocout/quick-ai-overlay)](https://github.com/liliustwocout/quick-ai-overlay/releases/latest)
[![CI](https://github.com/liliustwocout/quick-ai-overlay/actions/workflows/ci.yml/badge.svg)](https://github.com/liliustwocout/quick-ai-overlay/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

## What it does

- **Asks about your screen.** `Alt + Shift + S` lets you drag over the part you mean. `Ctrl + Alt + Q` sends the whole screen. You don't have to type: if the picture shows a question, an error or a problem, you get a short answer to it.
- **Stays out of the way.** At rest it is an 8 px dot, with no window and no taskbar button. Hover to open it, move away to close it, or pin it open.
- **Is see-through.** The chat is text with no background. Set its opacity from 1% to 100% and switch between black and white text, so it reads well over anything.
- **Uses the model you choose.** Gemini (it has a free tier), OpenAI, DeepSeek, OpenRouter, or a model on your own PC through Ollama or LM Studio.
- **Works without an API key too.** The ChatGPT, Gemini, Claude and Perplexity tabs open the real sites in your own Chrome or Edge, docked under the same bar, so you sign in the way you always do.

|  | In a browser tab | With Quick AI Overlay |
| :--- | :--- | :--- |
| Ask about something on screen | Take a screenshot, switch windows, paste it, type a question | One shortcut |
| Read the answer | The tab covers your work | The text floats over your work |
| Get back to work | Switch back and find your place | Move the mouse away |

## Getting started

1. Download the `.exe` from the [latest release](https://github.com/liliustwocout/quick-ai-overlay/releases/latest) and run it.
2. Windows may warn you because the file is not code-signed. Choose **More info → Run anyway**. If you would rather not, you can [build it yourself](CONTRIBUTING.md#build-the-exe).
3. To ask about your screen, open the **Chat** tab, click ⚙ and paste an API key. [Google AI Studio](https://aistudio.google.com/apikey) gives out free ones for Gemini.

If you only want ChatGPT or Gemini in the corner of your screen, skip step 3 and sign in on their tabs.

## Shortcuts

| Shortcut | What it does |
| :--- | :--- |
| `Alt + Space` | Open the panel, or collapse it to the dot |
| `Alt + Shift + S` | Drag over an area and ask about it |
| `Ctrl + Alt + Q` | Ask about the whole screen |
| `Ctrl + Alt + ↑` / `↓` | More or less opaque |
| `Ctrl + Alt + T` | Black or white text |
| `Ctrl + Alt + P` | Pin the panel open |
| `Ctrl + Alt + H` | Hide the dot, or bring it back |

- If another app already uses one of these, Quick AI Overlay picks a free one and tells you. The tray menu lists the shortcuts that work on your PC.
- On keyboards where `AltGr` types a character, such as `@` on a German layout, the app leaves that combination alone.
- When the panel is collapsed, `Ctrl + Alt + Q` works in the background and the answer waits behind the dot. An area you drag over opens the panel by itself.

Right-click the dot or the tray icon for everything else: which tabs to show, which corner to use, Chrome or Edge, and starting with Windows.

## Models for the Chat tab

| Backend | Default model | Reads screenshots |
| :--- | :--- | :--- |
| Gemini (default) | `gemini-3.5-flash-lite` | Yes |
| OpenAI | `gpt-4o-mini` | Yes |
| OpenRouter | `google/gemini-3.5-flash-lite` | Depends on the model |
| Custom URL, such as Ollama or LM Studio | `llama3.2` | Depends on the model |
| DeepSeek | `deepseek-chat` | No, text only |

You can change the model and the system prompt in ⚙. For screenshots with Ollama, pick a vision model such as `llama3.2-vision`.

## Questions

**Why do the web tabs use real Chrome or Edge?**
Google blocks account sign-in inside embedded browsers ("This browser or app may not be secure"). So the app starts the Chrome or Edge you already have, with a separate profile, and docks that window under its own bar. Google sign-in, 2FA and passkeys work, and your main browser profile is left alone.

**What leaves my PC?**
Only what you send. Messages and screenshots go straight to the provider you picked. There is no account, no telemetry and no server in between. Screenshots stay in memory and are never written to disk. Your API key is stored as plain text in `%APPDATA%\quick-ai-overlay\config.json`, so treat that file like a password.

**Can I use it in an exam or an interview?**
Only where AI help is allowed. It is made for studying and working, and it does not hide from screen sharing or proctoring software.

## Known limits

- Windows only. Docking, fading and screen capture rely on Win32.
- Web tabs fade as a whole, text and background together. Only the Chat tab is text with no background.
- You can drag over one display at a time, the one your mouse is on.

## Roadmap

- [ ] Click through the overlay while you read
- [ ] Change shortcuts in Settings
- [ ] Interface in Vietnamese
- [ ] Check for new versions

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/liliustwocout/quick-ai-overlay/issues). [CONTRIBUTING.md](CONTRIBUTING.md) explains how to run the app from source and how the code is laid out.

If the app is useful to you, a star helps other people find it.

## License

[MIT](LICENSE)
