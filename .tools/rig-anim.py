import bpy
import sys
import math
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
src, dst = argv[0], argv[1]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

ARMS = [('hand_low.001_wall_e_0', 1, 'R'), ('hand_low.002_wall_e_0', -1, 'L')]


def world_verts(obj):
    return [obj.matrix_world @ v.co for v in obj.data.vertices]


def make_pivot(obj, side, label):
    """Move the object's origin to the shoulder WITHOUT parenting.

    Blender's glTF exporter writes these objects' world transform as the node transform and
    ignores matrix_parent_inverse, so a parented pivot double-applies the offset and the arms
    float above the body. Instead we rebase the mesh: shift its vertices so the object origin
    sits at the shoulder, keeping every vertex at its original world position.
    """
    vs = world_verts(obj)
    zmax = max(v.z for v in vs)
    band = [v for v in vs if v.z > zmax - 0.45]
    inner = [v for v in band if abs(v.x) < 1.45]
    top = inner or band
    pivot = sum(top, Vector((0, 0, 0))) / len(top)

    # Imported glTF objects are in QUATERNION mode; the script keyframes rotation_euler.
    # Mixed modes make the exporter drop the channels ("Multiple rotation mode detected").
    obj.rotation_mode = 'XYZ'
    obj.rotation_euler = obj.matrix_basis.to_euler('XYZ')

    mw = obj.matrix_world.copy()
    n_mat = Matrix.Translation(pivot) @ mw.to_3x3().to_4x4()   # same rot/scale, origin at pivot
    obj.data.transform(n_mat.inverted() @ mw)                   # vertices keep their world position
    obj.data.update()
    # Unparent: the original empty is animated by Scene.002 around the body centre, and the
    # exporter does not honour matrix_parent_inverse, so keep the arm as a standalone root.
    obj.parent = None
    obj.matrix_world = n_mat

    print('pivot', label, [round(v, 3) for v in pivot], 'obj', obj.name)
    return obj, pivot


pivots = {}
for name, side, label in ARMS:
    obj = bpy.data.objects.get(name)
    if not obj:
        print('MISSING', name)
        continue
    empty, pivot = make_pivot(obj, side, label)
    pivots[label] = empty
    print('pivot', label, [round(v, 3) for v in pivot])

# ---- animation: PickUp / PutDown / Wave ----
scene = bpy.context.scene
scene.render.fps = 24
scene.render.fps_base = 1.0
rest = {label: e.rotation_euler.copy() for label, e in pivots.items()}


def key(e, frame, rot):
    e.rotation_euler = rot
    e.keyframe_insert('rotation_euler', frame=frame)


def new_action(name, frames):
    act = bpy.data.actions.new(name)
    act.use_frame_range = True
    act.frame_start = 0
    act.frame_end = frames
    for label, e in pivots.items():
        e.animation_data_create()
        e.animation_data.action = act
        # Blender 5.x needs a separate slot for each object's keys.
        e.animation_data.action_slot = act.slots.new(id_type='OBJECT', name=e.name)
        # Also key the stationary arm in Wave so every clip targets both pivots.
        key(e, 0, rest[label])
        key(e, frames, rest[label])
    return act


def push_action(act):
    for e in pivots.values():
        data = e.animation_data
        slot = data.action_slot
        track = data.nla_tracks.new()
        track.name = act.name
        strip = track.strips.new(act.name, int(act.frame_range[0]), act)
        strip.action_slot = slot
        strip.extrapolation = 'NOTHING'
        data.action = None
        print('NLA', e.name, track.name, 'slot', slot.identifier,
              'range', strip.frame_start, strip.frame_end)
    print('action', act.name, 'range', tuple(act.frame_range),
          'seconds', (act.frame_end - act.frame_start) / scene.render.fps)


# Wave: right arm lifts up and OUT to the side.
# Measured with .tools/wave-probe.py: rotating the shoulder about local X alone swings the arm in
# the sagittal plane, so the hand ends up at face height in front of the camera (tip y=-2.24) and
# looks like it cuts across the face. Adding +Y rotation moves the same tip out to x=+2.0..+2.7
# while it stays at head height (z 4.1..4.5) and never crosses the body's centre line.
# Do not "simplify" this back to X-only rotation — see docs/HANDOFF.md §6 trap 13.
act = new_action('Wave', 48)
R = pivots.get('R')
if R:
    base = rest['R']
    key(R, 8, (base.x - 1.30, base.y + 0.55, base.z))
    for i, f in enumerate(range(14, 42, 7)):
        key(R, f, (base.x - 1.30, base.y + (0.98 if i % 2 == 0 else 0.52), base.z))
    key(R, 42, (base.x - 1.30, base.y + 0.55, base.z))
    R.rotation_euler = base
push_action(act)

# PickUp: both arms reach down-forward then lift
act2 = new_action('PickUp', 64)
for label, e in pivots.items():
    base = rest[label]
    key(e, 12, (base.x + 0.45, base.y, base.z))     # reach forward/down
    key(e, 26, (base.x + 0.45, base.y, base.z))     # hold at object
    key(e, 40, (base.x - 0.55, base.y, base.z))     # lift
    e.rotation_euler = base
push_action(act2)

# PutDown: reverse
act3 = new_action('PutDown', 64)
for label, e in pivots.items():
    base = rest[label]
    key(e, 14, (base.x - 0.55, base.y, base.z))
    key(e, 34, (base.x + 0.45, base.y, base.z))
    key(e, 48, (base.x + 0.45, base.y, base.z))
    e.rotation_euler = base
push_action(act3)

export_options = dict(
    filepath=dst,
    export_format='GLB',
    export_animations=True,
    export_animation_mode='ACTIONS',
    export_apply=True,
)
if 'export_nla_strips' in bpy.ops.export_scene.gltf.get_rna_type().properties:
    export_options['export_nla_strips'] = True
print('EXPORT OPTIONS', export_options)
bpy.ops.export_scene.gltf(**export_options)
print('EXPORTED', dst)
