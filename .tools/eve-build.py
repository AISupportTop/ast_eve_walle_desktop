"""Build models/eve.glb — a stylised, licence-free EVE, generated from primitives.

Why procedural: every EVE model on Sketchfab is a Disney/Pixar character rip with no usable
licence. Generating the mesh here keeps the repo self-contained, reproducible (one command)
and free of third-party assets.

Run (about 5 s, no GUI):
  & 'C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe' --background --factory-startup \
    --python .tools/eve-build.py -- models/eve.glb

Node tree the viewer drives:
  eve_root            hover bob / whole-body sway
  └ eve_body          head + torso shell
      ├ eve_shell     white ellipsoid
      ├ eve_visor     dark glass oval on the face (-Y in Blender = +Z in glTF = towards camera)
      ├ eve_eye_l/r   emissive cyan ovals (blink = vertical scale)
      ├ eve_arm_l/r   shoulder pivots (empties) → upper arm
      │   └ eve_elbow_l/r (empties) → forearm + hand
      └ eve_shoulder_l/r
  └ eve_thruster      hover ring under the body

Clips: EveHover (loop 4 s), EveWave (one-shot 2 s), EveLook (3 s), EveBlink (1 s).
"""
import sys
import math

import bpy
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['models/eve.glb']
DST = argv[0]

FPS = 24
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS
scene.render.fps_base = 1.0


# ------------------------------------------------------------------ materials
def material(name, base, metal, rough, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    if bsdf is None:
        raise RuntimeError('no Principled BSDF in ' + name)

    def put(key, value):
        sock = bsdf.inputs.get(key)
        if sock is not None:
            sock.default_value = value

    put('Base Color', (*base, 1.0))
    put('Metallic', metal)
    put('Roughness', rough)
    if emit:
        for key in ('Emission Color', 'Emission'):
            sock = bsdf.inputs.get(key)
            if sock is not None:
                sock.default_value = (*emit, 1.0)
                break
        put('Emission Strength', strength)
    return m


WHITE = material('eve_white', (0.93, 0.95, 0.97), 0.10, 0.26)
DARK = material('eve_dark', (0.035, 0.05, 0.07), 0.55, 0.22)
GLASS = material('eve_visor', (0.012, 0.018, 0.026), 0.30, 0.12)
# Emissive strength stays below 1.2: ACES tone mapping blows a stronger cyan out to white.
GLOW = material('eve_glow', (0.010, 0.10, 0.16), 0.0, 0.35, emit=(0.10, 0.72, 1.0), strength=1.1)


# ------------------------------------------------------------------ helpers
def xform(loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    return (Matrix.Translation(Vector(loc))
            @ Matrix.Rotation(rot[2], 4, 'Z')
            @ Matrix.Rotation(rot[1], 4, 'Y')
            @ Matrix.Rotation(rot[0], 4, 'X')
            @ Matrix.Diagonal(Vector(scale).to_4d()))


def empty(name, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    scene.collection.objects.link(e)
    e.empty_display_size = 0.12
    e.parent = parent
    e.matrix_parent_inverse = Matrix.Identity(4)
    e.location = loc
    e.rotation_euler = rot
    return e


def mesh_from(op, name, matrix, mat, parent, smooth=True):
    op()
    obj = bpy.context.object
    obj.name = name
    obj.data.name = name + '_geo'
    obj.data.transform(matrix)            # geometry lives in the PARENT's space
    obj.matrix_world = Matrix.Identity(4)
    obj.parent = parent
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Identity(4)
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = smooth
    return obj


def sphere(name, loc, scale, mat, parent, segments=48, rings=24):
    return mesh_from(lambda: bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segments, ring_count=rings, radius=1.0), name, xform(loc, (0, 0, 0), scale), mat, parent)


def cone(name, loc, r_top, r_bottom, depth, mat, parent, vertices=32):
    return mesh_from(lambda: bpy.ops.mesh.primitive_cone_add(
        vertices=vertices, radius1=r_bottom, radius2=r_top, depth=depth), name, xform(loc), mat, parent)


def cylinder(name, loc, radius, depth, mat, parent, vertices=48):
    return mesh_from(lambda: bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices, radius=radius, depth=depth), name, xform(loc), mat, parent)


# ------------------------------------------------------------------- skeleton
root = empty('eve_root')                                  # hover bob + sway
body = empty('eve_body', root, loc=(0, 0, 1.02))           # head/torso pivot

sphere('eve_shell', (0, 0, 0), (0.52, 0.50, 0.67), WHITE, body)
sphere('eve_visor', (0, -0.345, 0.21), (0.375, 0.20, 0.235), GLASS, body, segments=40, rings=20)
eye_l = sphere('eve_eye_l', (0.145, -0.485, 0.225), (0.088, 0.062, 0.115), GLOW, body, segments=32, rings=16)
eye_r = sphere('eve_eye_r', (-0.145, -0.485, 0.225), (0.088, 0.062, 0.115), GLOW, body, segments=32, rings=16)

ARMS = [('l', 1.0), ('r', -1.0)]        # side letter, world X sign
arm_pivots, elbows = {}, {}
for side, sx in ARMS:
    shoulder = (0.462 * sx, 0.0, 0.235)
    sphere('eve_shoulder_' + side, shoulder, (0.062, 0.062, 0.062), WHITE, body, segments=24, rings=12)
    # Rest pose: the arm hangs down (-Z) tilted slightly outwards -> rotate about Y by -0.12*sx.
    pivot = empty('eve_arm_' + side, body, loc=shoulder, rot=(0.0, -0.12 * sx, 0.0))
    cone('eve_upperarm_' + side, (0, 0, -0.165), 0.050, 0.042, 0.33, WHITE, pivot)
    elbow = empty('eve_elbow_' + side, pivot, loc=(0, 0, -0.33))
    sphere('eve_elbowcap_' + side, (0, 0, 0), (0.055, 0.055, 0.055), DARK, elbow, segments=24, rings=12)
    cone('eve_forearm_' + side, (0, 0, -0.14), 0.044, 0.035, 0.28, WHITE, elbow)
    sphere('eve_hand_' + side, (0, 0, -0.30), (0.050, 0.044, 0.085), WHITE, elbow, segments=28, rings=14)
    arm_pivots[side] = pivot
    elbows[side] = elbow

cylinder('eve_thruster', (0, 0, 0.315), 0.28, 0.085, DARK, root)
cylinder('eve_hoverglow', (0, 0, 0.268), 0.235, 0.020, GLOW, root)

print('NODES', sorted(o.name for o in bpy.data.objects))


# ---------------------------------------------------------------- animation
REST_ROOT = (0.0, 0.0, 0.0)
REST_ARM = {'l': (0.0, -0.12, 0.0), 'r': (0.0, 0.12, 0.0)}
REST_ELBOW = (0.0, 0.0, 0.0)


def new_action(name, frames, objects):
    """One action per clip; Blender 5.x needs a separate slot for each animated object."""
    act = bpy.data.actions.new(name)
    act.use_frame_range = True
    act.frame_start = 0
    act.frame_end = frames
    for obj in objects:
        obj.animation_data_create()
        obj.animation_data.action = act
        obj.animation_data.action_slot = act.slots.new(id_type='OBJECT', name=obj.name)
    return act


def key_rot(obj, frame, rot):
    obj.rotation_mode = 'XYZ'
    obj.rotation_euler = rot
    obj.keyframe_insert('rotation_euler', frame=frame)


def key_loc(obj, frame, loc):
    obj.location = loc
    obj.keyframe_insert('location', frame=frame)


def key_scale(obj, frame, scale):
    obj.scale = scale
    obj.keyframe_insert('scale', frame=frame)


def push_action(act, objects):
    for obj in objects:
        data = obj.animation_data
        slot = data.action_slot
        track = data.nla_tracks.new()
        track.name = act.name
        strip = track.strips.new(act.name, int(act.frame_range[0]), act)
        strip.action_slot = slot
        strip.extrapolation = 'NOTHING'
        data.action = None
    print('ACTION', act.name, 'frames', tuple(act.frame_range),
          'seconds', round((act.frame_end - act.frame_start) / FPS, 3),
          'objects', [o.name for o in objects])



# EveHover — 4 s loop; first and last keys match so the loop does not pop.
hover_objs = [root, body, arm_pivots['l'], arm_pivots['r']]
act = new_action('EveHover', 96, hover_objs)
for f, z, tilt, arm in ((0, 0.0, 0.0, 0.0), (24, 0.060, 0.02, 0.07),
                        (48, 0.006, 0.0, 0.0), (72, 0.044, -0.02, -0.05), (96, 0.0, 0.0, 0.0)):
    phase = f / 96 * math.pi * 2
    key_loc(root, f, (0.0, 0.0, z))
    key_rot(root, f, (0.0, 0.0, tilt))
    key_rot(body, f, (0.012 * math.sin(phase), 0.015 * math.cos(phase), 0.0))
    key_rot(arm_pivots['l'], f, (0.0, -0.12 - arm, 0.0))
    key_rot(arm_pivots['r'], f, (0.0, 0.12 + arm, 0.0))
push_action(act, hover_objs)

# EveWave — 2 s one-shot: the +X arm lifts outwards and waves; every channel returns to rest.
wave_objs = [root, body, arm_pivots['l'], elbows['l'], arm_pivots['r'], elbows['r']]
act = new_action('EveWave', 48, wave_objs)
for f, z in ((0, 0.0), (12, 0.035), (36, 0.035), (48, 0.0)):
    key_loc(root, f, (0.0, 0.0, z))
for f, roll in ((0, 0.0), (12, -0.05), (36, -0.05), (48, 0.0)):
    key_rot(root, f, (0.0, 0.0, roll))
for f, tilt in ((0, 0.0), (10, -0.07), (36, -0.07), (48, 0.0)):
    key_rot(body, f, (0.0, 0.0, tilt))
key_rot(arm_pivots['r'], 0, REST_ARM['r'])
key_rot(arm_pivots['r'], 48, REST_ARM['r'])
key_rot(elbows['r'], 0, REST_ELBOW)
key_rot(elbows['r'], 48, REST_ELBOW)
# Raising the arm: -1.95 rad about Y swings a hanging arm up and outwards.
key_rot(arm_pivots['l'], 0, REST_ARM['l'])
key_rot(arm_pivots['l'], 10, (0.0, -1.95, 0.0))
key_rot(arm_pivots['l'], 44, (0.0, -1.95, 0.0))
key_rot(arm_pivots['l'], 48, REST_ARM['l'])
for i, f in enumerate(range(14, 44, 5)):
    key_rot(arm_pivots['l'], f, (0.0, -1.95 + (0.10 if i % 2 == 0 else -0.10), 0.0))
    key_rot(elbows['l'], f, (0.0, 0.30 if i % 2 == 0 else -0.18, 0.0))
key_rot(arm_pivots['l'], 44, (0.0, -1.95, 0.0))
key_rot(elbows['l'], 44, REST_ELBOW)
key_rot(elbows['l'], 0, REST_ELBOW)
key_rot(elbows['l'], 48, REST_ELBOW)
push_action(act, wave_objs)

# EveLook — 3 s: the body turns left, centre, right, centre.
look_objs = [root, body]
act = new_action('EveLook', 72, look_objs)
for f, yaw in ((0, 0.0), (18, 0.38), (36, 0.0), (54, -0.38), (72, 0.0)):
    key_rot(body, f, (0.0, 0.0, yaw))
    key_loc(root, f, (0.0, 0.0, 0.012 * math.sin(f / 72 * math.pi * 2)))
key_rot(root, 0, REST_ROOT)
key_rot(root, 72, REST_ROOT)
push_action(act, look_objs)

# EveBlink — 1 s: both eye ovals squash vertically and spring back.
blink_objs = [eye_l, eye_r]
act = new_action('EveBlink', 24, blink_objs)
for f, s in ((0, 1.0), (8, 0.10), (12, 0.10), (20, 1.0), (24, 1.0)):
    key_scale(eye_l, f, (1.0, 1.0, s))
    key_scale(eye_r, f, (1.0, 1.0, s))
push_action(act, blink_objs)

# leave the scene in the rest pose so the exported node TRS is the neutral stance
for obj in (eye_l, eye_r):
    obj.scale = (1.0, 1.0, 1.0)
for side in ('l', 'r'):
    arm_pivots[side].rotation_euler = REST_ARM[side]
    elbows[side].rotation_euler = REST_ELBOW
body.rotation_euler = (0.0, 0.0, 0.0)
root.location = (0.0, 0.0, 0.0)
root.rotation_euler = (0.0, 0.0, 0.0)

# -------------------------------------------------------------------- export
options = dict(
    filepath=DST,
    export_format='GLB',
    export_animations=True,
    export_animation_mode='ACTIONS',
    export_apply=True,
)
if 'export_nla_strips' in bpy.ops.export_scene.gltf.get_rna_type().properties:
    options['export_nla_strips'] = True
print('EXPORT OPTIONS', options)
bpy.ops.export_scene.gltf(**options)
print('EXPORTED', DST)

