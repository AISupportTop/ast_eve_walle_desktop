# docs/ — bộ não của dự án

| Tệp | Nội dung | Ai cập nhật |
|---|---|---|
| `SURVEY.md` | Hiện trạng: cấu trúc, kiến trúc runtime, số liệu GLB, phát hiện P0–P3, môi trường | Não, sau mỗi mốc lớn |
| `PLAN.md` | Vai trò, giao thức giao việc, bảng task + cổng nghiệm thu, rủi ro, backlog | Não, khi đổi kế hoạch |
| `WORKLOG.md` | Nhật ký giao việc: ai làm gì, lúc nào, bằng chứng verify, quyết định | Não, sau mỗi task |
| `../worker/tasks/*.md` | Brief gửi worker (nguồn sự thật về phạm vi từng task) | Não |
| `../worker/out/*.md` | Report worker nộp (đầu vào, **không** phải phán quyết) | Worker |
| `../worker/logs/*.log` | Transcript đầy đủ của Codex | Worker |

Đọc theo thứ tự khi tiếp quản: `PLAN.md` → `WORKLOG.md` → `SURVEY.md` →
`npm run check` → `worker\status.ps1`.

Quy ước trạng thái task:

- ✅ **done** — report `done` **và** cổng `npm run check` xanh **và** não đã soát file thay đổi.
- 🟡 **đang chạy** — có tiến trình `codex`/`blender` còn sống, có log tăng.
- 🔶 **blocked→não** — worker bị chính sách chặn; não làm nốt và ghi bằng chứng.
- ❌ **failed** — lỗi hạ tầng hoặc cổng đỏ; phải chạy lại hoặc đổi cách.
