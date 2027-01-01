# The owner's Tripo gate -> gatehouse + two swinging doors, 11 m wide.
#   blender -b --factory-startup --python tools/blender/gate.py -- ~/Downloads/gate.glb out.glb
import bpy, bmesh, math, sys
from mathutils import Matrix

src, out = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
o = bpy.context.view_layer.objects.active
world = o.matrix_world.copy(); o.parent = None; o.data.transform(world); o.matrix_world = Matrix()
for e in [e for e in bpy.context.scene.objects if e is not o]: bpy.data.objects.remove(e)

o.data.calc_loop_triangles()
m = o.modifiers.new("d", "DECIMATE"); m.ratio = min(1.0, 90000 / len(o.data.loop_triangles))
bpy.ops.object.modifier_apply(modifier=m.name)
# The model's width runs along Y here: turn it to X, front towards -Y (the game's +Z).
o.data.transform(Matrix.Rotation(-math.pi / 2, 4, "Z"))
co = [v.co for v in o.data.vertices]
lo = [min(c[i] for c in co) for i in range(3)]
hi = [max(c[i] for c in co) for i in range(3)]
k = 11.0 / (hi[0] - lo[0])
o.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
# Keep the supplied image dimensions; packing restores the exact source image bytes.
for mat in o.data.materials: mat.name = "tripo_gate"

# The door leaves: the thin slab filling the middle arch.
ys = sorted(p.center.y for p in o.data.polygons if abs(p.center.x) < 1.2 and 1.0 < p.center.z < 3.0)
door_y = ys[len(ys) // 2]
HALF, TOP = 1.78, 4.45

def take(name, keep):
    d = o.copy(); d.data = o.data.copy(); d.name = name
    bpy.context.scene.collection.objects.link(d)
    bm = bmesh.new(); bm.from_mesh(d.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median())], context="FACES")
    bm.to_mesh(d.data); bm.free()
    return d

def in_door(c): return abs(c.x) < HALF and 0.12 < c.z < TOP and abs(c.y - door_y) < 0.55

frame = take("gatehouse", lambda c: not in_door(c))
for name, side in (("door_l", -1), ("door_r", 1)):
    d = take(name, lambda c, s=side: in_door(c) and c.x * s >= 0)
    hinge = (side * HALF, door_y, 0)
    d.data.transform(Matrix.Translation((-hinge[0], -hinge[1], 0)))
    d.location = hinge
    print("DOOR", name, len(d.data.polygons), "door_y", round(door_y, 2))
bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB")
