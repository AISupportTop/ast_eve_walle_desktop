# Model 3D cho JARVIS — đã tải sẵn

## File đang có

| File | Dung lượng | Tam giác | Texture | Animation | Đánh giá |
|---|---|---|---|---|---|
| `wall-e-keys.glb` | 21.3 MB | 44,348 | 11 (PBR) | 1 clip, 10.42 s | **Khuyến nghị** — texture đầy đủ nhất |
| `wall-e-a.glb` | 16.1 MB | 40,158 | 3 | 1 clip, 10.42 s | Nhẹ hơn, hợp máy yếu |
| `wall-e-b.glb` | 8.5 MB | 181,253 | 0 | 1 clip, 0.04 s | Không texture, tên node vô nghĩa → loại |

`wall-e-rigged.glb` là biến thể rigged, có các clip `Wave`/`PickUp`/`PutDown`, được tạo bằng `.tools/rig-anim.py`.

Cả ba đều là glTF 2.0, không có skin (rig xương) nhưng **tách node rõ ràng**, đủ để mình điều khiển bằng code:

```
body_low      thân
back_low      nắp lưng
base_low      đế
neck_low      cổ
eyes_low      mắt trái        eyes_low.001   mắt phải
hand_low.001  tay trái        hand_low.002   tay phải
track_low … track_low.027    27 đốt bánh xích
```

Animation duy nhất tên `Scene.002` dài 10.42 s, 69 kênh — hợp làm idle loop.

## Nguồn

- `wall-e-a.glb`, `wall-e-keys.glb`: [benangeloh/wall-e-threejs](https://github.com/benangeloh/wall-e-threejs) (nhánh `main`, thư mục `models/`)
- `wall-e-b.glb`: [SeonBoadita/WALL-E-3D-Model](https://github.com/SeonBoadita/WALL-E-3D-Model)

## Giấy phép — đọc kỹ

Hai repo trên **không ghi giấy phép**, nghĩa là mặc định giữ toàn quyền. Tuy nhiên model 40,158 tam giác
khớp gần như chính xác với model **"Wall-E (Animated)" của Zeps3D** trên Sketchfab (40.2k tam giác,
CC-BY 4.0) — nhiều khả năng đây là bản sao của model đó.

Cách xử lý an toàn:

- **Dùng cá nhân trên máy này**: thoải mái.
- **Chia sẻ công khai / thương mại**: thay bằng bản vẽ canvas nguyên bản (`jarvis/robot-demo/`) hoặc tự
  dựng model riêng. WALL-E vẫn là nhân vật có bản quyền của Disney/Pixar.
- Nếu giữ dùng: ghi công theo CC-BY cho Zeps3D (Sketchfab) và cho repo đã tải.

```
Model: WALL-E (Animated) — bản sao từ benangeloh/wall-e-threejs
Tác giả gốc (nhiều khả năng): Zeps3D — https://sketchfab.com/3d-models/wall-eanimated-a6758de2e5a04f9e821596592ef4279c
Giấy phép: CC-BY 4.0 — https://creativecommons.org/licenses/by/4.0/
Nhân vật: WALL-E © Disney/Pixar — chỉ dùng cho mục đích cá nhân
```

## Xem thử

```powershell
cd "D:\EVE_WALLE"
node server.js
```

Mở http://127.0.0.1:8765/viewer.html — có animation, xoay tự động, đổi giữa model A và B.
