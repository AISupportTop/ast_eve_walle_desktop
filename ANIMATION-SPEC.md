# JARVIS / WALL-E — Thiết kế diễn hoạt (animation spec)

Mục tiêu: chuyển động của robot phải đọc được như "đang làm việc trên desktop", không phải
máy tự quay. Mọi clip đều theo 4 nguyên tắc: **chuẩn bị (anticipation) → hành động → vượt
đà nhẹ (overshoot) → ổn định (settle)**; mắt luôn đi trước thân 120–180 ms.

## Trạng thái hiện thực (cập nhật 2026-11-28, phiên EVE)

| Clip | Có trong GLB? | Có trong viewer? | Ghi chú |
|---|---|---|---|
| `Scene.002` (idle gốc, 10,42 s) | ✅ `wall-e-a`, `wall-e-keys`, `wall-e-rigged` | ✅ clip mặc định | 69 kênh: mắt, cổ, tay, 37 đốt xích |
| `Wave` (2,0 s) | ✅ chỉ `wall-e-rigged` | ✅ nút "Vẫy tay" | 2 kênh → 2 node tay; **P1-8 đã sửa**: tay nâng lên **và ra ngoài** (Y +0,52…+0,98) thay vì quét ngang mặt |
| `PickUp` (2,67 s) | ✅ chỉ `wall-e-rigged` | ✅ nút "Nhặt đồ" | 2 kênh; chưa có vật thể để nhặt |
| `PutDown` (2,67 s) | ✅ chỉ `wall-e-rigged` | ✅ nút "Đặt xuống" | 2 kênh |
| `EveHover` (4,0 s, loop) | ✅ `eve.glb` | ✅ clip mặc định của EVE | nhấp nhô 6 cm + nghiêng thân + tay đung đưa |
| `EveWave` (2,0 s) | ✅ `eve.glb` | ✅ nút "Vẫy tay" của EVE | vai +X nâng 1,95 rad, khuỷu vẫy ±0,3 rad |
| `EveLook` (3,0 s) | ✅ `eve.glb` | ✅ nút "Nhìn quanh" | thân xoay ±0,38 rad, có nhấp nhô nhẹ |
| `EveBlink` (1,0 s) | ✅ `eve.glb` | ✅ nút "Nháy mắt" | scale trục dọc của 2 mắt 1 → 0,1 → 1 |
| Drag & Drop (theo con trỏ) | ❌ | ❌ | còn là thiết kế (§3) |
| Point & Click | ❌ | ❌ | còn là thiết kế (§4) |
| Trạng thái agent (nghe/nghĩ/nói/xong) | ❌ | ❌ | còn là thiết kế (§6) |

Viewer có thêm 7 clip **procedural** (không nằm trong GLB, chỉ dành cho WALL·E): `idle`, `look`, `happy`,
`sad`, `think`, `sleep`, `wave` — chỉ xoay mắt/cổ/nhún thân, không cử động tay. EVE không dùng nhóm này
(`panels.proc = false`): mọi chuyển động của EVE đều là clip bake.


---


---

## 1. Nhặt đồ (PickUp) — 2.6 s

| Pha | Thời gian | Thân / đầu | Tay | Mắt |
|---|---|---|---|---|
| 1. Nhận biết | 0–300 ms | đầu nghiêng 6° về phía vật | đứng yên | liếc xuống vật, mí mở 100% |
| 2. Cúi tới | 300–900 ms | thân nghiêng trước 8–10°, hạ 4 cm | hai tay đưa ra trước, kẹp mở | nhìn chặt vật, chớp 1 lần ở 700 ms |
| 3. Kẹp | 900–1300 ms | thân giữ nguyên, hơi rung 1–2 mm | kẹp khép 0.35 s, dừng dứt khoát | mí cụp 20%, nhìn vào kẹp |
| 4. Nâng | 1300–2100 ms | thân ngửa lại 4°, hạ thấp rồi nâng | tay nâng lên ngang ngực, khuỷu gập | mắt nhìn theo vật (lia lên) |
| 5. Ổn định | 2100–2600 ms | thân về tư thế gốc, overshoot 2° rồi settle | tay giữ vật trước ngực | mí 30% (hài lòng), nháy mắt |

## 2. Đặt xuống (PutDown) — 2.4 s
Đảo pha 2–4 của PickUp, nhưng **chậm hơn 15%** và có 250 ms "thả rồi rụt tay" —
người thật thả đồ xong thường rụt tay nhanh hơn lúc đưa ra.

## 3. Kéo – thả (Drag & Drop) — theo con trỏ
- Khi kéo: thân nghiêng theo hướng kéo, tay giữ nguyên, bánh xích quay theo quãng đường.
- Thả: tay mở kẹp 120 ms, thân giật nhẹ về sau 1.5° (phản lực), rồi settle.
- Nếu kéo nhanh: thân ngả thêm 3°, mắt nhìn về đích đến chứ không nhìn vật.

## 4. Chỉ / bấm (Point & Click)
- Chỉ: một tay đưa lên ngang mắt, kẹp khép, giữ 600 ms; mắt nhìn theo đầu ngón.
- Bấm: tay hạ xuống 2 cm rồi bật lên 1 cm trong 90 ms — giống gõ phím, không phải xoay tròn.

## 5. Biểu cảm nền (idle)
- Thở: thân nhô 6 mm chu kỳ 2.4 s.
- Liếc mắt: 3–6 s/lần, mỗi lần 0.6–1.1 s.
- Chớp mắt: 2.4–6.6 s, thời gian chớp 170 ms.
- Khi rảnh lâu (>45 s): hạ thân 1 cm, mí 40%, chuyển "ngủ".

## 6. Đồng bộ với trạng thái agent
| Trạng thái | Diễn hoạt |
|---|---|
| Đang nghe | đầu nghiêng 5°, mí mở to, mắt sáng |
| Đang nghĩ | đầu ngửa 10°, mắt lia lên, thân đứng yên tuyệt đối |
| Đang nói | thân nhún theo âm tiết, mí 25%, miệng/kẹp mấp máy |
| Xong việc | nhún 2 nhịp + mắt cười (mí 45%) |

---

## 7. Vì sao phải rig trong Blender

Model hiện tại: **tay là 2 mesh rời** (`hand_low.001_wall_e_0`, `hand_low.002_wall_e_0`),
cùng nằm dưới một empty có **tâm xoay ở giữa thân** — xoay empty là cả hai tay quay như
cánh quạt và văng khỏi thân (đã kiểm chứng bằng render).

Muốn nhặt đồ tự nhiên cần:

1. **Armature**: vai → khuỷu → cổ tay → kẹp (3–4 xương mỗi bên).
2. **Weight paint**: gán trọng số cho từng đoạn tay, để khuỷu gập cong thay vì gãy khúc.
3. **Đệm khớp vai**: thêm một khối cầu nhỏ che khe hở khi tay xoay (mesh rời sẽ lộ khoảng trống).
4. **Bake 6 clip** trên rồi export GLB nhiều animation (NLA strips).
5. Viewer đọc clip bằng `AnimationMixer`, chuyển mượt giữa clip (`crossFadeTo`, 250 ms).

Thời lượng ước tính: 1–2 buổi làm rig + bake, sau đó thêm clip mới chỉ mất ~15 phút/clip.

## 8. EVE — tự dựng, tự bake (không dùng asset ngoài)

EVE không có model tải sẵn (mọi bản trên Sketchfab đều là rip của Disney/Pixar). `.tools/eve-build.py` dựng
EVE từ hình khối cơ bản và bake 4 clip, nên toàn bộ "bộ xương" chỉ là **empty lồng nhau** — không cần
armature/weight paint:

```
eve_root          nhấp nhô lơ lửng (location.z), nghiêng toàn thân
└ eve_body        xoay đầu/thân (rotation.z = quay trái/phải)
    ├ eve_shell   ellipsoid trắng 0,52×0,50×0,67
    ├ eve_visor   oval đen trên mặt (hướng -Y Blender = +Z glTF = về phía camera)
    ├ eve_eye_l/r oval cyan phát sáng (Emission 1,1 — trên 1,2 là ACES đẩy thành trắng)
    ├ eve_shoulder_l/r, eve_arm_l/r (pivot vai, nghỉ = xoay Y ∓0,12)
    │   └ eve_elbow_l/r (pivot khuỷu) → forearm + hand
└ eve_thruster, eve_hoverglow
```

Nguyên tắc đã trả giá khi làm:

| Việc | Cách làm đúng | Nếu làm sai |
|---|---|---|
| Nâng tay vẫy | xoay vai quanh **Y** (tay treo theo -Z, Y làm tay quay sang ngang) | xoay quanh X làm tay vung **trước mặt** |
| Mắt phát sáng | `Emission Strength` ≤ 1,2 | 3.0 → bloom ACES → mắt **trắng**, mất màu cyan |
| Kết thúc clip one-shot | key lại tư thế nghỉ ở frame cuối cho **mọi** object của action | `npm run audit:eve` báo "ends away from start" |
| Action Blender | chỉ `key_insert` trên object **đã nằm trong** `new_action(...)` | Blender tự sinh action rác `eve_elbow_rAction` → thành clip thứ 5 trong GLB |

Lệnh tái tạo (khoảng 5 s):

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup `
  --python .tools/eve-build.py -- models/eve.glb
npm run eve         # 22 node, 16 mesh, 10.088 tris, 4 clip
npm run audit:eve   # mọi kênh one-shot phải rest-ok
```

