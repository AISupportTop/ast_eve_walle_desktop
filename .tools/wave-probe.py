"""Measure the WALL·E arm at candidate shoulder rotations, so Wave is tuned with numbers.

Loads models/wall-e-a.glb, rebases the same arm pivot as rig-anim.py, then sweeps rotation
offsets and reports, for each candidate:
  handZ   highest point of the arm mesh (raise = high)
  toHead  smallest distance from any arm vertex to the head centre (must stay > headR)
  outX    how far the arm reaches sideways, same side as the rest pose
  cross   how far the arm intrudes into the opposite half-space (0 = never crosses the body)

  & '...\\blender.exe' --background --factory-startup --python .tools/wave-probe.py -- models/wall-e-a.glb
"""
import sys
import math

import bpy
from mathutils import Vector, Matrix

src = sys.argv[sys.argv.index('--') + 1]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

ARM_NAMES = ['hand_low.001_wall_e_0', 'hand_low.002_wall_e_0']
HEAD_NAMES = ['eyes_low', 'eyes_low.001']


def world_verts(obj):
    mw = obj.matrix_world
    return [mw @ v.co for v in obj.data.vertices]


def meshes_matching(*needles):
    out = []
    for o in bpy.data.objects:
        if o.type != 'MESH' or not o.data:
            continue
        n = o.name.lower()
        if all(x in n for x in needles):
            out.append(o)
    return out


def bbox(points):
    xs = [p.x for p in points]
    ys = [p.y for p in points]
    zs = [p.z for p in points]
    return Vector((min(xs), min(ys), min(zs))), Vector((max(xs), max(ys), max(zs)))


def rebase(obj):
    vs = world_verts(obj)
    zmax = max(v.z for v in vs)
    band = [v for v in vs if v.z > zmax - 0.45]
    inner = [v for v in band if abs(v.x) < 1.45]
    top = inner or band
    pivot = sum(top, Vector((0, 0, 0))) / len(top)
    obj.rotation_mode = 'XYZ'
    obj.rotation_euler = obj.matrix_basis.to_euler('XYZ')
    mw = obj.matrix_world.copy()
    n_mat = Matrix.Translation(pivot) @ mw.to_3x3().to_4x4()
    obj.data.transform(n_mat.inverted() @ mw)
    obj.data.update()
    obj.parent = None
    obj.matrix_world = n_mat
    return pivot


arm = bpy.data.objects.get(ARM_NAMES[0])
rebase(arm)
base = arm.rotation_euler.copy()

head_pts = []
for o in meshes_matching('eyes'):
    head_pts += world_verts(o)
if not head_pts:
    raise RuntimeError('no eye mesh found — node names changed')
hmin, hmax = bbox(head_pts)
head_c = (hmin + hmax) / 2
head_r = max((hmax - hmin).x, (hmax - hmin).z) / 2
body_meshes = meshes_matching('body')
bmin, bmax = bbox([p for o in body_meshes for p in world_verts(o)]) if body_meshes else (hmin, hmax)
print('HEAD  centre %s  radius %.3f' % ([round(v, 3) for v in head_c], head_r))
print('BODY  z[%.2f..%.2f] x[%.2f..%.2f]' % (bmin.z, bmax.z, bmin.x, bmax.x))
print('REST  euler %s' % [round(v, 3) for v in base])

side = 1.0 if sum(v.x for v in world_verts(arm)) > 0 else -1.0
pivot = arm.matrix_world.translation.copy()

# The grid above showed: rotation about local X lifts the arm in the sagittal plane (in front of
# the face), rotation about local Y swings it sideways. So keep X moderate and sweep Y.
CANDIDATES = [
    ('card-1.30/0.30', -1.30, 0.30, 0.0),
    ('card-1.30/0.50', -1.30, 0.50, 0.0),
    ('card-1.30/0.70', -1.30, 0.70, 0.0),
    ('card-1.30/0.90', -1.30, 0.90, 0.0),
    ('card-1.10/0.45', -1.10, 0.45, 0.0),
    ('card-1.10/0.85', -1.10, 0.85, 0.0),
    ('old  -0.90/0.35', -0.90, 0.35, 0.0),
    ('old  -0.90/-0.35', -0.90, -0.35, 0.0),
]
print('\n candidate        tip(x,y,z)              handZ  toHead  clearance  cross')
for name, dx, dy, dz in CANDIDATES:
    arm.rotation_euler = (base.x + dx, base.y + dy, base.z + dz)
    bpy.context.view_layer.update()
    pts = world_verts(arm)
    tip = max(pts, key=lambda p: (p - pivot).length)
    lo, hi = bbox(pts)
    to_head = min((p - head_c).length for p in pts)
    cross = max(0.0, (-side * min(p.x for p in pts) - 0.10))
    print(' %-16s (%5.2f,%5.2f,%5.2f)  %5.3f  %5.3f   %+6.3f  %5.3f'
          % (name, tip.x, tip.y, tip.z, hi.z, to_head, to_head - head_r, cross))
arm.rotation_euler = base
