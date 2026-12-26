# Quick AI Overlay

[English](README.md) · **Tiếng Việt**

[![CI](https://github.com/liliustwocout/quick-ai-overlay/actions/workflows/ci.yml/badge.svg)](https://github.com/liliustwocout/quick-ai-overlay/actions/workflows/ci.yml)
[![Platform: Windows 10/11](https://img.shields.io/badge/platform-Windows%2010%2F11-0078D6?logo=windows&logoColor=white)](https://github.com/liliustwocout/quick-ai-overlay)
[![Electron 35](https://img.shields.io/badge/Electron-35-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Release v1.0.0](https://img.shields.io/badge/download-v1.0.0%20(.exe)-brightgreen?logo=github&logoColor=white)](https://github.com/liliustwocout/quick-ai-overlay/releases/download/v1.0.0/Quick.AI.Overlay.1.0.0.exe)

> ### Tải xuống cho Windows
> **[Tải trực tiếp Quick.AI.Overlay.1.0.0.exe](https://github.com/liliustwocout/quick-ai-overlay/releases/download/v1.0.0/Quick.AI.Overlay.1.0.0.exe)** (~80 MB, bản portable — không cần cài đặt) · [Tất cả phiên bản](https://github.com/liliustwocout/quick-ai-overlay/releases/latest)
>
> *Quá trình build & mã kiểm tra `SHA256SUMS.txt` được tự động hóa qua [GitHub Actions](https://github.com/liliustwocout/quick-ai-overlay/actions). Do file `.exe` chưa ký số, lần đầu mở Windows SmartScreen có thể cảnh báo (**More info → Run anyway**).*

<p align="center">
  <img src="assets/demo.gif" alt="Quick AI Overlay Demo" width="820" />
</p>

Ứng dụng tra cứu AI siêu gọn luôn nổi trên cùng (always-on-top) dành cho Windows. Khi không dùng, app thu gọn thành **1 dấu chấm nhỏ `8 px`** ở góc màn hình. Rê chuột (hoặc bấm `Alt + Space`) để mở ngay khung tra cứu AI với **độ mờ tùy chỉnh `1%–100%`** và **giao diện trong suốt hoàn toàn, chỉ chữ phẳng** — không chiếm thanh Taskbar, không tải lại trang khi đóng/mở.

---

## Cách hoạt động

Quick AI Overlay kết hợp **2 chế độ** ngay trên cùng 1 thanh điều khiển mỏng:

1. **Tab `Chat` (gọi API trực tiếp) — trong suốt 100%, chỉ có chữ**
   - Chạy trong cửa sổ Electron không viền, nền trong suốt thật sự, không đổ bóng.
   - Hỗ trợ streaming từ các API chính thức: **Gemini** (có gói miễn phí), **OpenAI**, **DeepSeek**, **OpenRouter**, hoặc **endpoint OpenAI-compatible tùy chỉnh** (Ollama, LM Studio...).
   - Có sẵn **System Prompt mặc định** yêu cầu AI trả lời ngắn gọn nhất có thể (chỉnh sửa trực tiếp trong Settings).
   - Hỗ trợ **chụp màn hình & gửi AI chạy ngầm bằng 1 phím tắt (`Ctrl + Alt + Q`)**: không tự popup hay cướp focus khi cửa sổ đang thu gọn; mở overlay lên là có sẵn đáp án.

2. **Tab Web (`GPT`, `Gemini`, và tùy chọn `Claude` / `Perp`) — Chrome / Edge thật**
   - Mở **Google Chrome** hoặc **Microsoft Edge chính chủ** ở chế độ `--app` với profile riêng (`--user-data-dir`).
   - Tự căn khớp bên dưới thanh điều khiển, ẩn khỏi Taskbar (`WS_EX_TOOLWINDOW`), luôn nổi trên cùng và chỉnh mờ `1%–100%` bằng Win32 `LWA_ALPHA`.
   - Chuyển tab hoặc thu gọn chỉ ẩn/hiện cửa sổ — giữ nguyên toàn bộ đoạn chat, không tải lại trang.

> **Vì sao dùng Chrome/Edge thật cho tab web thay vì WebView nhúng?**  
> Google chặn đăng nhập tài khoản Google bên trong mọi trình duyệt nhúng (Electron/WebView) với lỗi *"This browser or app may not be secure"*. Điều khiển Chrome/Edge thật với profile tách biệt giúp đăng nhập Google OAuth, 2FA, Passkey, ChatGPT và Claude hoạt động bình thường 100% mà không đụng vào trình duyệt chính của bạn.

---

## Tính năng nổi bật

- **Chế độ dấu chấm góc màn hình:** Chấm phẳng `8 px` (đen hoặc trắng) gọn gàng ở góc màn hình, chỉnh độ mờ riêng (`1%–100%`).
- **Rê chuột mở / tự thu gọn:** Mở sau `80 ms` hover, tự thu gọn khi chuột rời khỏi cửa sổ (`450 ms`). Có nút **Pin (`Ctrl + Alt + P`)** để giữ mở cố định.
- **Độ mờ `1%–100%`:** Thanh trượt mượt, các mức nhanh (`1%`, `5%`, `15%`, `40%`, `100%`) và phím tắt tăng/giảm.
- **Đổi màu chữ Đen / Trắng (`Ctrl + Alt + T`):** Chuyển nhanh toàn bộ chữ/icon/dấu chấm giữa `#000000` và `#FFFFFF` để dễ đọc trên cả nền sáng lẫn nền tối.
- **Chụp màn hình & tra cứu ngầm (`Ctrl + Alt + Q`):** Chụp màn hình đang dùng chuột bằng Win32/GDI+ (có fallback sang `desktopCapturer`), chạy ngầm không tự popup khi đang thu gọn.
- **System Prompt ngắn gọn tùy chỉnh:** Mặc định đi thẳng vào đáp án, sửa được bất kỳ lúc nào trong **Settings (`⚙`) → System Prompt**.
- **Ghi nhớ vị trí & kích thước:** Kéo thả mượt (JS pointer drag, tránh lỗi nền trắng/xanh của Windows 11 DWM), tự động lưu tọa độ, kích thước, góc neo, độ mờ, màu chữ và các tab hiển thị.
- **System Tray đầy đủ:** Chọn trình duyệt (`Auto` / `Chrome` / `Edge`), bật/tắt tab `Chat`, `GPT`, `Gemini`, `Claude`, `Perp`, đổi góc, chỉnh độ mờ chấm, bật **Start with Windows**, hoặc reset vị trí.

---

## Yêu cầu

- **Windows 10 hoặc Windows 11** (64-bit)
- **Node.js 22+** và **npm** (khi chạy từ mã nguồn hoặc tự đóng gói `.exe`)
- **Google Chrome** hoặc **Microsoft Edge** (chỉ cần cho các tab web)
- *(Tùy chọn)* API key cho tab **`Chat`** (có thể lấy key miễn phí tại [Google AI Studio](https://aistudio.google.com/apikey))

---

## Cài đặt & chạy nhanh

### Cách 1: Tải file `.exe` dùng ngay (Khuyên dùng)

Tải bản portable mới nhất tại **[GitHub Releases](https://github.com/liliustwocout/quick-ai-overlay/releases/latest)** và mở thẳng `Quick AI Overlay 1.0.0.exe` — không cần cài đặt hay cài Node.js.

> **Lưu ý:** Do file `.exe` chưa ký số, Windows SmartScreen có thể hiện cảnh báo lần đầu (**More info → Run anyway**).

### Cách 2: Chạy từ mã nguồn

```bash
# Clone mã nguồn
git clone https://github.com/liliustwocout/quick-ai-overlay.git
cd quick-ai-overlay

# Cài dependencies
npm install

# Chạy ứng dụng
npm start
```

### Đóng gói file `.exe` portable cho Windows

```bash
npm run dist
```

File `.exe` chạy ngay không cần cài đặt sẽ nằm tại `release/Quick AI Overlay 1.0.0.exe` (bản giải nén sẵn ở `release/win-unpacked/`).

> **Lưu ý kỹ thuật:** `scripts/copy-assets.js` tự copy `src/main/win32-helper.ps1` vào `dist/main/`, và `electron-builder` tách file này qua `asarUnpack` để PowerShell chạy được trong bản `.exe`.

---

## Cấu hình API (tab `Chat`)

Mở **Settings (`⚙`)** trong tab **`Chat`**, chọn backend, dán API key và bấm **Save & Back**.

| Backend | Model mặc định | Endpoint | Gửi ảnh (`Ctrl + Alt + Q`) | Link lấy API Key |
| :--- | :--- | :--- | :---: | :--- |
| **Gemini** *(mặc định)* | `gemini-3.5-flash-lite` | Google AI Studio SSE | Có | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| **OpenAI** | `gpt-4o-mini` | `api.openai.com/v1/chat/completions` | Có | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| **DeepSeek** | `deepseek-chat` | `api.deepseek.com/chat/completions` | Chỉ văn bản | [platform.deepseek.com/api_keys](https://platform.deepseek.com/api_keys) |
| **OpenRouter** | `google/gemini-3.5-flash-lite` | `openrouter.ai/api/v1/chat/completions` | Có (tùy model) | [openrouter.ai/keys](https://openrouter.ai/keys) |
| **Custom** | `llama3.2` | URL OpenAI-compatible (vd: Ollama) | Tùy model | Tùy chọn |

- **Hạn mức gói Free của Gemini:** Với `gemini-3.5-flash-lite` trên Google AI Studio Free Tier, hạn mức thường vào khoảng **~15 RPM** (lần/phút), **~500 RPD** (lần/ngày, reset lúc `00:00` giờ PT ≈ `14:00–15:00` giờ Việt Nam) và **~250.000 TPM**, tính theo từng Google Cloud project. Có thể xem số liệu chính xác theo tài khoản tại mục **Rate Limits / Quotas** trên Google AI Studio.
- **Lưu ý DeepSeek:** Hỗ trợ `deepseek-chat` và `deepseek-reasoner` cho chat văn bản. Khi bấm chụp màn hình lúc đang chọn DeepSeek, app sẽ nhắc chuyển sang Gemini, OpenAI hoặc OpenRouter.
- **Vị trí lưu cấu hình:** `%APPDATA%\quick-ai-overlay\config.json` (tự động migrate khi nâng phiên bản).

---

## Phím tắt toàn cục

| Phím tắt | Chức năng |
| :--- | :--- |
| `Alt + Space` | Mở nhanh / Thu gọn về dấu chấm |
| `Ctrl + Alt + Q` | Chụp màn hình ngầm & gửi AI tra ngay *(tự fallback `Alt+Shift+S` / `Ctrl+Alt+A` nếu trùng)* |
| `Ctrl + Alt + T` | Đổi màu chữ & dấu chấm (**Đen** `#000000` ↔ **Trắng** `#FFFFFF`) |
| `Ctrl + Alt + ↑` / `↓` | Tăng / Giảm Opacity (`1%` → `100%`) |
| `Ctrl + Alt + P` | Ghim mở cố định / Bỏ ghim |
| `Ctrl + Alt + H` | Ẩn hoàn toàn cả dấu chấm / Hiện lại |

> Chuột phải vào **dấu chấm góc màn hình** hoặc **icon ở System Tray** để chọn trình duyệt, bật/tắt tab `Claude` / `Perp`, đổi góc neo, bật khởi động cùng Windows hoặc thoát app.

---

## Lệnh phát triển & kiểm thử

| Lệnh | Mô tả |
| :--- | :--- |
| `npm run build` | Biên dịch TypeScript (main, preload, shared, renderer) và copy assets + `win32-helper.ps1` |
| `npm start` | Build và chạy app |
| `npm test` | Build app + tests và chạy unit tests (`node --test`) |
| `npm run smoke` | Chạy smoke test Electron (`--smoke-test`): Win32 bridge, mở Chrome `--app`, opacity `1%`, kéo/resize và kiểm tra module chụp màn hình |
| `npm run dist` | Đóng gói `.exe` portable bằng `electron-builder` |

---

## Kiến trúc thư mục

```text
quick-ai-overlay/
├── scripts/
│   └── copy-assets.js          # Copy HTML/CSS renderer và win32-helper.ps1 vào dist/
├── src/
│   ├── main/
│   │   ├── index.ts            # Khởi động app, IPC, single-instance lock, --smoke-test
│   │   ├── windowManager.ts    # Quản lý dotWindow + toolbar/chat trong suốt & đồng bộ vị trí
│   │   ├── browserController.ts# Mở Chrome/Edge --app với profile riêng & quản lý HWND
│   │   ├── win32Bridge.ts      # Cầu nối JSON-line giữa Node và win32-helper.ps1
│   │   ├── win32-helper.ps1    # Helper Win32/DWM/GDI+ (SetWindowPos, LWA_ALPHA, CopyFromScreen)
│   │   ├── aiClient.ts         # Client SSE streaming (Gemini, OpenAI, DeepSeek, OpenRouter, Custom)
│   │   ├── config.ts           # Đọc/ghi config.json kèm tự động migrate schema
│   │   ├── shortcuts.ts        # Phím tắt toàn cục (có fallback cho phím chụp màn hình)
│   │   └── tray.ts             # Vẽ icon PNG bằng code & menu System Tray động
│   ├── preload/
│   │   ├── dotPreload.ts       # Preload sandbox cho dấu chấm
│   │   └── panelPreload.ts     # Preload sandbox cho thanh điều khiển & chat
│   ├── renderer/
│   │   ├── dot/                # Giao diện chấm góc 8 px
│   │   └── panel/              # Thanh điều khiển trong suốt, chat API & Settings
│   └── shared/
│       ├── types.ts            # Types, giá trị mặc định và hằng số IPC
│       ├── providers.ts        # Danh sách AI provider, model mặc định, chuẩn hóa URL
│       └── geometry.ts         # Thuật toán opacity, neo góc, giới hạn màn hình
└── tests/
    ├── aiClient.test.ts        # Unit tests tạo request API & parse SSE
    └── geometry.test.ts        # Unit tests opacity, tọa độ, clamp & URL
```

---

## Quyền riêng tư & bảo mật

- **Không thu thập dữ liệu:** Không có telemetry, analytics hay server trung gian — mọi request API gửi thẳng từ máy bạn tới nhà cung cấp bạn chọn.
- **Lưu trữ hoàn toàn cục bộ:** API key, cấu hình và phiên đăng nhập trình duyệt nằm riêng trên máy bạn (`%APPDATA%\quick-ai-overlay\`).
- **Tách biệt profile trình duyệt:** Các tab web dùng `--user-data-dir` riêng, không bật cờ `--remote-debugging-port` hay `--enable-automation`.
- **Renderer chạy sandbox:** Preload dùng `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; Markdown chat render bằng DOM API an toàn (không chèn `innerHTML` thô).

---

## Giới hạn đã biết

- **Chỉ hỗ trợ Windows:** Tính năng chỉnh opacity HWND, ẩn Taskbar và chụp màn hình GDI+ dựa trên Win32/DWM.
- **Độ trong suốt của tab web:** Cửa sổ Chrome/Edge thật chỉ áp `LWA_ALPHA` đều cho cả nền lẫn chữ. Nếu muốn **trong suốt 100% không nền chỉ còn chữ**, hãy dùng tab **`Chat`**.
- **File `.exe` chưa ký số:** Cấu hình build đặt `signAndEditExecutable: false`, nên Windows SmartScreen có thể cảnh báo khi chạy file tự build lần đầu.

---

## Lộ trình phát triển (Roadmap)

- [ ] Chọn vùng chụp màn hình tùy ý (thay vì chụp toàn bộ màn hình)
- [ ] Giao diện tùy chỉnh phím tắt ngay trong Settings
- [ ] Chế độ click xuyên qua (click-through) khi đang đọc đáp án
- [ ] Chuyển đổi ngôn ngữ giao diện Anh / Việt
- [ ] Tự kiểm tra bản cập nhật mới từ GitHub Releases

---

## Đóng góp

Rất hoan nghênh mọi góp ý, báo lỗi và pull request!

1. Fork repo và tạo nhánh mới (`git checkout -b feat/ten-tinh-nang`).
2. Giữ thay đổi gọn gàng và bổ sung unit test trong `tests/` nếu sửa logic.
3. Chạy `npm test` và `npm run smoke` trước khi gửi PR.

## Giấy phép

Phát hành theo [giấy phép MIT](LICENSE).
