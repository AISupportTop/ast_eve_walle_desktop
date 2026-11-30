# WALL·E & EVE — 3D Desktop Pet & Assistant (Windows 10 / 11 64-bit)

Trợ lý thú cưng 3D **WALL·E & EVE** chạy trực tiếp trên màn hình Desktop Windows (nền trong suốt, luôn nổi, click xuyên qua vùng trống, hỗ trợ đa màn hình, giọng đọc tiếng Việt tự nhiên, ra lệnh bằng giọng nói `Ctrl + Shift + Space`).

## Phân vai 2 nhân vật
- **EVE (Giải trí & Internet):** mở YouTube/nhạc, tìm Google, điều khiển nhạc & âm lượng hệ thống (`qua bài`, `tạm dừng nhạc`, `tăng/giảm âm lượng`), đọc thời tiết thực tế khi bật máy, mở Facebook/TikTok/Spotify/Gmail/web.
- **WALL·E (Quản gia máy Local):** chủ động giám sát & cảnh báo tình trạng laptop (RAM > 85% kèm tên app nặng nhất, CPU cao, pin yếu/đầy, ổ C/D sắp đầy, uptime), hẹn giờ Pomodoro/nhắc việc, lưu/đọc ghi chú trên Desktop, mở thư mục & ứng dụng Windows.
- **Tư thế & sinh hoạt:** đứng gọn ở góc trên bên phải màn hình chính (EVE trên, WALL·E dưới); mỗi 15 phút (hoặc bật thủ công từ Tray) tự đi chơi vòng vòng qua cả 2 màn hình và đối thoại vui với nhau.

---

## Cài đặt trên máy Windows 10 / 11 (64-bit)

### Cách 1 — Tải bộ cài `.exe` (khuyên dùng cho người dùng cuối)
1. Tải file cài đặt `WALL-E & EVE Desktop Pet Setup x.x.x.exe` (hoặc bản Portable `.exe`) trong mục **Releases** của GitHub.
2. Chạy file `.exe` → xong! App tự khởi động cùng Windows và EVE sẽ chủ động chào Sếp.

### Cách 2 — Cài từ mã nguồn GitHub (chỉ 1 lệnh)
Yêu cầu: **Windows 10/11 64-bit**, **Node.js 20+**, (tuỳ chọn **Python 3.10+** nếu muốn ra lệnh bằng micro).

```powershell
git clone <LINK_GITHUB_CUA_BAN>
cd EVE_WALLE
powershell -ExecutionPolicy Bypass -File .\setup.ps1
```

Sau đó bấm đúp icon **`WALL-E & EVE Desktop Pet`** trên Desktop hoặc chạy:

```powershell
npm run pet
```

---

## Bật AI trò chuyện tự nhiên (2 phương án dự phòng)
Chuột phải icon **WALL·E & EVE** ở khay hệ thống (góc phải Taskbar) → **🤖 Chế độ AI trò chuyện**:

1. **Phương án 1 — LM Studio (Offline, khuyên dùng model nhẹ 1.5B–3B):**
   - Tải `Qwen2.5-1.5B-Instruct` (~1,1 GB) hoặc `Qwen2.5-3B-Instruct` (~2,0 GB) trong LM Studio.
   - Vào tab **Developer (`>_`)** → bật **Start Server** (`http://127.0.0.1:1234`).
   - App tự nhận model đang load và nhớ ngữ cảnh 5–6 câu gần nhất.
2. **Phương án 2 — Gemini API (0 MB RAM trên laptop):**
   - Chọn **🔑 Mở file cấu hình AI / Gemini Key (`config.json`)** trong menu Tray.
   - Điền `"geminiApiKey": "AIza..."` (lấy miễn phí tại Google AI Studio) và lưu file.
   - Ở chế độ **Tự động**, app ưu tiên LM Studio nếu đang mở, nếu không sẽ tự chuyển sang Gemini API!

---

## Đóng gói file cài đặt `.exe` cho Windows 10 / 11 (64-bit)
```powershell
npm run build:win        # Tạo cả bộ cài NSIS (.exe) và bản Portable (.exe) trong thư mục dist/
npm run build:portable   # Chỉ tạo 1 file .exe portable chạy ngay
```

## Các lệnh kiểm tra dự án
```powershell
npm run check            # 12/12 cổng kiểm tra toàn dự án
npm test                 # Unit test server & clip audit
npm run audit            # Kiểm tra clip WALL·E
npm run audit:eve        # Kiểm tra clip EVE
npm start                # Mở trình xem 3D đầy đủ (viewer.html) tại http://127.0.0.1:8765
```
