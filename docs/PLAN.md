# Kế hoạch & phân công — JARVIS / WALL·E 3D

> Cập nhật: 2026-11-28 · Não: **Cline** · Worker: **Codex CLI** (`gpt-6.1-sol`)
> Tài liệu liên quan: `docs/SURVEY.md` (hiện trạng), `docs/WORKLOG.md` (nhật ký giao việc).

## 1. Vai trò

| Vai | Ai | Quyền & trách nhiệm |
|---|---|---|
| **Não chính** | Cline | Khảo sát, chốt phạm vi, viết brief, review kết quả, chạy cổng kiểm tra, quyết định nhận/rollback, cập nhật tài liệu. Giữ độc quyền thao tác phá huỷ (xoá đệ quy) và thay đổi schema. |
| **Worker** | Codex CLI (terminal) | Thực thi **một** brief hẹp: sửa file trong danh sách, chạy lệnh verify, nộp report. Không tự mở rộng phạm vi. |
| **Bàn giao** | Claude (đã hết token) | Không cần phiên sống: toàn bộ ngữ cảnh nằm trong `docs/` + `worker/tasks/`, tái lập bằng 3 lệnh ở §7. |

Nguyên tắc: **não nghĩ – worker làm – não kiểm**. Worker không phải nguồn chân lý về "đã xong";
chỉ có `npm run check` + review của não mới đóng task.

## 2. Giao thức giao việc

```
worker/tasks/Wxx-*.md      brief: mục tiêu, ràng buộc, lệnh verify, mẫu report
        │
        ▼  worker/start-task.ps1 -Task Wxx-*      (chạy nền, ghi .pid)
codex exec -C D:\EVE_WALLE --skip-git-repo-check -s workspace-write -m gpt-6.1-sol -o <report>
        │
        ├── worker/logs/Wxx-<stamp>.log            transcript đầy đủ (mọi lệnh + output)
        └── worker/out/Wxx-<stamp>.md              thông điệp cuối của worker
        │
        ▼  não: đọc report + log, chạy cổng kiểm tra, soát file bị đổi
docs/WORKLOG.md            ghi: task, kết quả, bằng chứng verify, quyết định
```

Luật chơi:

1. **1 task = 1 mục tiêu**, tối đa ~8 file, mọi file phải được liệt kê trong brief.
2. Brief **bắt buộc** có: Hard constraints · Run + verify (lệnh chính xác) · Definition of done · Report format.
3. Worker bị **cấm**: thêm dependency, đổi schema `skins.json`/`expressions.json`, sửa `docs/`, xoá ngoài danh sách.
4. Codex exec-policy chặn `Remove-Item -Recurse -Force` → **xoá đệ quy do não thực hiện** sau khi đã chứng minh
   trùng lặp bằng SHA-256 (đã xảy ra ở W03, ghi trong WORKLOG).
5. Chỉ chạy **song song** khi 2 brief không đụng cùng file.
6. Trước khi giao task đụng file lớn/không tái tạo được, não copy bản gốc vào `worker/backup/<task>/`.
7. Worker xong → não chạy `npm run check`; nếu đỏ thì task **không** được đóng, kể cả khi report ghi `done`.
8. Brief được đưa qua **stdin** (`codex exec … -`), không qua argv: shim `codex.ps1` ghép chuỗi nên dấu
   `"` trong brief sẽ làm prompt vỡ thành nhiều tham số.
9. Codex có thể "ngồi chờ model" rất lâu (reasoning xhigh, CPU ~0). Ngân sách mềm: **10 phút/task**;
   quá hạn thì não dừng tiến trình (`taskkill /T`), giữ lại phần đã làm, tự hoàn thiện và ghi WORKLOG.

## 3. Mốc & bảng task

| Mốc | Task | Mục tiêu | Owner | Phụ thuộc | Trạng thái | Cổng nghiệm thu |
|---|---|---|---|---|---|---|
| M0 | — | Khảo sát, dựng hạ tầng giao việc + bộ kiểm tra | Cline | — | ✅ done | `npm run check:static` chạy được, docs đầy đủ |
| M1 | **W03** | Dọn asset trùng/rác, sửa README, bỏ script chết | Codex + Cline | — | ✅ done (worker + não) | không còn `Wall*`, `EVE`; `glb-inspect` exit 0 |
| M2 | **W01** | Bake đủ `Wave`/`PickUp`/`PutDown` vào GLB rigged | Codex + Cline | — | ✅ done | check "rigged model has arm clips" xanh — 4 clip |
| M3 | **W02** | Viewer dùng clip bake + crossfade, giữ skin/biểu cảm | Codex + Cline | W01 | ✅ done (worker viết, não hoàn thiện) | `npm run check` 10/10 + E2E Chrome PASS |
| M4 | **W04** | Đồng bộ `ANIMATION-SPEC.md`/`models/README.md` với code thật | Cline | W01, W02 | ✅ done (não) | bảng "Trạng thái hiện thực" + mục "Kiểm tra" |
| M5 | — | QA cuối: check + smoke + E2E + rà diff | Cline | tất cả | ✅ done | `worker/out/check-final1.txt`, `e2e-shots2.txt` |
| M6 | **W05 (não)** | EVE: tự dựng model + 4 clip bằng `.tools/eve-build.py`, viewer 2 nhân vật, app desktop | Cline | M2–M5 | ✅ done (11:35–12:20) | `npm run check` 12/12; `npm run e2e` PASS cả WALL·E và EVE; `worker/out/desktop-*.png` |

### W02 — đặc tả nghiệm thu

- Nạp `wall-e-rigged.glb` làm model mặc định **nếu** nó có clip; fallback `wall-e-keys.glb`.
- Gán `mixer` thật, tạo `actions` cho từng clip; phát clip bằng `crossFadeTo(…, 250 ms)`.
- Thêm hàng nút clip bake: `Idle` (`Scene.002`), `Wave`, `PickUp`, `PutDown`; nút procedural cũ giữ nguyên
  cho model không có clip bake.
- Khi clip bake đang chạy: **không** ghi đè `pivot_L/pivot_R` bằng logic procedural; khi procedural chạy:
  `mixer.stopAllAction()`.
- Dispose đúng khi đổi model (mixer, actions, texture, prop, mí).
- Không đổi `skins.json`, `expressions.json`, `server.js`, `vendor/`.

### W04 — đặc tả nghiệm thu

- `ANIMATION-SPEC.md`: thêm bảng "Trạng thái hiện thực" (clip nào có thật trong GLB, clip nào còn là thiết kế).
- `models/README.md`: bảng model cập nhật (b: không dùng; rigged: 4 clip), bỏ đường dẫn cũ.
- Không sửa code.

## 4. Cổng chất lượng chung (Definition of Done)

1. `npm run check` → **toàn bộ PASS** (10 check: 9 tĩnh + HTTP smoke).
2. `npm start` mở được `http://127.0.0.1:8765/viewer.html`, không lỗi console.
3. Report của worker có `STATUS: done`, `VERIFIED:` kèm output thật, không phải lời khai.
4. Danh sách file bị đổi khớp với brief (não soát timestamp + nội dung).
5. Tài liệu trong `docs/` + `models/README.md` không mâu thuẫn với hành vi thật.

## 5. Rủi ro & rollback

| Rủi ro | Ứng phó |
|---|---|
| Không có git → không revert được | Sao lưu file trong phạm vi task vào `worker/backup/<task>/`; GLB rigged luôn tái tạo được từ `wall-e-a.glb` + `rig-anim.py` |
| Blender export làm hỏng GLB | Não chạy `glb-inspect` + `check` trước khi nhận; hỏng thì chạy lại script từ model gốc |
| Codex exec-policy chặn lệnh | Não thực hiện phần bị chặn (như W03) và ghi rõ trong WORKLOG |
| Hai worker ghi cùng file | Chỉ chạy song song khi tập file rời nhau; W02 phải sau W01 |
| Worker "khai khống" đã xong | Cổng kiểm tra của não là phán quyết cuối; report chỉ là đầu vào |
| Model 21 MB gây timeout tải | Backlog P2-7: gzip/Range hoặc Draco |

## 6. Backlog ưu tiên (sau M5)

| Ưu tiên | Việc | Ghi chú |
|---|---|---|
| P2-1 | Archive/xoá `wall-e-b.glb` (181k tris, không texture) | giảm 8,5 MB, bớt nhiễu |
| P2-5 | Sinh lại ma trận prop skin theo pose hiện tại thay vì hardcode | script hoá từ Blender |
| P2-6 | Suy toạ độ mắt/mí từ bounding box `eyes_low` | bền khi đổi model |
| P2-7 | Nén GLB (Draco/meshopt) + `Range`/gzip trong `server.js` | cải thiện thời gian tải (16 MB → 38–73 s) |
| P2-4b | Hiện thực các clip "chuẩn" còn lại: Drag&Drop, Point&Click, agent-state | theo `ANIMATION-SPEC.md` |
| P2-9 | Cảnh **2 nhân vật cùng lúc** (WALL·E + EVE trên sân) + tương tác | hiện chỉ đổi nhân vật |
| P2-10 | Biểu cảm/skin cho EVE (ánh sáng mắt, visor) | `expressions.json` đang bám anchor WALL·E |
| P3-1 | `git init` + commit đầu tiên | có diff để review worker |
| P3-3 | Chế độ "agent state" (nghe/nghĩ/nói/xong) nối vào trạng thái trợ lý thật | mục tiêu sản phẩm |

## 7. Bàn giao / khôi phục phiên

Bất kỳ não mới (Cline/Claude) chỉ cần:

```powershell
cd D:\EVE_WALLE
Get-Content docs\HANDOFF.md                     # ← trạng thái + việc tiếp theo (đọc trước)
Get-Content docs\PLAN.md, docs\WORKLOG.md       # đang ở đâu, ai làm gì
npm run check                                   # trạng thái thật của dự án
.\worker\status.ps1                             # task nào đang chạy / report mới nhất
```

Sau đó: đọc brief trong `worker/tasks/`, nhận task kế tiếp theo bảng §3 (hoặc nhóm A của
`docs/HANDOFF.md` §5), lặp lại giao thức §2.

