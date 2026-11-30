# Lịch sử phiên bản (Changelog)

Mọi thay đổi quan trọng của **WALL·E & EVE Desktop Pet** được ghi lại tại đây để thuận tiện theo dõi và nâng cấp các phiên bản tiếp theo.

## [v0.2.0] — 2026-12-01

### Tính năng mới
- **Desktop Pet Electron trong suốt toàn màn hình (Windows 10/11 64-bit):** nền trong suốt, luôn nổi, click xuyên qua vùng trống, tự phục hồi sau `Win+D`, hỗ trợ đi qua cả 2 màn hình (`electron/main.mjs`, `pet.html`).
- **Tư thế chuẩn & lịch đi chơi:** cố định ở góc trên bên phải màn hình chính (EVE trên, WALL·E dưới); tự động đi chơi vòng vòng 15 phút/lần (hoặc bật/tắt chủ động trong Tray) với **12 kịch bản đối thoại** và bộ giải va chạm cứng chống đi xuyên nhau.
- **Giọng đọc tiếng Việt & Ra lệnh bằng Voice:** phát giọng tiếng Việt tự nhiên (EVE giọng nữ nhanh `1.18×`, WALL·E giọng trầm ấm `0.92×`), hỗ trợ phím tắt toàn cục `Ctrl + Shift + Space` + nút 🎤 thu âm micro nhận diện tiếng Việt (`.tools/stt.py`).
- **Phân vai trợ lý thực tế:**
  - **EVE (Giải trí & Internet):** mở YouTube/nhạc, Google Search, đọc thời tiết thực tế khi bật máy & khi hỏi, điều khiển nhạc/âm lượng hệ thống Windows, mở web phổ biến.
  - **WALL·E (Local & Hiệu suất laptop):** giám sát nền 90s/lần, chủ động cảnh báo bong bóng đỏ kèm đề xuất khi RAM ≥ 85% (chỉ tên top app nặng nhất), CPU ≥ 85%, pin ≤ 20% / đầy 100%, ổ C/D < 15 GB, uptime ≥ 36h; hẹn giờ Pomodoro/nhắc việc; lưu & đọc ghi chú `Desktop\WALL-E-Notes.txt`; mở thư mục & app Windows.
- **AI trò chuyện tự nhiên 2 phương án dự phòng + nhớ ngữ cảnh:** hỗ trợ song song **LM Studio** (tự nhận model nhẹ 1.5B–3B đang mở) và **Gemini API** (0 MB RAM), kèm đèn trạng thái kết nối trực tiếp trên thanh chat.
- **Đóng gói & cài đặt từ GitHub:** cấu hình `electron-builder` tạo bộ cài NSIS `.exe` & Portable `.exe` cho Windows 10/11 64-bit (`npm run build:win`), thêm `setup.ps1` cài 1 lệnh và shortcut tự khởi động cùng Windows.

## [v0.1.0] — 2026-11-30

### Nền tảng & Vá lỗi
- Trình xem 3D Three.js r170 offline (`viewer.html`) hỗ trợ WALL·E (`wall-e-rigged.glb` 4 clip + 4 skin + 4 biểu cảm) và EVE (`eve.glb` 4 clip dựng từ Blender script).
- Vá toàn bộ 8 lỗi khảo sát **R01–R08**: handler nút clip EVE, chế độ biểu diễn EVE, chống race `loadModel`, allowlist & chặn path traversal trong `server.js`, kiểm tra scale/`EveBlink` trong `clip-audit.mjs`, truyền `PORT` trong `desktop.ps1`, ESM `fetch-models.js`, E2E bấm nút thật.
- Bộ kiểm tra tự động đạt 12/12 (`npm run check`), unit tests (`npm test`), clip audit (`npm run audit`, `npm run audit:eve`) và E2E (`npm run e2e`).
