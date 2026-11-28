# Khảo sát dự án — JARVIS / WALL·E 3D

> Não: **Cline** · Worker: **Codex CLI 0.172.0** · Cập nhật: 2026-11-28
> Phạm vi: `D:\EVE_WALLE` (không phải git repo tại thời điểm khảo sát).

> **Cập nhật cuối phiên 2026-11-28 (sau khảo sát gốc):** các mục §0–§8 dưới đây là **ảnh chụp lúc
> khảo sát**. Những gì đã thay đổi: 4 clip bake đã có trong `wall-e-rigged.glb`; `EVE\` và stub LFS đã xoá;
> **EVE giờ có thật** — `models/eve.glb` (22 node, 10.088 tris, 4 clip) do `.tools/eve-build.py` sinh;
> viewer có 2 nhân vật + mở được như app desktop; P1-8 và P2-8 đã đóng. Nguồn chân lý hiện tại là
> `docs/HANDOFF.md`, không phải file này.

## 0. TL;DR

- Đây là **web viewer 3D một trang** cho robot WALL·E: `server.js` (tĩnh, 43 dòng) + `viewer.html`
  (Three.js r170, importmap, ~22 KB) + 4 model GLB + `skins.json` + `expressions.json`.
- Có 5 "skin" (mặc định + 4 nghề), 4 biểu cảm mắt, 7 clip procedural (idle/look/happy/sad/think/sleep/wave).
- **3 lỗi chặn** phát hiện khi khảo sát: (1) `wall-e-rigged.glb` chỉ chứa 1/3 clip tay; (2) thư mục
  `Wall‑E` trùng lặp byte-for-byte và dùng ký tự U+2011 phá quoting; (3) `EVE\` và
  `models\wall-e-sketchfab.glb` là stub Git-LFS 106 byte, không phải GLB.
- Viewer **chưa bao giờ phát clip GLB**: `mixer` không được gán, chỉ có `tmpMixer` dùng để bake pose 4,5 s
  rồi bỏ. Toàn bộ chuyển động hiện tại là procedural.
- Đã bổ sung bộ đo/kiểm tra: `.tools/glb-inspect.mjs`, `.tools/check-project.mjs`, `package.json`
  (`npm run check`).

## 1. Cấu trúc hiện tại

| Đường dẫn | Vai trò |
|---|---|
| `server.js` | HTTP server tĩnh, chặn path traversal, MIME map, `Cache-Control: no-cache`, bind `127.0.0.1:8765` |
| `viewer.html` | Toàn bộ app: scene, ánh sáng, loader, skin, biểu cảm, clip procedural, UI |
| `vendor/three.module.js` | Three.js **r170** (1,31 MB), nạp qua importmap `three` |
| `vendor/addons/` | `GLTFLoader.js`, `OrbitControls.js`, `RoomEnvironment.js`, `BufferGeometryUtils.js` |
| `models/wall-e-a.glb` | 16,1 MB · 40.158 tris · 2 mat · 3 texture · clip `Scene.002` |
| `models/wall-e-keys.glb` | 21,3 MB · 44.348 tris · 4 mat · 11 texture · clip `Scene.002` (model mặc định của viewer) |
| `models/wall-e-b.glb` | 8,5 MB · 181.253 tris · 0 mat/0 texture · tên node vô nghĩa (`Cube.123`…) |
| `models/wall-e-rigged.glb` | 16,1 MB · 40.158 tris · clip `PutDown` + `Scene.002` (thiếu `Wave`, `PickUp`) |
| `skins.json` | 4 skin × (palette + props) — 19 prop, anchor theo tên node |
| `expressions.json` | 4 biểu cảm + hình học mắt (`eye.centers`, `z`, `r`) — 27 prop |
| `ANIMATION-SPEC.md` | Thiết kế 6 clip (PickUp/PutDown/Drag/Point/idle/agent-state) — **chưa hiện thực** |
| `preview-*.png` | 3 ảnh preview (model, skins, expressions) |
| `.tools/` | Script phụ trợ: `rig-anim.py`, `inspect-blender.py`, `fetch-models.js`, `glb-inspect.mjs`, `check-project.mjs` |
| `.blender/` | Config + `scripts/` + log Blender 5.3 (`blender-out.txt`, `rig-out.txt`) |
| `worker/` | **Mới**: hạ tầng giao việc cho Codex (brief → chạy → log → report) |
| `docs/` | **Mới**: khảo sát, kế hoạch, worklog |

Thư mục rác đã xác nhận:

- `Wall‑E\` — 4 file **giống hệt** `models\*` (SHA-256 trùng); tên chứa **U+2011 NON-BREAKING HYPHEN**
  (`Wall‑E` ≠ `Wall-E`), làm script shell/PowerShell đọc sai đường dẫn.
- `EVE\wall-e-sketchfab.glb`, `models\wall-e-sketchfab.glb` — 106 byte, nội dung là con trỏ Git-LFS,
  magic `glTF` không tồn tại → không thể nạp.

## 2. Kiến trúc runtime

```
trình duyệt ──GET /viewer.html──▶ server.js (node:http, 127.0.0.1:8765)
            ◀── text/html ──────── fs.createReadStream + MIME map
            ├── importmap: three → /vendor/three.module.js
            │              three/addons/ → /vendor/addons/
            ├── fetch /skins.json, /expressions.json   (dữ liệu trang trí)
            └── GLTFLoader /models/wall-e-keys.glb     (mặc định, 21 MB)
```

Luồng trong `viewer.html`:

1. **Scene**: ACES tone mapping, PCF soft shadow, fog, `RoomEnvironment` + PMREM, hemi + 2 directional.
2. `loadModel(url,label)` → `GLTFLoader` → `fitObject()` chuẩn hoá cao 2,6 m, đặt tâm (0, ?, 0).
3. Thu thập `partMeshes` (mesh đục, phân loại `dark` nếu tên khớp `track|base|back|hand`) và
   `baseColors` (màu/metalness/roughness gốc) để đổi skin không phá material gốc.
4. `applySkin()`: tạo `MeshStandardMaterial` mới theo palette, sinh **texture grime** bằng canvas
   (cache theo mức bẩn), gắn prop hình hộp theo `matrix` 4×4 + `anchor`.
5. `applyExpr()`: gắn prop (disc/box) vào `eyes_low`, tạo **mí mắt** (`ensureLids`) phủ lên mắt;
   `tick()` ease `lidValue` về `lidTarget` và chớp mắt chu kỳ 2,4–6,6 s (170 ms).
6. `CLIPS` procedural: `idle/look/happy/sad/think/sleep/wave` xoay `eyes_low`, `neck_low`, nhún `body_low`.
   Khi một clip procedural chạy, `mixer.stopAllAction()` được gọi để clip bake không tranh chấp.
7. **Clip bake**: `AnimationMixer` thật, `actions` theo tên clip; `Scene.002` lặp vô hạn, `Wave`/`PickUp`/
   `PutDown` là one-shot (`LoopOnce` + `clampWhenFinished`), phát qua `playBaked()` với crossfade 250 ms
   (`warp = false` để không bóp tốc độ giữa clip 10,4 s và 2 s). Sự kiện `finished` tự quay về `Scene.002`.
   Hàng nút `Idle / Vẫy tay / Nhặt đồ / Đặt xuống` tự ẩn nếu model không có clip tương ứng.
8. `resolveAnimNode()` ánh xạ `hand_low.001/.002` sang node tay thật (bản rigged) và chịu được việc
   GLTFLoader bỏ dấu chấm trong tên node.

## 3. Số liệu đo được (`node .tools/glb-inspect.mjs`)

| File | Dung lượng | Tam giác | Mat | Texture | Node | Clip |
|---|---:|---:|---:|---:|---:|---|
| `wall-e-a.glb` | 16.522 KB | 40.158 | 2 | 3 | 87 | `Scene.002` 69 ch · 10,417 s |
| `wall-e-keys.glb` | 21.830 KB | 44.348 | 4 | 11 | 90 | `Scene.002` 69 ch · 10,417 s |
| `wall-e-b.glb` | 8.685 KB | 181.253 | 0 | 0 | 283 | `CylinderAction` 3 ch · 0,042 s |
| `wall-e-rigged.glb` | 16.542 KB | 40.158 | 2 | 3 | 87 | `Scene.002` 69 ch · 10,417 s + `Wave` 2,0 s + `PickUp` 2,667 s + `PutDown` 2,667 s (mỗi clip tay 2 ch → 2 node tay độc lập) |
| `wall-e-sketchfab.glb` | 0,1 KB | — | — | — | — | **không phải GLB** (stub LFS) |

Ghi chú kỹ thuật:

- `wall-e-a` / `wall-e-keys` / `wall-e-rigged` đều có root `Sketchfab_model`, không có `skins` (không rig xương),
  node tách rời: `body_low`, `back_low`, `base_low`, `neck_low`, `eyes_low`, `eyes_low.001`,
  `hand_low.001`, `hand_low.002`, `track_low`…`track_low.028`, `trackGears1..4`.
- Bản rigged **tách 2 mesh tay ra khỏi thân**: mỗi tay là một node gốc độc lập
  (`hand_low.001_wall_e_0`, `hand_low.002_wall_e_0`), origin được dời về **vai** (rebasing vertex,
  không dùng parent) nên xoay quanh vai thay vì quanh thân. Mesh tay trái giữ scale âm `[-1,-1,-1]`
  như bản gốc. Hai empty `hand_low.001/002` cũ vẫn còn trong cây thân nhưng **không còn mesh con**,
  nên animation `Scene.002` nhắm vào chúng không còn làm tay văng.
- GLTFLoader (three r170) **làm sạch tên node**: `hand_low.001_wall_e_0` → `hand_low001_wall_e_0`
  (bỏ dấu chấm). Mọi tra cứu node trong viewer phải thử cả 3 biến thể tên.
- `wall-e-keys` có thêm node `defaultMaterial`, `defaultMaterial.001`, `Low_Poly` (mesh phụ) và nhiều
  texture hơn bản A (11 vs 3) — đây là lý do viewer mặc định dùng bản keys.
- Clip `Scene.002` có 69 kênh, target gồm mắt, cổ, tay, 37 đốt xích → là idle loop của model gốc.

## 4. Dữ liệu trang trí (`skins.json`, `expressions.json`)

**Skins** — 4 bộ + "mặc định": `worker` (Công nhân), `office` (Văn phòng), `engineer` (Kỹ sư),
`leader` (Quản lý). Mỗi bộ gồm:

- `palette`: `body`, `dark`, `accent`, `metalness`, `roughness`, `plain`, `grime` (0–1, sinh texture bẩn).
- `props[]`: hình hộp gắn vào anchor (`body_low`, `eyes_low`, …) bằng `matrix` 4×4 (column-major)
  + `size` + `color` + `metal`/`rough`/`opacity`/`emissive`. Tổng **19 prop**.
- Ma trận prop được "nướng" theo pose tại `poseT = 4.5 s` của clip `Scene.002`; đổi model/scale
  sẽ làm prop lệch (xem rủi ro P2-5).

**Expressions** — 4 biểu cảm + "bình thường": `happy` (Vui), `sad` (Buồn), `joyful` (Hoan hỷ),
`loving` (Yêu thương). Tổng **27 prop** (disc/box) + `lid` 0–1. Hình học mắt:
`eye.centers = [[-0.45, 3.98], [0.40, 3.98]]`, `eye.z = 1.07`, `eye.r = 0.31` — toạ độ tuyệt đối
trong không gian model gốc, **không suy ra từ mesh** (rủi ro P2-6).

## 5. Phát hiện & rủi ro

| ID | Mức | Phát hiện | Bằng chứng | Xử lý |
|---|---|---|---|---|
| P0-1 | Chặn | `wall-e-rigged.glb` chỉ có `PutDown`, thiếu `Wave` + `PickUp` | `glb-inspect`: 2 clip; `rig-anim.py` không push NLA nên exporter chỉ thấy action cuối | ✅ **đã đóng (W01)**: 4 clip, mỗi clip tay 2 channel |
| P0-2 | Chặn | Thư mục `Wall‑E` trùng byte-for-byte + ký tự U+2011 phá quoting | SHA-256 trùng; `Get-ChildItem` in ra `U+2011` | ✅ **đã đóng (W03 + não)** |
| P1-1 | Cao | `EVE\wall-e-sketchfab.glb` và `models\wall-e-sketchfab.glb` là stub LFS 106 B | `glb-inspect`: `not a GLB (bad magic)` | ✅ **đã đóng (não)** |
| P1-2 | Cao | `.tools/analyze.js` chết: `require()` trong package `"type": "module"` | đọc mã nguồn | ✅ **đã đóng**: xoá, thay bằng `glb-inspect.mjs` |
| P1-3 | Cao | Viewer không dùng bản rigged; tay không animate được | `ANIMATION-SPEC.md` §7 + `viewer.html` | ✅ **đã đóng (W02)**: mixer thật + 4 nút clip + crossfade 250 ms |
| P1-4 | Cao | `mixer` toàn cục không bao giờ được gán → clip GLB không phát; nút "Model B" nạp `wall-e-keys.glb` | `viewer.html` | ✅ **đã đóng (W02)** |
| P1-5 | Cao | Không có test/kiểm tra tự động | — | ✅ **đã đóng**: `npm run check` (10 cổng) + `npm run audit` + E2E Chrome |
| P1-6 | Cao | Blender glTF exporter **không xuất `matrix_parent_inverse`** → parent hoá tay vào pivot làm offset bị cộng 2 lần, tay bay lên ~2,5 m | ảnh E2E đầu tiên + `glb-tree` | ✅ **đã đóng**: rebase vertex về vai + bỏ parent |
| P1-7 | Cao | Exporter **bỏ toàn bộ channel rotation** khi object ở `QUATERNION` nhưng keyframe `rotation_euler` (`WARNING: Multiple rotation mode detected`) | log Blender | ✅ **đã đóng**: `rotation_mode='XYZ'` trước khi key |
| P1-8 | TB | Pose `Wave` nâng tay **ngang qua mặt** (biên độ/trục chưa tinh chỉnh) | ảnh `worker/out/runtime-wave.png` | ✅ **đã đóng (12:05)**: đo bằng `.tools/wave-probe.py` — xoay X đưa tay về phía camera, thêm Y +0,52…+0,98 → tay nâng sang phải; xem `HANDOFF.md` §6 bẫy 13 |
| P2-1 | TB | `wall-e-b.glb` 181k tris, 0 texture, tên node vô nghĩa (`Cube.123`) — 8,5 MB rác | `glb-inspect` | Backlog: archive hoặc xoá |
| P2-2 | TB | Không có `package.json`/npm script ở root | — | **Đã bổ sung** |
| P2-3 | TB | `models/README.md` trỏ đường dẫn `C:\Users\Admin\OneDrive - …\robot-3d` | đọc file | **W03** |
| P2-4 | TB | `ANIMATION-SPEC.md` mô tả 6 clip "chuẩn công nghiệp" nhưng code chỉ có 7 clip procedural đơn giản | so sánh spec ↔ `CLIPS` | **W04** (đồng bộ tài liệu) |
| P2-5 | TB | Ma trận prop của skin gắn cứng theo pose 4,5 s; đổi model/scale → lệch | `skins.json` + `poseT` | Backlog |
| P2-6 | TB | Toạ độ mắt/mí hardcode, không suy từ bounding box | `expressions.json` | Một phần: mí nay lấy matrix `type:"lid"` thay `eye.centers`; toạ độ mắt vẫn hardcode |
| P2-7 | TB | Model 21 MB tải trọn gói, server không hỗ trợ `Range`, không nén | `server.js` | Backlog (Draco/gzip) |
| P2-8 | TB | Hai mảnh nâu lơ lửng phía trên đầu trong ảnh E2E — nghi nắp lưng `back_low` hoặc mảnh tay trái bị lệch | `worker/out/runtime-viewer.png` | ✅ **đã đóng (11:40)**: không phải `back_low` mà là **2 mí mắt** do `ensureLids()` đặt bằng `eye.centers`/`eye.z` — xem `HANDOFF.md` §6 bẫy 11 |
| P3-1 | Thấp | Không có git → không có diff/lịch sử, khó review thay đổi của worker | `git status` → not a repo | Đề xuất `git init` |
| P3-2 | Pháp lý | Model WALL·E © Disney/Pixar; nhiều khả năng bản sao CC-BY của Zeps3D | `models/README.md` | Giữ ghi công, chỉ dùng cá nhân |

## 6. Môi trường

| Thành phần | Phiên bản / vị trí |
|---|---|
| OS shell | Windows, PowerShell 5.1 (terminal VS Code) |
| Node / npm | v26.13.1 / 11.20.0 (hỗ trợ phát hiện ESM tự động) |
| Three.js | r170 (`vendor/three.module.js`) |
| Blender | 5.3.0 — `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe` |
| Codex CLI | 0.172.0 — provider `xingchi`, model `gpt-6.1-sol`, reasoning `xhigh`, approval `never` |
| MCP | `blender` (uvx `mcp-for-blender`) có trong config Codex |

## 7. Chạy & kiểm tra

```powershell
cd D:\EVE_WALLE
npm start                 # http://127.0.0.1:8765/viewer.html
npm run inspect           # đo toàn bộ GLB trong models/
npm run tree               # cây node của wall-e-rigged.glb
npm run audit             # clip one-shot có về đúng tư thế nghỉ
npm run e2e               # Chrome headless: tải model + đọc HUD + chụp ảnh
npm run check             # 10 cổng (9 tĩnh + HTTP smoke) — cổng nghiệm thu
npm run check:static      # chỉ check tĩnh
```

Giao việc cho worker:

```powershell
.\worker\start-task.ps1 -Task W01-rig-clips      # chạy nền
.\worker\status.ps1                              # tiến độ + report
```

## 8. Thay đổi trong phiên khảo sát này (não)

- Thêm `package.json` (ESM + script `start`/`check`/`inspect`) — trước đó không có.
- Thêm `.tools/glb-inspect.mjs`: parser GLB thuần Node, xuất node/clip/tri/texture, dùng được như thư viện.
- Thêm `.tools/check-project.mjs`: 10 cổng kiểm tra (file, GLB, anchor, clip, schema skin/expression,
  importmap, cú pháp ESM inline của viewer, cú pháp server, HTTP smoke).
- Thêm `.tools/clip-audit.mjs`: giải mã accessor quaternion, xác nhận clip one-shot kết thúc đúng tư thế nghỉ.
- Thêm hạ tầng `worker/` (brief, runner, launcher nền, status) để giao việc cho Codex.
- Thêm `docs/SURVEY.md`, `docs/PLAN.md`, `docs/WORKLOG.md`.


