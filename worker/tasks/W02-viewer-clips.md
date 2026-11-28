# W02 — Wire baked arm clips into `viewer.html`

> **Đã hoàn tất 2026-11-28** (worker viết phần lớn, não sửa 5 điểm + nghiệm thu). Ghi chú lịch sử:
> ở thời điểm viết brief, tay được cha vào `pivot_L/pivot_R`; bản rig cuối cùng **bỏ parent** và dời
> origin mesh tay về vai, nên node tay thật là `hand_low.001_wall_e_0` / `hand_low.002_wall_e_0`
> (three còn bỏ dấu chấm khi nạp: `hand_low001_wall_e_0`). Đừng dùng brief này để làm lại từ đầu.

ROLE: worker (Codex). The brain (Cline) owns the plan and the acceptance gate; you implement only this.
WORK DIR: `D:\EVE_WALLE`

## Precondition (check first, do not repair)
`models/wall-e-rigged.glb` must already contain `Scene.002`, `Wave`, `PickUp`, `PutDown`:

```
node .tools/glb-inspect.mjs models/wall-e-rigged.glb
```

If any of those clips is missing, stop and report `STATUS: blocked` — do **not** edit the GLB or the
Blender script (that is W01's scope).

## Goal
`viewer.html` must actually play the baked GLB clips, with smooth cross-fades, without breaking the
existing skins, expressions and procedural clips.

## Required behaviour
1. **Default model**: load `/models/wall-e-rigged.glb` (label `wall-e-rigged.glb`). If that GLB has no
   animations, fall back to `/models/wall-e-keys.glb`.
2. **Real mixer**: `mixer = new THREE.AnimationMixer(root)`; one `AnimationAction` per clip
   (`actions[i]` cached by clip name). `Scene.002` loops (`LoopRepeat`); `Wave`, `PickUp`, `PutDown`
   are one-shots (`LoopOnce`, `clampWhenFinished = true`).
3. **New UI row** above the existing clip row:
   `<div class="bar" style="bottom: 224px">` with buttons `k0` "Idle", `k1` "Vẫy tay", `k2` "Nhặt đồ",
   `k3` "Đặt xuống". Hide the row (`style.display='none'`) when the loaded model has no baked clips.
4. **Cross-fade**: `playBaked(name)` stops other actions and `crossFadeTo(next, 0.25, true)`
   (`fadeIn`/`fadeOut` is acceptable if crossFadeTo misbehaves with LoopOnce). A one-shot returns to
   `Scene.002` on the mixer `finished` event, again with a 250 ms fade.
5. **Procedural clips** (`c0`…`c6`): must `mixer.stopAllAction()` and take back control of
   `eyes_low` / `neck_low` / `body_low`. `bAnim` auto-cycle must not fight a playing baked clip
   (stop baked playback when auto-cycle starts).
6. **Arm nodes**: on the rigged model the hand empties are replaced by `pivot_L` / `pivot_R`.
   Resolve arm nodes as `findNode('pivot_L') || findNode('hand_low.001')` (same for R / `hand_low.002`).
   Never write to those nodes while a baked clip is playing.
7. **Model buttons**: `bA` → `/models/wall-e-a.glb` (label "Model A"), `bB` → `/models/wall-e-keys.glb`
   (label "Model Keys" — the current "Model B" label lies about the file).
8. **HUD**: `mClip` lists the baked clips with durations when present; add the active clip name
   (e.g. `mClip` = `Scene.002 (10.4s) · Wave (2.0s) · …`, and a new line/field for "đang phát: …" is fine).
9. **Cleanup**: on model switch (`clearCurrent`), `mixer.stopAllAction()`, `mixer.uncacheRoot(root)`,
   `mixer = null`, clear `actions`, keep the existing texture/prop/lid disposal working.
10. **Skins/expressions**: keep working exactly as now (props re-anchored on `applySkin`, lids on
    `applyExpr`). Do not touch `skins.json` / `expressions.json`.

## Hard constraints
- Edit **only** `viewer.html`. No new dependencies, no bundler, no framework.
- Keep Three.js r170 API (no `outputEncoding`, no `THREE.sRGBEncoding`).
- Keep the Vietnamese UI text and the existing visual style (inline CSS in the same file).
- Do not rename existing element IDs, do not remove the procedural clips.
- The page must not throw on a model without baked clips (fallback path must stay alive).

## Verify (report the real output)
1. `npm run check` → all checks PASS (this includes a live HTTP smoke test on port 8791).
2. `node .tools/glb-inspect.mjs models/wall-e-rigged.glb` → confirm the clip list you rely on.
3. State explicitly which element IDs you added and which functions you changed.

Manual check the brain will do afterwards: open `http://127.0.0.1:8765/viewer.html`, press
Idle / Vẫy tay / Nhặt đồ / Đặt xuống and confirm the arms move and return to idle; press a
procedural button and confirm it overrides the baked clip.

## Definition of done
- [ ] Default load is the rigged model, HUD shows 4 clips, 4 new buttons visible.
- [ ] Each baked clip plays, one-shots return to Idle with a 250 ms fade, no console errors.
- [ ] Procedural clips and auto-cycle still work and stop baked playback.
- [ ] Skins and expressions unchanged.
- [ ] `npm run check` fully green.

## Report format (final message)
```
STATUS: done|blocked
CHANGED: viewer.html (<line ranges / functions>)
ADDED: <element ids, functions>
VERIFIED: <command → observed result>
NOTES: <risks / follow-ups>
```
