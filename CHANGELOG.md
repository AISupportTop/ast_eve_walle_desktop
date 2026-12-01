# Lịch sử phiên bản (Changelog)

Mọi thay đổi quan trọng của **WALL·E & EVE Desktop Pet** được ghi lại tại đây để thuận tiện theo dõi và nâng cấp các phiên bản tiếp theo.

## [v0.4.0] — 2026-12-01

### Đối thoại phản biện Socratic, giọng WALL·E Baritone EQ, Nguồn web & Nhật ký hội thoại
- **Phương pháp phản biện Socratic tự nhiên (1 hỏi → 1 trả lời liền):**
  - Thêm bộ chuyển chế độ **🏛️ Socratic** *(mặc định, 5 lượt đối đáp trực tiếp ngắn gọn: EVE mở đầu → WALL·E hỏi phản biện #1 → EVE đáp liền → WALL·E đào sâu #2 → EVE tinh chỉnh → Chốt 3 bước kiểm chứng)* và **⚡ Nhanh** *(2 vòng gạch đầu dòng)*.
  - Hỗ trợ gọi trực tiếp bằng lệnh `socratic <chủ đề>` / `phản biện <chủ đề>` hoặc nút **🎤 Voice** tích hợp ngay trong Phòng họp.
- **Hai nhân vật quay mặt vào nhau & bong bóng chat đồng bộ giọng nói:**
  - Khi thảo luận, EVE & WALL·E tự di chuyển sang vị trí song song (`state === 'council'`), quay mặt vào nhau, nhún/nghiêng người sinh động theo người đang nói/nghe, bật bong bóng chat khớp 100% với hàng đợi TTS và tự quay về góc trên phải khi kết thúc.
- **Nâng cấp giọng đọc & xử lý văn bản tự nhiên:**
  - Tăng tốc độ giọng **WALL·E** lên `1.09×` (`preservesPitch = true`) kết hợp bộ lọc **WebAudio Baritone EQ** trầm ấm, nam tính, không méo robot; thêm retry + fallback endpoint (`tw-ob` → `gtx`) cho Google TTS.
  - Sửa triệt để lỗi đọc thiếu chữ (`splitSpeechChunks` đọc trọn vẹn **100%** nội dung mọi vòng & kết luận), lọc sạch ký hiệu Markdown (`**`, `###`, `*`, `` ` ``) trên giao diện và không đọc emoji / gạch đầu dòng / URL khi phát âm thanh.
- **Dẫn chứng link web & Nhật ký hội thoại tự động:**
  - Trích xuất link nguồn thật từ DuckDuckGo & Wikipedia tiếng Việt thành thẻ **🔗 Nguồn web dẫn chứng** bấm mở trực tiếp trên trình duyệt (kèm vào biên bản `.md`).
  - Tự động lưu mọi phiên họp vào `council-history.json`, bổ sung nút **🗂 Nhật ký** xem lại theo **📅 Theo ngày** hoặc **🔢 Theo số lần** (`#1`, `#2`…).
- **Video demo mới:** bổ sung [`video/WallE-EVE-ThaoLuan.mp4`](video/WallE-EVE-ThaoLuan.mp4) minh họa trực quan tính năng Phòng họp Socratic.

## [v0.3.0] — 2026-12-01

### Phòng họp thảo luận Dual-Brain Council
- **Hai nhân cách & tư duy suy luận riêng biệt (`pet:discuss`):**
  - **EVE (Chiến lược & Sáng tạo):** tra cứu web (RAG) và phân tích cơ hội, xu hướng, hướng đi tối ưu.
  - **WALL·E (Thực tế & Phản biện):** đọc lập luận của EVE, phản biện có xây dựng về rủi ro, chi phí, nguồn lực và tính khả thi.
  - **Chốt kết luận chung:** tổng hợp phương án cân bằng + **3 bước hành động cụ thể** Sếp có thể làm ngay.
- **Bảng Thảo Luận kính mờ nổi (`#councilPanel` trong Electron):** kéo di chuyển được, cuộn đọc từng thẻ thoại theo thời gian thực (stream từng bước không chờ đợi), đồng bộ cử động 3D + giọng nói của từng nhân vật, click xuyên vùng trống bên ngoài.
- **Lưu biên bản & thao tác nhanh:** lưu tự động thành file `.md` sạch đẹp vào `Desktop\WALL-E-Meetings\`, nút **📋 Copy**, nút **🔑 Key** mở nhanh `config.json`, kích hoạt qua nút **🧠** / Tray / câu lệnh `thảo luận <chủ đề>`.
- **Ưu tiên AI thông minh:** chế độ Tự động ưu tiên **Google Gemini API** khi đã nhập key (0 MB RAM, phản biện sắc bén), tự fallback sang LM Studio nếu không có key.

## [v0.2.1] — 2026-12-01

### Nâng cấp trí tuệ, giọng nói & nhận diện
- **Tự phát nhạc YouTube ngay lập tức (`play-youtube`):** khi ra lệnh mở nhạc (`mở nhạc vui vui`, `nghe nhạc lofi`…), EVE tự trích `videoId` đầu tiên và mở thẳng `youtube.com/watch?v=...` để nhạc phát ngay thay vì dừng ở trang kết quả tìm kiếm.
- **Tìm kiếm Web thực tế (RAG — DuckDuckGo + Wikipedia tiếng Việt):** tự động tra cứu thông tin mới nhất trên web và đưa cho LLM tổng hợp trả lời trực tiếp vào trọng tâm, kèm trạng thái `🔍 Đang tra cứu & suy nghĩ…`.
- **LLM-First & chống rò rỉ JSON:** tăng `max_tokens: 320`, `timeout: 20s`, bật `repeat_penalty: 1.15`, thêm luật cấm lặp lại câu hỏi, tự lọc sạch mọi JSON rò rỉ từ model nhỏ (3B) và xử lý nhanh (fast-path) các lệnh trực tiếp.
- **Nâng cấp thu âm micro & TTS:** bật `noiseSuppression` / `echoCancellation` / `autoGainControl`, hạ tần 16kHz bằng lọc trung bình + chuẩn hóa âm lượng, tự đo nền ồn phòng, hỗ trợ nhận diện âm thanh trực tiếp bằng **Gemini đa phương thức**, và tách câu dài khi đọc TTS để không bị cắt ngang.
- **Bộ icon ứng dụng EVE + WALL·E + AI:** tạo `assets/icon.png` (256×256) và `assets/icon.ico` (16–256px) bằng `.tools/make-icon.py`, đồng bộ cho shortcut Desktop, System Tray, cửa sổ Electron, bộ cài Win 10/11 64-bit và `README.md`.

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
