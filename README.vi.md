# Quick AI Overlay

[English](README.md) · **Tiếng Việt**

**Hỏi AI về bất cứ thứ gì trên màn hình bằng một phím tắt.** Lúc không dùng, app chỉ là một chấm nhỏ ở góc màn hình Windows. Câu trả lời hiện ngay trên chỗ bạn đang làm, chỉ có chữ, không có khung cửa sổ.

<p align="center">
  <img src="assets/demo.gif" alt="Một câu trắc nghiệm ôn tập hỏi console.log(typeof null) in ra gì. Bấm Ctrl + Alt + Q, chấm ở góc màn hình mở ra khung chat trong suốt với đáp án: B, object." width="820" />
  <br />
  <sub>Gặp câu ôn tập chưa biết: bấm <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>Q</kbd>, rê chuột vào chấm, đọc đáp án.</sub>
</p>

### [Tải cho Windows](https://github.com/liliustwocout/quick-ai-overlay/releases/latest)

Một file `.exe` chạy ngay, khoảng 80 MB, không cần cài đặt. Dùng được trên Windows 10 và 11.

[![Release](https://img.shields.io/github/v/release/liliustwocout/quick-ai-overlay)](https://github.com/liliustwocout/quick-ai-overlay/releases/latest)
[![CI](https://github.com/liliustwocout/quick-ai-overlay/actions/workflows/ci.yml/badge.svg)](https://github.com/liliustwocout/quick-ai-overlay/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

## App làm được gì

- **Hỏi về màn hình của bạn.** `Alt + Shift + S` để kéo chọn đúng phần cần hỏi. `Ctrl + Alt + Q` để gửi cả màn hình. Không cần gõ gì: nếu trong ảnh có câu hỏi, lỗi hay bài toán, bạn nhận được câu trả lời ngắn.
- **Không vướng mắt.** Bình thường app là một chấm 8 px, không có cửa sổ, không có nút trên thanh tác vụ. Rê chuột vào để mở, đưa chuột ra để đóng, hoặc ghim lại nếu muốn giữ.
- **Trong suốt.** Khung chat chỉ có chữ, không có nền. Chỉnh độ mờ từ 1% đến 100% và đổi chữ đen hoặc trắng để dễ đọc trên mọi nền.
- **Dùng model bạn chọn.** Gemini (có gói miễn phí), OpenAI, DeepSeek, OpenRouter, hoặc model chạy trên máy bạn qua Ollama hay LM Studio.
- **Không có API key vẫn dùng được.** Các tab ChatGPT, Gemini, Claude và Perplexity mở trang thật bằng Chrome hoặc Edge của bạn, gắn ngay dưới thanh công cụ, nên bạn đăng nhập như bình thường.

|  | Mở tab trình duyệt | Dùng Quick AI Overlay |
| :--- | :--- | :--- |
| Hỏi về thứ đang thấy trên màn hình | Chụp màn hình, đổi cửa sổ, dán ảnh, gõ câu hỏi | Một phím tắt |
| Đọc câu trả lời | Tab che mất chỗ đang làm | Chữ nổi trên chỗ đang làm |
| Quay lại làm tiếp | Đổi lại cửa sổ rồi tìm chỗ cũ | Đưa chuột ra chỗ khác |

## Bắt đầu

1. Tải file `.exe` ở [bản mới nhất](https://github.com/liliustwocout/quick-ai-overlay/releases/latest) rồi mở lên.
2. Windows có thể cảnh báo vì file chưa ký số. Chọn **More info → Run anyway**. Nếu không yên tâm, bạn có thể [tự đóng gói](CONTRIBUTING.md#build-the-exe).
3. Để hỏi về màn hình, mở tab **Chat**, bấm ⚙ rồi dán API key. [Google AI Studio](https://aistudio.google.com/apikey) cấp key Gemini miễn phí.

Nếu bạn chỉ cần ChatGPT hay Gemini nằm sẵn ở góc màn hình thì bỏ qua bước 3 và đăng nhập ngay trong tab đó.

## Phím tắt

| Phím tắt | Chức năng |
| :--- | :--- |
| `Alt + Space` | Mở khung, hoặc thu về dấu chấm |
| `Alt + Shift + S` | Kéo chọn một vùng rồi hỏi về vùng đó |
| `Ctrl + Alt + Q` | Hỏi về cả màn hình |
| `Ctrl + Alt + ↑` / `↓` | Rõ hơn hoặc mờ hơn |
| `Ctrl + Alt + T` | Chữ đen hoặc chữ trắng |
| `Ctrl + Alt + P` | Ghim khung luôn mở |
| `Ctrl + Alt + H` | Ẩn cả dấu chấm, hoặc hiện lại |

- Nếu app khác đang giữ một phím ở trên, Quick AI Overlay tự chọn phím còn trống và báo cho bạn. Menu ở khay hệ thống luôn ghi đúng phím đang dùng được trên máy bạn.
- Trên bàn phím dùng `AltGr` để gõ ký tự, ví dụ `@` ở bàn phím tiếng Đức, app không chiếm tổ hợp đó.
- Khi khung đang thu lại, `Ctrl + Alt + Q` chạy ngầm và đáp án chờ sẵn sau dấu chấm. Còn khi kéo chọn vùng thì khung tự mở.

Bấm chuột phải vào dấu chấm hoặc biểu tượng ở khay hệ thống để chỉnh những thứ khác: tab nào hiện, nằm ở góc nào, dùng Chrome hay Edge, mở cùng Windows.

## Model cho tab Chat

| Backend | Model mặc định | Đọc được ảnh chụp |
| :--- | :--- | :--- |
| Gemini (mặc định) | `gemini-3.5-flash-lite` | Có |
| OpenAI | `gpt-4o-mini` | Có |
| OpenRouter | `google/gemini-3.5-flash-lite` | Tùy model |
| URL riêng, ví dụ Ollama hoặc LM Studio | `llama3.2` | Tùy model |
| DeepSeek | `deepseek-chat` | Không, chỉ đọc chữ |

Bạn đổi được model và system prompt trong ⚙. Muốn hỏi về ảnh chụp bằng Ollama thì chọn model đọc được ảnh, ví dụ `llama3.2-vision`.

## Câu hỏi thường gặp

**Vì sao các tab web dùng Chrome hoặc Edge thật?**
Google chặn đăng nhập tài khoản trong trình duyệt nhúng ("This browser or app may not be secure"). Vì vậy app mở chính Chrome hoặc Edge có sẵn trên máy bạn, với một profile riêng, rồi gắn cửa sổ đó dưới thanh công cụ. Đăng nhập Google, 2FA và passkey đều chạy, còn profile trình duyệt chính của bạn không bị đụng tới.

**Những gì được gửi ra khỏi máy tôi?**
Chỉ những gì bạn gửi. Tin nhắn và ảnh chụp đi thẳng tới nhà cung cấp bạn chọn. Không cần tài khoản, không thu thập dữ liệu, không có máy chủ trung gian. Ảnh chụp chỉ nằm trong bộ nhớ, không ghi ra ổ đĩa. API key được lưu dạng chữ thường trong `%APPDATA%\quick-ai-overlay\config.json`, nên hãy giữ file đó như giữ mật khẩu.

**Dùng khi thi hay phỏng vấn được không?**
Chỉ khi nơi đó cho phép dùng AI. App được làm để học và làm việc, và không ẩn mình trước phần mềm chia sẻ màn hình hay giám sát thi.

## Giới hạn hiện tại

- Chỉ chạy trên Windows, vì việc gắn cửa sổ, làm mờ và chụp màn hình dựa vào Win32.
- Tab web mờ đi cả chữ lẫn nền. Chỉ tab Chat mới là chữ không nền.
- Mỗi lần chỉ kéo chọn được trên một màn hình, là màn hình đang có con trỏ chuột.

## Sắp tới

- [ ] Bấm xuyên qua khung khi đang đọc
- [ ] Đổi phím tắt trong phần cài đặt
- [ ] Giao diện tiếng Việt
- [ ] Kiểm tra bản mới

## Đóng góp

Báo lỗi và góp ý ở [Issues](https://github.com/liliustwocout/quick-ai-overlay/issues), viết tiếng Việt cũng được. [CONTRIBUTING.md](CONTRIBUTING.md) (tiếng Anh) hướng dẫn chạy từ mã nguồn và cách mã được tổ chức.

Nếu app có ích với bạn, một ngôi sao sẽ giúp người khác dễ tìm thấy nó hơn.

## Giấy phép

[MIT](LICENSE)
