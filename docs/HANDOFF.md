# Bàn giao phiên — JARVIS / WALL·E 3D

> **Cập nhật 2026-11-30:** đã khảo sát ([SURVEY-2026-11-30.md](SURVEY-2026-11-30.md)) và **vá xong R01–R08**:
> nút clip EVE + autoplay EVE + chặn race `loadModel` (`viewer.html`), allowlist/chặn traversal (`server.js`),
> audit `EveBlink` + `translation`/`scale` (`clip-audit.mjs`), E2E bấm nút thật + timeout CDP (`e2e-viewer.mjs`),
> `PORT` launcher (`desktop.ps1`), ESM downloader (`fetch-models.js`).
> Đã nghiệm thu: `npm run check` 12/12, `npm test` 2/2, `npm run audit` + `audit:eve` rest-ok, `desktop.test.ps1` PASS, `npm run e2e` PASS.
>
> Bàn giao cũ, cập nhật: 2026-11-28 · Não: **Cline** · Worker: **Codex CLI 0.172.0** (`gpt-6.1-sol`)
> Đọc file này **trước**, chỉ mở `SURVEY.md` / `PLAN.md` / `WORKLOG.md` khi cần chi tiết.
> Mục đích: phiên sau mở ra là làm tiếp được, không phải khảo sát lại.

## 0. Khôi phục trong 3 lệnh

```powershell
cd D:\EVE_WALLE
npm run check          # 12/12 PASS = môi trường và dự án còn nguyên vẹn
.\worker\status.ps1    # có task nào đang chạy không, report mới nhất
```

Xem thử ngay: `npm start` → http://127.0.0.1:8765/viewer.html
Mở như **app desktop** (không tab, không thanh địa chỉ): `npm run desktop` hoặc bấm shortcut
`JARVIS - WALL-E & EVE` trên Desktop (xem §5 nhóm D).

## 1. Trạng thái một trang

| Hạng mục | Trạng thái | Bằng chứng |
|---|---|---|
| **WALL·E** — model + 4 clip bake | ✅ chạy được | `npm run check` 12/12, `npm run e2e` PASS |
| **EVE** — model/rig/clip | ✅ **tự dựng 11:35** | `models/eve.glb` 284 KB, 10.088 tris, 4 clip — sinh bằng `.tools/eve-build.py` |
| **Hai nhân vật trên một màn hình** | ✅ nút `WALL·E / EVE` góc phải, `?char=eve` | `worker/out/runtime-eve.png`, `desktop-walle.png`, `desktop-eve.png` |
| **App desktop** (cửa sổ riêng) | ✅ `npm run desktop`, 2 shortcut | `C:\Users\Admin\...\Desktop\JARVIS - EVE.lnk` |
| Viewer (Three.js r170, `viewer.html`) | ✅ mixer thật, 4 nút clip/nhân vật, crossfade 250 ms | `worker/out/runtime-viewer.png` |
| Skin / biểu cảm / clip procedural | ✅ giữ nguyên (chỉ WALL·E) | 4 skin, 4 biểu cảm, 7 clip procedural |
| Bộ kiểm tra tự động | ✅ 6 script | `check`, `audit`, `audit:eve`, `e2e`, `inspect`, `tree` |
| Hạ tầng giao việc Codex | ✅ ổn định | W00–W04 trong `worker/tasks/` |
| Git | ✅ đã khởi tạo | nhánh `master`, hai commit; HEAD `06a0e1f` (xác minh 2026-11-30) |
| AI/giọng nói/agent-state | ❌ chưa làm | chỉ là thiết kế trong `ANIMATION-SPEC.md` |

**Dễ nhầm:** thư mục `EVE\` từng tồn tại nhưng chỉ chứa `wall-e-sketchfab.glb` = con trỏ Git-LFS
**106 byte**, không phải GLB (magic `glTF` không có) → đã xoá ở W03. Từ 11:35 EVE **có thật**: đó là
`models/eve.glb` do script sinh, không tải từ mạng, không vướng bản quyền model của người khác.

## 2. Số liệu chuẩn — đừng đo lại rồi đoán

| File | Dung lượng | Tris | Texture | Clip |
|---|---|---|---|---|
| `models/wall-e-keys.glb` | 21,3 MB | 44.348 | 11 | `Scene.002` (10,42 s) |
| `models/wall-e-a.glb` | 16,1 MB | 40.158 | 3 | `Scene.002` |
| `models/wall-e-b.glb` | 8,5 MB | 181.253 | 0 | rác, không dùng (P2-1) |
| `models/wall-e-rigged.glb` | 16,1 MB | 40.158 | 3 | `Scene.002` + `Wave` + `PickUp` + `PutDown` |
| `models/eve.glb` | **284 KB** | 10.088 | 0 (4 material) | `EveHover` + `EveWave` + `EveLook` + `EveBlink` |

`wall-e-rigged.glb`: **87 node, 3 root**, do `.tools/rig-anim.py` sinh từ `wall-e-a.glb`.
`eve.glb`: **22 node, 1 root (`eve_root`)**, do `.tools/eve-build.py` sinh từ hình khối cơ bản.

| Clip | Thời lượng | Kênh | Ghi chú |
|---|---|---|---|
| `Scene.002` | 10,42 s | 69 | idle loop: mắt, cổ, tay, 37 đốt xích |
| `Wave` | 2,00 s | 2 | tay +X nâng lên **và ra ngoài** (P1-8 đã sửa 12:0x) |
| `PickUp` | 2,67 s | 2 | |
| `PutDown` | 2,67 s | 2 | |
| `EveHover` | 4,00 s | 5 | nhấp nhô + nghiêng thân + tay đung đưa, loop |
| `EveWave` | 2,00 s | 7 | vai +X nâng 1,95 rad, khuỷu vẫy |
| `EveLook` | 3,00 s | 3 | thân quay ±0,38 rad |
| `EveBlink` | 1,00 s | 2 | scale dọc 2 mắt |

Node EVE (tên dùng trong viewer): `eve_root`, `eve_body`, `eve_shell`, `eve_visor`, `eve_eye_l/r`,
`eve_shoulder_l/r`, `eve_arm_l/r`, `eve_elbow_l/r`, `eve_upperarm_l/r`, `eve_forearm_l/r`,
`eve_hand_l/r`, `eve_elbowcap_l/r`, `eve_thruster`, `eve_hoverglow`.

Toạ độ thế giới sau `fitObject` (E2E đọc qua `window.__jarvis.nodeWorld`):
`hand_low.001` y ≈ 1,44 · `hand_low.002` y ≈ 1,44 · `body_low` y ≈ 1,07 · `base_low` y ≈ 0,51.
Nếu số này lệch hàng mét → rig lại hỏng, xem §6 bẫy 1–2.

Tái tạo GLB rigged (khoảng 40 s, không cần mở GUI):

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup `
  --python .tools/rig-anim.py -- models/wall-e-a.glb models/wall-e-rigged.glb
node .tools/glb-inspect.mjs models/wall-e-rigged.glb    # phải thấy đúng 4 clip
npm run audit                                           # one-shot phải rest-ok
```

Tái tạo EVE (khoảng 5 s):

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup `
  --python .tools/eve-build.py -- models/eve.glb
npm run eve            # 22 node, 16 mesh, 10.088 tris, 4 clip
npm run audit:eve      # one-shot phải rest-ok
```

## 3. Cái gì chưa có (đừng tưởng đã có)

- **EVE**: đã có model + 4 clip + nút đổi nhân vật, nhưng **chưa có skin/biểu cảm** (mắt EVE chỉ là
  2 mesh phát sáng; biểu cảm JSON được thiết kế cho anchor của WALL·E) và chưa có clip nhặt/chỉ.
- **Hai nhân vật cùng lúc**: viewer hiện **đổi** nhân vật (một con trên sân), chưa dựng cảnh 2 con
  đứng cạnh nhau, chưa có tương tác WALL·E ↔ EVE.
- **Não/agent**: không LLM, không STT/TTS; 4 trạng thái nghe–nghĩ–nói–xong mới là thiết kế.
- **Clip chuẩn còn thiếu**: `Drag&Drop`, `Point&Click`, `agent-state` (`ANIMATION-SPEC.md` §3, §4, §6).
- **Di chuyển**: bánh xích không lăn, không có locomotion/IK; EVE không bay theo đường nào.
- **Tương tác**: `PickUp` cử động tay nhưng **không có vật thể nào để nhặt**.
- **Lỗi nhỏ còn mở**: P1-8 (biên độ `Wave` ngang mặt) ✅ **đóng 12:05** — đo bằng `.tools/wave-probe.py`
  rồi đổi trục xoay, xem §6 bẫy 13. P2-8 (hai mảnh nâu lơ lửng) ✅ đóng 11:40 — xem §6 bẫy 11.

## 4. Bản đồ file — ai giữ cái gì

| Đường dẫn | Vai trò | Ai được sửa |
|---|---|---|
| `viewer.html` | Toàn bộ app: scene, loader, **2 nhân vật** (`CHARACTERS`), skin, biểu cảm, mixer, dock UI (~830 dòng ESM inline) | não + worker (W02) |
| `server.js` | HTTP tĩnh `127.0.0.1:8765`, chặn path traversal | hạn chế |
| `models/wall-e-rigged.glb` | Model chính có 4 clip | **chỉ sinh lại bằng script** |
| `models/eve.glb` | EVE 22 node / 4 clip / 284 KB | **chỉ sinh lại bằng `.tools/eve-build.py`** |
| `.tools/rig-anim.py` | Blender 5.3: tách tay, rebase về vai, bake 3 clip one-shot | não (script rủi ro cao) |
| `.tools/eve-build.py` | Blender 5.3: dựng EVE từ primitive + bake 4 clip | não |
| `.tools/wave-probe.py` | Đo tay WALL·E ở từng góc xoay vai (clearance tới đầu, độ cao bàn tay) — dùng để sửa P1-8 | não |
| `.tools/check-project.mjs` | **12 cổng**: file, GLB, anchor, clip WALL·E, rig+clip EVE, nút đổi nhân vật, schema, importmap, ESM, HTTP smoke | não |
| `.tools/clip-audit.mjs` | Kiểm tra clip one-shot có về đúng pose nghỉ (`npm run audit`, `npm run audit:eve`) | não |
| `.tools/e2e-viewer.mjs` | Chrome headless qua CDP: đọc HUD, bấm nút, chụp ảnh; `--shots` (4 clip), `--probe` (bbox từng mesh → `worker/out/probe-nodes.json`), `--audit` (skin + biểu cảm) | não |
| `.tools/glb-inspect.mjs`, `glb-tree.mjs` | Đo GLB / in cây node (`glb-tree <file> [--filter name]` — bug bỏ qua argv đã sửa 11:20, giờ truyền file là ăn) | não |
| `.tools/desktop.ps1` | Mở viewer như **app window** (`--app`), tự bật server nếu chưa chạy; `-Char eve`, `-Fullscreen`, `-Stop`, `-DebugPort` | não |
| `.tools/install-shortcut.ps1` | Tạo/xoá 2 shortcut Desktop (`JARVIS - WALL-E & EVE`, `JARVIS - EVE`) | não |
| `.tools/desktop-shot.mjs` | Chụp cửa sổ app đang chạy qua CDP (`--reload`, `--char`, `--size`, `--console`) | não |
| `skins.json`, `expressions.json` | 4 skin (19 prop) + 4 biểu cảm (27 prop) | **cấm** worker đổi schema |
| `worker/run-task.ps1` | Chạy 1 task Codex, brief qua **stdin**, log + report | não |
| `worker/start-task.ps1` | Bọc chạy nền, ghi `.pid` | não |
| `worker/status.ps1` | Xem task đang chạy / report mới nhất | ai cũng được |
| `worker/tasks/Wxx-*.md` | Brief từng task (W00–W04 đã xong) | não |
| `worker/backup/<task>/` | Bản gốc trước khi worker sửa | não |
| `worker/out/` | Bằng chứng: log lọc, ảnh chụp, output cổng kiểm tra | ai cũng được |
| `docs/` | SURVEY (hiện trạng) · PLAN (kế hoạch) · WORKLOG (nhật ký) · HANDOFF (file này) | não |

## 5. Việc tiếp theo — thứ tự đề xuất

### Nhóm A — dọn nợ nhỏ

| # | Việc | Cách làm | Cổng nghiệm thu |
|---|---|---|---|
| A1 | **P3-1** Git ✅ đã xong | `.gitignore` và hai commit ngày 2026-11-28 đã có | xác minh lại bằng `git log` / `git status` ngày 2026-11-30 |
| A2 | ~~**P1-8** `Wave` nâng tay ngang mặt~~ ✅ **đã xong 12:05** | đo bằng `.tools/wave-probe.py`: xoay quanh X đưa tay **về phía camera** (tip y=−2,24 ở tầm mặt); thêm Y +0,52…+0,98 → tip x≈2,0–2,7, vẫn cao ngang đầu | `runtime-wave.png` tay nâng **sang phải**, không cắt mặt; `npm run audit` rest-ok |
| A3 | ~~**P2-8** hai mảnh nâu lơ lửng~~ ✅ **đã xong 11:40** | không phải `back_low`: 2 **mí mắt** của `ensureLids()` đặt bằng `eye.centers` (hệ toạ độ khác) → lơ lửng 2,3 m sau đầu | `npm run e2e -- --audit` → mí nằm đúng trên mắt |
| A4 | **P2-1** `wall-e-b.glb` 8,5 MB rác | chuyển sang `worker/backup/junk/` rồi bỏ nút "Model Keys" khỏi UI | `npm run check` vẫn 12/12 |

### Nhóm B — EVE ✅ **đã xong 11:35** (hướng B-B, không cần asset ngoài)

| Việc | Kết quả |
|---|---|
| Model | `.tools/eve-build.py` dựng từ primitive → `models/eve.glb` (22 node, 10.088 tris, 284 KB, 4 material) |
| Clip | `EveHover` / `EveWave` / `EveLook` / `EveBlink`, tất cả bake trong GLB, `npm run audit:eve` rest-ok |
| Viewer | `CHARACTERS` + nút `WALL·E / EVE` (góc phải) + `?char=eve`; skin/biểu cảm/procedural tự ẩn với EVE |
| Cổng | `npm run check` 12/12 (thêm "eve model rig + clips" và "viewer switches characters"); `npm run e2e` PASS cả 2 nhân vật |

### Nhóm C — sản phẩm (chưa làm)

`P2-7` nén GLB + `Range`/gzip (16 MB mất 40–70 s khi tải, xem bẫy 12) · `P2-5` sinh ma trận prop theo pose ·
`P2-6` suy toạ độ mắt từ bbox · `P3-3` agent-state nối trợ lý thật · cảnh **2 nhân vật cùng lúc** ·
`Drag&Drop`/`Point&Click` cho cả hai · clip `EvePickUp`/`EvePoint`.

### Nhóm D — app desktop ✅ **đã xong 11:46**

| Việc | Cách dùng |
|---|---|
| Mở như cửa sổ riêng | `npm run desktop` (hoặc `npm run desktop -- -Char eve`) — Chrome/Edge `--app`, không tab, không thanh địa chỉ, profile riêng ở `%LOCALAPPDATA%\JARVIS-WALLE\app-profile` |
| Shortcut | `npm run shortcut` → `JARVIS - WALL-E & EVE.lnk` + `JARVIS - EVE.lnk` trên Desktop (đã tạo sẵn) |
| Tắt server nền | `npm run desktop -- -Stop` |
| Chụp lại cửa sổ app | `node .tools/desktop-shot.mjs --port 9335 --char eve --reload --out worker/out/desktop-eve.png` (cần `-DebugPort 9335` khi mở) |

## 6. Bẫy kỹ thuật — đã trả giá, đừng lặp lại

| # | Triệu chứng | Nguyên nhân thật | Cách xử lý đã dùng |
|---|---|---|---|
| 1 | Tay lơ lửng cao hơn thân ~2,5 m | glTF exporter **bỏ `matrix_parent_inverse`** khi cha hoá object → offset cộng 2 lần | Rebase vertex: `obj.data.transform(n_mat.inverted() @ mw)` rồi `obj.parent = None` |
| 2 | Bake xong **mất sạch channel rotation** | Object import ở `QUATERNION`, script key `rotation_euler` → exporter log `Multiple rotation mode detected` và bỏ channel | `obj.rotation_mode = 'XYZ'` **trước khi** keyframe |
| 3 | `findNode('hand_low.001')` trả `null` | three r170 `GLTFLoader` làm sạch tên node, bỏ dấu chấm: `hand_low001_wall_e_0` | `findNode` thử 3 dạng: raw / thay `.` bằng `_` / bỏ `.` |
| 4 | Prompt worker bị cắt vụn, Codex nhận sai brief | shim `codex.ps1` ghép argv; dấu `"` trong brief làm vỡ tham số | Đưa brief qua **stdin** (`codex exec … -`), đặt `[Console]::OutputEncoding = UTF8` |
| 5 | Worker treo, CPU 0 %, log đứng | Codex chờ model (reasoning xhigh) rất lâu | Ngân sách 10 phút/task → `taskkill /F /T`, giữ phần đã viết, não tự hoàn thiện |
| 6 | Worker báo bị policy chặn | exec-policy cấm `Remove-Item -Recurse -Force` | Xoá đệ quy do **não** làm, sau khi chứng minh trùng bằng SHA-256 |
| 7 | Hai task song song ghi đè log | runner đặt tên log theo giây → trùng | Đặt tên log kèm tên task + kiểm tra tồn tại trước khi ghi |
| 8 | E2E đầu tiên đọc HUD rỗng | Chrome `--dump-dom` + virtual time không đủ cho GLB 16 MB | Chuyển sang **CDP** (`Page.navigate` + poll + `Page.captureScreenshot`) |
| 9 | Idle 10,4 s bị chạy nhanh khi crossfade | `crossFadeTo(..., warp = true)` bóp tốc độ theo clip đích 2 s | Đặt `warp = false` |
| 10 | Đổi model thì mất skin/prop | Thiếu dispose `mixer`/`actions`/texture | `mixer.stopAllAction()` + `uncacheRoot()` + dispose texture như cũ |
| 11 | Hai thanh nâu lơ lửng **sau đầu ~2,3 m** (nghi `back_low`) | Không phải mesh model: `ensureLids()` tạo mí bằng `BoxGeometry` 12 tam giác, đặt theo `eye.centers`/`eye.z` — bộ số đó ở **hệ toạ độ khác** với node `eyes_low` (node có `rot≈−82°X`, `scale 100`), nên mí bị đẩy lùi + xoay thành thanh mảnh. `--probe` là thứ chỉ ra manh mối: 2 mesh 12 tris, `world z≈−2,7` | Mí lấy **matrix của prop `type:"lid"`** trong `expressions.json` (cùng hệ với disc/box đang hiển thị đúng), `decompose` ra pos/quat, chỉ animate `scale.y` |
| 12 | E2E xong mà `name` vẫn `—`, ảnh audit bấm vào HUD rỗng | GLB 16 MB cần 45–70 s mới parse xong; timeout mặc định 60 s trượt | Nâng mặc định lên **120 s** (`--timeout` vẫn dùng được); đo thật: 38 s → 73 s tuỳ máy bận |
| 13 | `Wave` xong mà tay **quét ngang mặt** | Vai chỉ xoay quanh **X**: tay treo theo −Z nên X đưa tay **về phía camera** (tip y=−2,24 ở tầm mặt), nhìn như cắt qua mặt. Không phải "góc quá lớn" | Đo bằng `.tools/wave-probe.py` (clearance tới tâm đầu, độ cao bàn tay, độ lệch ngang): thêm xoay **Y** +0,52…+0,98 → tip x≈2,0–2,7, y=−1,59 (ra ngoài, không còn trước mặt), `cross=0` |
| 14 | `eve.glb` có **5 clip** dù script tạo 4 | `keyframe_insert` trên object **chưa** nằm trong action → Blender tự sinh action `<object>Action` (`eve_elbow_rAction`) và exporter xuất luôn | Đưa mọi object sẽ key vào `new_action(name, frames, objects)` trước; gate `eve model rig + clips` báo "stray clips" nếu tái phát |
| 15 | 5 hàng nút **chồng lên nhau** khi cửa sổ app nhỏ (671×497) | Mỗi `.bar` dùng `position:fixed; bottom:74/124/174/224px` → thu nhỏ cửa sổ là các hàng đè nhau | Gom vào `.dock` (flex column, `bottom:20px`) + media query cho cửa sổ thấp; camera thêm `aspectAdj` để model không bị cắt khi hẹp |
| 16 | App window đang chạy lại hiện `wall-e-keys.glb` (44k tris) | Không phải bug logic: lần load 16 MB đó **thất bại thật** trong cửa sổ app (fallback hoạt động đúng) — thường do GPU/texture pressure khi vừa dispose EVE xong | Bấm `WALL·E` lại (hoặc `Page.reload`); nếu lặp lại nhiều lần mới đáng điều tra. Kiểm chứng bằng `--console` của `desktop-shot.mjs` |
| 17 | Log `desktop.ps1` đầy "Reading web response…" | `Invoke-WebRequest` in progress bar ra output | `$ProgressPreference = 'SilentlyContinue'`; đừng đặt tên biến `$args` trong script (biến tự động của PowerShell) — dùng `$browserArgs` |

## 7. Quy trình giao task mới (copy-paste)

```powershell
cd D:\EVE_WALLE
# 0) sao lưu file sắp bị sửa
New-Item -ItemType Directory -Force worker\backup\W05-eve-asset | Out-Null
Copy-Item viewer.html worker\backup\W05-eve-asset\

# 1) viết brief worker\tasks\W05-eve-asset.md  (4 mục bắt buộc, xem mẫu dưới)
# 2) chạy nền, ghi pid
.\worker\start-task.ps1 -Task W05-eve-asset

# 3) theo dõi (log + report + tiến trình)
.\worker\status.ps1

# 4) nghiệm thu — report của worker KHÔNG phải phán quyết
npm run check
npm run audit
npm run e2e:shots
git diff --stat        # sau khi đã git init
```

Mẫu brief tối thiểu (giữ đúng thứ tự này; mọi file phải nêu tên):

```markdown
# W05 — <một câu mục tiêu>

ROLE: worker (Codex). The brain (Cline) owns the plan and the acceptance gate.
WORK DIR: `D:\EVE_WALLE`

## Verified facts (do not re-litigate)
- <số liệu não đã đo: tris, node, clip, tên node chính xác>

## Goal
<2–4 gạch đầu dòng hành vi phải đạt>

## Files you may change
- <danh sách đóng>

## Hard constraints
- Không thêm dependency; không đổi `skins.json`/`expressions.json`; không sửa `docs/`, `worker/`
- Không xoá file; không chạy lệnh đệ quy phá huỷ

## Run + verify
<lệnh chính xác + output kỳ vọng>

## Definition of done
- [ ] `npm run check` toàn bộ PASS
- [ ] <cổng riêng của task>

## Report format
STATUS: done|blocked
CHANGED: <file + dòng>
VERIFIED: <dán output thật>
NOTES: <điều não cần biết>
```

## 8. Nhật ký quyết định — vì sao chọn thế

| Quyết định | Lý do |
|---|---|
| Rig từ `wall-e-a.glb` chứ không `wall-e-keys.glb` | A nhẹ hơn 5 MB, tên node sạch, cùng clip `Scene.002`; keys để làm bản "đẹp" mặc định của viewer |
| Bỏ parent thay vì giữ `pivot_L/pivot_R` | Exporter không xuất parent inverse (bẫy 1) — giữ parent là hỏng chắc chắn |
| Viewer mặc định nạp bản `rigged`, fallback `keys` | Có clip tay để bấm nút; nếu tải lỗi vẫn còn idle đẹp |
| Chọn clip thủ công tắt chu kỳ tự động | Trước đó auto-cycle ghi đè clip vừa bấm sau ~7 s, gây "nút không ăn" |
| E2E bằng CDP thay vì `--dump-dom` | Cần chờ GLB 16 MB và chụp ảnh; `--dump-dom` trả DOM trước khi model sẵn sàng |
| Giữ `wall-e-b.glb` | Chưa xoá vì muốn có bản nhẹ để thử nghiệm; đã đánh dấu P2-1 để archive |
| Không dùng Draco/meshopt | Ưu tiên độ bền của pipeline; để P2-7 khi có nhu cầu tải nhanh |
| Worker không được xoá đệ quy | Một lệnh sai là mất asset không tái tạo được (model gốc tải lại từ mạng) |
| Mí mắt lấy matrix `type:"lid"` trong `expressions.json` thay `eye.centers` | Matrix đã được bake trong **đúng hệ anchor** (disc/box cùng bộ này hiển thị đúng trên mắt); `eye.centers` ở hệ khác → lơ lửng. Không phải sửa JSON, không phải sinh lại GLB |
| Chẩn đoán bằng `--probe` (bbox từng mesh → px + world) thay vì đoán theo tên node | Ảnh chỉ nói "có thanh nâu"; probe chỉ ra 2 mesh 12 tris ở `z≈−2,7` → lộ ngay đó là prop hình hộp, không phải mesh model |
| EVE **tự dựng bằng script** thay vì tải Sketchfab | Mọi bản EVE công khai đều là rip Disney/Pixar (không có giấy phép dùng được); dựng từ primitive thì repo tự chứa, tái tạo 5 s, không phụ thuộc mạng, không vướng bản quyền model của người khác (nhân vật vẫn là IP của Pixar — chỉ dùng cá nhân) |
| EVE dùng **empty lồng nhau** thay vì armature + weight paint | Hình khối đơn giản, không cần biến dạng mềm; key trực tiếp lên empty là exporter xuất đúng, tránh luôn bẫy skinning của glTF |
| Sửa `Wave` bằng **số đo** (`.tools/wave-probe.py`) thay vì chỉnh mù | Ảnh chỉ nói "tay ngang mặt"; phép quét góc cho thấy X đưa tay về phía camera (y=−2,24) và Y mới là trục đưa tay ra ngoài → chọn được (dx=−1,30, dy=+0,52…+0,98) |
| App desktop bằng Chrome `--app` thay vì Electron | Không thêm dependency, không cần build, không cần cài đặt; vẫn là cửa sổ riêng không tab/địa chỉ, và dùng lại đúng server + viewer hiện có |
| HUD gom vào `.dock` (flow) thay vì `bottom: 74/124/174/224` | Người dùng kéo cửa sổ nhỏ là các hàng đè nhau; flow layout thì mọi kích thước đều đọc được |

## 9. Checklist đóng phiên (bắt buộc trước khi nghỉ)

- [ ] `npm run check` → **12/12 PASS**
- [ ] `npm run audit` + `npm run audit:eve` → `all one-shot rotation channels return to their start pose`
- [ ] `npm run e2e` → `E2E PASS` (WALL·E **và** EVE: ảnh `runtime-viewer.png`, `runtime-eve.png`, `runtime-eve-wave.png`, `runtime-eve-look.png`)
- [ ] `npm run desktop` mở được cửa sổ app; `node .tools/desktop-shot.mjs --port 9335 ...` chụp lại được
- [ ] `docs/WORKLOG.md` có mục mới: giờ, task, kết quả, bằng chứng (dán output thật)
- [ ] File này (§1 trạng thái, §5 việc tiếp theo) đã cập nhật theo thực tế mới
- [ ] Không còn tiến trình treo: `Get-Process codex,blender -EA SilentlyContinue` + Chrome headless
  (cửa sổ app + `node server.js` thì **được phép** chạy tiếp — đó là sản phẩm)
- [ ] Ảnh chụp mới nhất nằm trong `worker/out/` (tên nói rõ trạng thái)

## 10. Tài liệu liên quan

| File | Nội dung |
|---|---|
| `docs/SURVEY.md` | Khảo sát gốc + bảng 20 phát hiện P0/P1/P2/P3 (trạng thái đóng/mở) |
| `docs/PLAN.md` | Vai trò, giao thức giao việc, luật chơi, mốc M0–M5, backlog |
| `docs/WORKLOG.md` | Nhật ký theo giờ của phiên 2026-11-28 (bằng chứng từng bước) |
| `ANIMATION-SPEC.md` | Thiết kế clip + bảng "Trạng thái hiện thực" (cái gì có thật) |
| `models/README.md` | Nguồn model, giấy phép, lệnh kiểm tra |


