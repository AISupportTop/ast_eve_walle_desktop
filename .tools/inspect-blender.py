import bpy
import sys
from mathutils import Vector

path = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)

depsgraph = bpy.context.evaluated_depsgraph_get()

def world_bbox(obj):
    if obj.type != 'MESH':
        return None
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    xs = [c.x for c in corners]; ys = [c.y for c in corners]; zs = [c.z for c in corners]
    return (min(xs), max(xs), min(ys), max(ys), min(zs), max(zs))

def walk(obj, depth=0):
    bb = world_bbox(obj)
    extra = ''
    if bb:
        extra = ' bbox x[%.2f,%.2f] y[%.2f,%.2f] z[%.2f,%.2f]' % bb
    print('  ' * depth + '%s [%s]%s' % (obj.name, obj.type, extra))
    for child in obj.children:
        walk(child, depth + 1)

roots = [o for o in bpy.data.objects if o.parent is None]
for r in roots:
    walk(r)

print('--- meshes with hand/arm ---')
for o in bpy.data.objects:
    if o.type == 'MESH' and ('hand' in o.name.lower() or 'arm' in o.name.lower()):
        print(o.name, 'verts', len(o.data.vertices), 'bbox', world_bbox(o))
