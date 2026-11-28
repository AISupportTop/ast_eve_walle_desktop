# W01 — Bake all three arm clips into `models/wall-e-rigged.glb`

ROLE: worker (Codex). The brain (Cline) owns planning and verification; you own this implementation task.
WORK DIR: `D:\EVE_WALLE`

## Problem
`.tools/rig-anim.py` builds three Blender actions (`Wave`, `PickUp`, `PutDown`) on two pivot empties
(`pivot_R` = `hand_low.001_wall_e_0`, `pivot_L` = `hand_low.002_wall_e_0`), then exports with
`export_animation_mode='ACTIONS'`. The exported `models/wall-e-rigged.glb` contains only ONE of them
(`PutDown`, 2 channels, 2.667 s) plus the original idle `Scene.002` (69 channels, 10.417 s).
Reason: only the last assigned action stays active; the other actions are never pushed to NLA tracks,
so the glTF exporter does not see them. Verified with `node .tools/glb-inspect.mjs`.

## Goal
`models/wall-e-rigged.glb` must contain the original `Scene.002` idle clip **and** `Wave`, `PickUp`,
`PutDown`, each animating both `pivot_L` and `pivot_R`.

## Hard constraints
- Edit only `.tools/rig-anim.py`; regenerate only `models/wall-e-rigged.glb`.
- Do NOT modify `viewer.html`, `server.js`, `skins.json`, `expressions.json`, `docs/`, `worker/`, or any other `.glb`.
- Blender executable: `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`.
- Headless only (`--background`), no addons, no GUI.
- Every clip must start and end at the rest pose (first frame == last frame) so the viewer can cross-fade safely.
- Keep the pivot parenting logic unchanged (pivots are named `pivot_L` / `pivot_R` in the GLB).

## Implementation hints (verify, do not trust blindly)
- Blender's glTF exporter exports the active action **plus actions stored in NLA tracks**. Push each action
  down on both empties, e.g.:
  `track = obj.animation_data.nla_tracks.new(); track.name = action.name; track.strips.new(action.name, int(action.frame_range[0]), action)`
  then set `obj.animation_data.action = None` before the next action so the strip owns the keys.
- Use `export_animation_mode='ACTIONS'` and `export_animations=True`; enable NLA strip export if Blender 5.3
  exposes it (`export_nla_strips=True`) — if a keyword does not exist, drop it instead of failing.
- Clip lengths at 24 fps: `Wave` 48 f (2.0 s), `PickUp` 64 f (2.667 s), `PutDown` 64 f (2.667 s).
- Keep `print()` diagnostics so the Blender log is reviewable.

## Run + verify (report these exact commands and their real output)
1. `& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup --python .tools/rig-anim.py -- models/wall-e-a.glb models/wall-e-rigged.glb`
2. `node .tools/glb-inspect.mjs models/wall-e-rigged.glb`

## Definition of done
- [ ] glb-inspect lists `Scene.002` (69 channels, 10.417 s) and `Wave`, `PickUp`, `PutDown`
      (2 channels each, ~2.0 / ~2.67 / ~2.67 s), all arm-clip targets being `pivot_L`, `pivot_R`.
- [ ] File parses, ~16–17 MB, 40,158 triangles, 0 skins.
- [ ] No other file in the repo is modified.

## Report format (final message)
```
STATUS: done|blocked
CHANGED: <files>
VERIFIED: <command → observed result>
NOTES: <risks / follow-ups for the brain>
```
