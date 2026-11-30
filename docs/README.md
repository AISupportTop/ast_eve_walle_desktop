# docs/ — bộ não của dự án

| Tệp | Nội dung | Ai cập nhật |
|---|---|---|
| `SURVEY-2026-11-30.md` | Khảo sát hiện tại: mã nguồn, model, kiểm tra thực tế, lỗi EVE và thứ tự đề xuất | Cập nhật theo lần khảo sát |
| `SURVEY.md` | Khảo sát lịch sử ngày 2026-11-28; nhiều phát hiện đã đóng | Giữ để tra cứu lịch sử |
| `PLAN.md` | Vai trò, giao thức giao việc, bảng task + cổng nghiệm thu, rủi ro, backlog | Não, khi đổi kế hoạch |
| `WORKLOG.md` | Nhật ký giao việc: ai làm gì, lúc nào, bằng chứng verify, quyết định | Não, sau mỗi task |
| `../worker/tasks/*.md` | Brief gửi worker (nguồn sự thật về phạm vi từng task) | Não |
| `../worker/out/*.md` | Report worker nộp (đầu vào, **không** phải phán quyết) | Worker |
| `../worker/logs/*.log` | Transcript đầy đủ của Codex | Worker |

Khảo sát mới nhất: [SURVEY-2026-11-30.md](SURVEY-2026-11-30.md).

Đọc theo thứ tự khi tiếp quản: `SURVEY-2026-11-30.md` → `HANDOFF.md` → `PLAN.md` → `WORKLOG.md` →
`npm run check` → `worker\status.ps1`.

Quy ước trạng thái task:

- ✅ **done** — report `done` **và** cổng `npm run check` xanh **và** não đã soát file thay đổi.
- 🟡 **đang chạy** — có tiến trình `codex`/`blender` còn sống, có log tăng.
- 🔶 **blocked→não** — worker bị chính sách chặn; não làm nốt và ghi bằng chứng.
- ❌ **failed** — lỗi hạ tầng hoặc cổng đỏ; phải chạy lại hoặc đổi cách.
