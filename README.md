<div align="center">

<img src="assets/icon.png" alt="WALL-E & EVE AI Icon" width="110" />

# 🤖 WALL·E & EVE — 3D Desktop Pet & AI Assistant

**Trợ lý thú cưng 3D tương tác trực tiếp trên màn hình Desktop Windows 10 / 11 (64-bit)**  
*Nền trong suốt • Click xuyên qua vùng trống • Đa màn hình • Giọng đọc & Ra lệnh tiếng Việt • AI kép (LM Studio + Gemini)*

[![Version](https://img.shields.io/badge/version-v0.4.0-00c8ff?style=for-the-badge)](CHANGELOG.md)
[![Platform](https://img.shields.io/badge/Windows-10%20%2F%2011%20(64--bit)-0078D6?style=for-the-badge&logo=windows&logoColor=white)](#cài-đặt-nhanh-windows-10--11-64-bit)
[![Electron](https://img.shields.io/badge/Electron-45-47848F?style=for-the-badge&logo=electron&logoColor=white)](electron/main.mjs)
[![Three.js](https://img.shields.io/badge/Three.js-r170-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](pet.html)
[![AI](https://img.shields.io/badge/AI-LM%20Studio%20%2B%20Gemini-8E75B2?style=for-the-badge)](#cấu-hình-ai-trò-chuyện-tự-nhiên-2-phương-án)

**Design by [https://trolyaicanhan.com](https://trolyaicanhan.com) - [https://ai-support.top](https://ai-support.top)**

</div>

---

## 🎬 Video & Hình ảnh hoạt động

### 🧠 Demo mới (`v0.4.0`) — Phòng họp phản biện Socratic: EVE & WALL·E quay vào nhau đối đáp trực tiếp
> **Xem video thảo luận Socratic:** [▶ Mở video `video/WallE-EVE-ThaoLuan.mp4`](video/WallE-EVE-ThaoLuan.mp4)

https://github.com/AISupportTop/ast_eve_walle_desktop/raw/master/video/WallE-EVE-ThaoLuan.mp4

### 🤖 Demo tổng quan — EVE & WALL·E hoạt động trên Desktop
> **Xem video demo tổng quan:** [▶ Mở video `video/WallE-EVE.mp4`](video/WallE-EVE.mp4)

https://github.com/AISupportTop/ast_eve_walle_desktop/raw/master/video/WallE-EVE.mp4

| Tổng quan 3D | Hệ thống Skin (WALL·E) | Biểu cảm mắt (WALL·E) |
| :---: | :---: | :---: |
| ![WALL-E 3D Model](preview-model.png) | ![WALL-E Skins](preview-skins.png) | ![WALL-E Expressions](preview-expressions.png) |

---

## ✨ Tính năng nổi bật

### 1. Trải nghiệm Desktop Pet 3D trong suốt & đa màn hình
- **Overlay trong suốt toàn màn hình:** hiển thị 3D thời gian thực (Three.js r170) ngay trên nền Desktop và mọi cửa sổ làm việc; **click xuyên qua vùng trống** để bạn làm việc bình thường.
- **Vị trí gọn gàng:** mặc định **EVE ở trên, WALL·E ở dưới** tại góc trên bên phải màn hình chính, cử động nhẹ tại chỗ không che tầm nhìn.
- **Đi chơi vòng vòng 15 phút/lần & tránh va chạm:** mỗi 15 phút (hoặc bật/tắt thủ công từ khay hệ thống), hai nhân vật tự đi/bay qua lại giữa **cả 2 màn hình**, né nhau tự nhiên và đối thoại với nhau bằng **12 kịch bản sinh động**.
- **Tự khởi động cùng Windows:** vừa mở laptop là **EVE chủ động vẫy tay chào Sếp** kèm nhiệt độ/thời tiết thực tế ngoài trời, còn WALL·E báo cáo sẵn sàng trực chiến.

### 2. Phân vai thông minh giữa EVE & WALL·E

| Nhân vật | Vai trò chính | Khả năng tiêu biểu |
| :--- | :--- | :--- |
| **🤍 EVE** *(Giọng nữ nhanh, trong trẻo)* | **Giải trí & Internet** | **Tự phát ngay video nhạc YouTube đầu tiên** (`mở nhạc vui vui`, `nghe nhạc lofi`), **tìm kiếm web thực tế (RAG: DuckDuckGo + Wikipedia tiếng Việt) và tóm tắt trả lời**, đọc thời tiết thực tế, mở Facebook / TikTok / Spotify / Netflix / Gmail / ChatGPT / URL bất kỳ, **điều khiển nhạc & âm lượng Windows** (`qua bài`, `tạm dừng nhạc`, `tăng/giảm âm lượng`). |
| **💛 WALL·E** *(Giọng nam trầm ấm)* | **Quản gia Local & Hiệu suất máy** | **Chủ động giám sát & cảnh báo laptop** (RAM ≥ 85% kèm top app ngốn RAM nhất, CPU cao kéo dài, pin yếu ≤ 20% / đầy 100%, ổ C/D < 15 GB, uptime ≥ 36 giờ), hẹn giờ **Pomodoro / nhắc việc**, lưu & đọc ghi chú Desktop, mở thư mục & ứng dụng Windows (`Notepad`, `Máy tính`, `Blender`, `Task Manager`, `Snipping Tool`…). |

### 3. Giọng nói & Ra lệnh bằng Voice (`vi-VN`)
- **Ra lệnh bằng micro mọi lúc:** bấm phím tắt toàn cục **`Ctrl + Shift + Space`** hoặc bấm nút **🎤** trên thanh chat — bật lọc ồn phần cứng (`noiseSuppression` / `autoGainControl`), hạ tần 16kHz lọc trung bình, tự đo nền ồn phòng và dừng tự động sau khi nói xong. Hỗ trợ nhận diện âm thanh trực tiếp bằng **Gemini đa phương thức** (khi có API key) hoặc **Python `SpeechRecognition`** (offline/LM Studio).
- **Gọi đúng tên nhân vật:** bấm chuột vào nhân vật hoặc nói `"EVE ơi"` / `"WALL·E ơi"` để nhân vật đó chào Sếp và hỗ trợ đúng chuyên môn.
- **Giọng đọc tiếng Việt tự nhiên** tách câu dài thông minh (không cắt giữa câu), hàng đợi phát tuần tự và bộ nhớ đệm mượt mà.

### 4. Phòng họp phản biện Socratic (`v0.4.0`) & Dual-Brain Council
- **Đối thoại Socratic tự nhiên 1 hỏi → 1 đáp liền:** chuyển nhanh giữa **🏛️ Socratic** *(5 lượt đối đáp trực tiếp: EVE nêu luận điểm → WALL·E hỏi phản biện #1 → EVE đáp liền → WALL·E đào sâu #2 → EVE tinh chỉnh → Chốt 3 bước)* và **⚡ Nhanh** *(2 vòng gạch đầu dòng súc tích)*.
- **Quay mặt vào nhau & bong bóng thoại đồng bộ giọng nói:** khi thảo luận, EVE & WALL·E tự lướt lại gần đứng song song, quay mặt vào nhau, nghiêng người theo nhịp nói/nghe và bật bong bóng chat khớp 100% với từng lượt đọc (xong tự quay về góc trên phải).
- **Nhập chủ đề bằng Voice (`🎤`) ngay trong Phòng họp:** bấm nút **🎤** ngay trên khung thảo luận để nói chủ đề tiếng Việt; đọc trọn vẹn 100% nội dung (lọc sạch ký hiệu Markdown, emoji, gạch đầu dòng, URL khi đọc TTS; giọng **WALL·E** nhanh hơn `1.09×` với **Baritone EQ** trầm ấm, nam tính).
- **Dẫn chứng link web bấm mở trực tiếp:** tự trích link nguồn thật từ DuckDuckGo & Wikipedia tiếng Việt thành thẻ **🔗 Nguồn web dẫn chứng** click mở ngay trên trình duyệt.
- **Nhật ký hội thoại tự động (`🗂 Nhật ký`):** tự lưu mọi phiên họp kèm số thứ tự (`#1`, `#2`…) và ngày/giờ, hỗ trợ xem lại **📅 Theo ngày** hoặc **🔢 Theo số lần**, xuất **💾 Lưu biên bản Markdown** (`Desktop\WALL-E-Meetings\`), **📋 Copy**, và **🔑 Key** mở nhanh `config.json`.
- **AI kép ưu tiên Gemini → LM Studio:** khi có **Google Gemini API Key**, app ưu tiên Gemini (**0 MB RAM**, phản biện sắc bén, nhận diện âm thanh trực tiếp), tự fallback sang LM Studio nếu không có key.

---

## 🎙️ Các lệnh Voice & Chat thông dụng

| Nói / Gõ | Nhân vật xử lý | Hành động thực tế |
| :--- | :---: | :--- |
| `socratic <chủ đề>` / `thảo luận <chủ đề>` / bấm **🧠** hoặc **🎤** | Cả hai (Council) | EVE & WALL·E quay vào nhau đối đáp Socratic, kèm nguồn web, tự lưu **🗂 Nhật ký** & xuất `.md` |
| `EVE ơi` / `WALL·E ơi` | EVE / WALL·E | Chào Sếp, mở thanh chat & chờ lệnh |
| `mở nhạc vui vui` / `nghe nhạc lofi chill` | EVE | Tự tìm & **phát ngay** video nhạc YouTube đầu tiên |
| `tạm dừng nhạc` / `qua bài` / `tăng âm lượng` | EVE | Điều khiển media & âm lượng Windows |
| `tìm <từ khóa>` / `thời tiết Hà Nội` | EVE | Tra Google hoặc đọc nhiệt độ thực tế |
| `kiểm tra máy` / `tình trạng máy` | WALL·E | Đọc RAM, CPU, pin, ổ C/D, top app nặng & đề xuất |
| `hẹn 25 phút` / `nhắc tôi sau 10 phút uống nước` | WALL·E | Đếm ngược & gọi to nhắc Sếp khi hết giờ |
| `ghi chú họp nhóm lúc 9h` / `đọc ghi chú` | WALL·E | Lưu / đọc từ `Desktop\WALL-E-Notes.txt` |
| `mở downloads` / `mở máy tính` / `mở blender` | WALL·E | Mở thư mục hoặc ứng dụng cục bộ |
| `đi chơi đi` / `về chỗ` | Cả hai | Bật đi chơi 2 màn hình hoặc quay về góc trên phải |

---

## 🚀 Cài đặt nhanh (Windows 10 / 11 64-bit)

### Cách 1 — Tải bộ cài `.exe` (không cần cài Node.js)
1. Tải file `WALL-E & EVE Desktop Pet Setup x.x.x.exe` (hoặc bản Portable `.exe`) trong mục **[Releases](https://github.com/AISupportTop/ast_eve_walle_desktop/releases)**.
2. Chạy file cài đặt → biểu tượng tự xuất hiện trên Desktop và tự khởi động cùng Windows.

### Cách 2 — Cài từ GitHub bằng 1 lệnh (Windows 10/11 64-bit)
Yêu cầu: **Node.js 20+ (64-bit)** và (tuỳ chọn) **Python 3.10+** để bật nhận diện giọng nói qua micro.

```powershell
git clone https://github.com/AISupportTop/ast_eve_walle_desktop.git
cd ast_eve_walle_desktop
powershell -ExecutionPolicy Bypass -File .\setup.ps1
```

Sau khi chạy xong, bấm đúp icon **`WALL-E & EVE Desktop Pet`** trên Desktop hoặc chạy:

```powershell
npm run pet
```

---

## 🧠 Cấu hình AI trò chuyện tự nhiên (2 phương án)

Chuột phải vào icon **WALL·E & EVE** ở khay hệ thống (góc phải thanh Taskbar) → **🤖 Chế độ AI trò chuyện**:

1. **LM Studio (Offline, khuyên dùng cho máy 16 GB RAM):**
   - Tải model nhẹ **`Qwen2.5-1.5B-Instruct`** (~1,1 GB) hoặc **`Qwen2.5-3B-Instruct`** (~2,0 GB).
   - Mở tab **Developer (`>_`)** → gạt **`Status: Running`** (cổng `1234`).
   - Mở thanh chat của pet → thấy đèn **`🟢 LM: ...`** là đã kết nối.
2. **Gemini API (0 MB RAM trên máy):**
   - Chọn **🔑 Mở file cấu hình AI / Gemini Key (`config.json`)** trong menu Tray.
   - Điền `"geminiApiKey": "AIza..."` rồi lưu lại (file nằm trong `%APPDATA%`, không nằm trong Git).

---

## 📦 Đóng gói bộ cài Windows 11 (64-bit) & Kiểm tra hệ thống

```powershell
# Đóng gói bộ cài NSIS (.exe) và Portable (.exe) cho Win 10/11 64-bit vào thư mục dist/
npm run build:win
npm run build:portable

# Kiểm tra toàn diện dự án
npm run check            # 12/12 cổng kiểm tra (GLB, anchor, clip, ESM, HTTP smoke)
npm test                 # Unit test server & clip audit
npm run audit            # Kiểm tra pose nghỉ của clip WALL·E
npm run audit:eve        # Kiểm tra pose nghỉ của clip EVE
npm start                # Mở trình xem 3D đầy đủ (viewer.html) tại http://127.0.0.1:8765
```

---

## 🗂️ Cấu trúc dự án

```text
ast_eve_walle_desktop/
├── electron/
│   ├── main.mjs          # Tiến trình Electron: overlay trong suốt, Tray, TTS, STT, giám sát máy, Dual AI
│   └── preload.cjs       # Cầu nối IPC an toàn (contextIsolation)
├── models/               # Model 3D GLB (wall-e-rigged.glb, eve.glb, ...)
├── vendor/               # Three.js r170 & addons chạy offline hoàn toàn
├── video/                # Video demo (WallE-EVE-ThaoLuan.mp4, WallE-EVE.mp4)
├── .tools/               # Script kiểm tra, audit clip, STT Python, tạo shortcut Windows
├── pet.html              # Cảnh 3D Desktop Pet (2 nhân vật, tránh va chạm, chat/voice UI)
├── viewer.html           # Trình xem 3D đầy đủ (đổi skin, biểu cảm, kiểm tra clip)
├── server.js             # HTTP server nội bộ có allowlist & chặn path traversal
├── setup.ps1             # Script cài đặt 1 lệnh cho Windows 10/11 64-bit
├── CHANGELOG.md          # Lịch sử phiên bản chi tiết
└── package.json          # Cấu hình scripts & đóng gói electron-builder x64
```

---

## 🏷️ Các phiên bản & Lộ trình nâng cấp

Chi tiết đầy đủ xem tại **[CHANGELOG.md](CHANGELOG.md)**.

| Phiên bản | Ngày | Nội dung chính |
| :--- | :--- | :--- |
| **`v0.4.0`** *(Hiện tại)* | 2026-12-01 | **Đối thoại phản biện Socratic 1 hỏi → 1 đáp liền**, EVE & WALL·E tự quay mặt vào nhau + bong bóng thoại đồng bộ giọng nói, nút **🎤 Voice** ngay trong Phòng họp, giọng WALL·E nhanh hơn (`1.09×`) với **Baritone EQ** trầm ấm, đọc 100% không cắt chữ, lọc sạch Markdown/emoji khi đọc, **🔗 Nguồn web dẫn chứng** click mở trực tiếp, **🗂 Nhật ký hội thoại** theo ngày/số lần & video demo mới. |
| **`v0.3.0`** | 2026-12-01 | **Phòng họp thảo luận Dual-Brain Council:** tách 2 nhân cách & tư duy suy luận riêng (EVE Chiến lược/Sáng tạo + Web RAG ↔ WALL·E Thực tế/Phản biện → Chốt kết luận & 3 bước làm ngay), **Bảng Thảo Luận kính mờ Electron** kéo thả được, lưu biên bản Markdown (`Desktop\WALL-E-Meetings\`), copy 1 chạm, ưu tiên Gemini API (0 MB RAM) → LM Studio. |
| **`v0.2.1`** | 2026-12-01 | **Tự phát ngay video nhạc YouTube** (`play-youtube`), **tìm kiếm web thực tế (RAG: DuckDuckGo + Wikipedia tiếng Việt)** tổng hợp câu trả lời, kiến trúc **LLM-First** chống lặp & lọc sạch rò rỉ JSON, nâng cấp lọc ồn micro 16kHz + Gemini audio STT, tách câu TTS không cắt giữa chừng, và bộ **icon EVE + WALL·E + AI** (`.png`/`.ico`) cho Desktop/Tray/Installer. |
| **`v0.2.0`** | 2026-12-01 | Desktop Pet Electron trong suốt 2 màn hình, neo góc trên phải (EVE trên, WALL·E dưới), chu kỳ đi chơi 15 phút + 12 kịch bản đối thoại, giọng đọc tiếng Việt + ra lệnh Voice `Ctrl+Shift+Space`, WALL·E giám sát & cảnh báo laptop chủ động, EVE điều khiển nhạc/thời tiết, Dual AI (LM Studio + Gemini có nhớ hội thoại), đóng gói Win 10/11 64-bit (`build:win`) & `setup.ps1`. |
| **`v0.1.0`** | 2026-11-30 | Trình xem 3D Three.js r170 (`viewer.html`), WALL·E rigged 4 clip + 4 skin + 4 biểu cảm, EVE procedural 4 clip, vá lỗi R01–R08, bộ test `check` 12/12 + unit tests + E2E. |
| **`v0.5.0`** *(Dự kiến)* | Kế tiếp | Wake-word rảnh tay (`Hey EVE` / `WALL·E ơi`), tự im lặng khi mở game/phim fullscreen, skin & biểu cảm riêng cho EVE, tương tác nhặt vật thể thật trên desktop. |

---

<div align="center">

**Design by [https://trolyaicanhan.com](https://trolyaicanhan.com) - [https://ai-support.top](https://ai-support.top)**

*Lưu ý bản quyền: Nhân vật WALL·E & EVE thuộc quyền sở hữu trí tuệ của Disney / Pixar. Dự án chỉ phục vụ mục đích học tập và sử dụng cá nhân.*

</div>
