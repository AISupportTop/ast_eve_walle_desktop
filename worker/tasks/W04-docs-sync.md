# W04 — Sync documentation with the code that actually exists

ROLE: worker (Codex). Documentation-only task: no code, no assets.
WORK DIR: `D:\EVE_WALLE`

## Context (verified by the brain)
- `wall-e-rigged.glb` is produced by `.tools/rig-anim.py` and contains `Scene.002` + `Wave` + `PickUp` +
  `PutDown`.
- `viewer.html` plays those clips through `AnimationMixer` (W02) and still has the procedural clips
  `idle/look/happy/sad/think/sleep/wave`.
- `ANIMATION-SPEC.md` describes 6 cinematic clips (PickUp 2.6 s, PutDown 2.4 s, Drag&Drop, Point&Click,
  idle, agent-state) — several of which do **not** exist in code yet. This mismatch is the thing to fix.
- `models/wall-e-b.glb` is unused junk (181k triangles, no textures).

## Tasks
1. `ANIMATION-SPEC.md` — add a section **"Trạng thái hiện thực"** immediately after the intro, containing a
   table: `Clip | Có trong GLB? | Có trong viewer? | Ghi chú` covering at least
   `Scene.002` (idle), `Wave`, `PickUp`, `PutDown`, and the spec-only clips
   (Drag&Drop, Point&Click, agent-state). Keep every existing design section intact.
2. `models/README.md` — replace the model table with the current truth:
   `wall-e-keys.glb` (44,348 tris, 11 textures, `Scene.002`), `wall-e-a.glb` (40,158 tris, 3 textures,
   `Scene.002`), `wall-e-rigged.glb` (40,158 tris, 3 textures, `Scene.002` + `Wave` + `PickUp` + `PutDown`),
   `wall-e-b.glb` (181,253 tris, no textures, unused — do not recommend it). Mention
   `npm run inspect` to regenerate the numbers, and remove the sentence claiming only one model/clip exists.
3. Add a short **"Kiểm tra"** section to `models/README.md`:
   `npm run check` (static + HTTP) and `npm run inspect`.

## Hard constraints
- Edit only `ANIMATION-SPEC.md` and `models/README.md`.
- Do **not** touch `viewer.html`, `.tools/*`, `skins.json`, `expressions.json`, `server.js`, `docs/`, `worker/`, or any `.glb`.
- Numbers must match `node .tools/glb-inspect.mjs` output; run it and quote real values.
- Vietnamese prose, same tone as the existing documents.

## Verify (report real output)
1. `node .tools/glb-inspect.mjs` → the numbers you write down.
2. `npm run check` → still fully green (docs must not break the gate).

## Definition of done
- [ ] No statement in either file contradicts the actual GLB contents or the viewer behaviour.
- [ ] Stale absolute paths (`C:\Users\Admin\...`) are gone.
- [ ] `npm run check` green.

## Report format (final message)
```
STATUS: done|blocked
CHANGED: <files + sections>
VERIFIED: <command → observed result>
NOTES: <remaining doc gaps>
```
