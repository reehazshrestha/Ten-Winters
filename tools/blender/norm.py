# blender -b --factory-startup --python norm.py -- in.glb out.blend grid.png
# Turns the model to face -Y, 1.78 m tall (body, not spear/antlers: pass height factor), feet on the floor.
import bpy, sys, math, mathutils
from mathutils import Vector, Matrix
src, out, png, body = sys.argv[sys.argv.index("--")+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ms = [o for o in bpy.context.scene.objects if o.type == "MESH"]
bpy.context.view_layer.objects.active = ms[0]
for o in ms: o.select_set(True)
if len(ms) > 1: bpy.ops.object.join()
o = bpy.context.view_layer.objects.active
o.parent = None if o.parent is None else o.parent
mw = o.matrix_world.copy(); o.parent = None; o.data.transform(Matrix.Rotation(-math.pi/2, 4, "Z") @ mw); o.matrix_world = Matrix()
for e in [e for e in bpy.context.scene.objects if e is not o]: bpy.data.objects.remove(e)
co = [v.co for v in o.data.vertices]
zmin = min(c.z for c in co); zmax = max(c.z for c in co)
k = 1.78 / ((zmax - zmin) * float(body))
feet = [c for c in co if c.z < zmin + 0.04*(zmax-zmin) and abs(c.x) < 0.3]
cx = (min(c.x for c in feet)+max(c.x for c in feet))/2; cy = sum(c.y for c in feet)/len(feet)
o.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation((-cx, -cy, -zmin)))
bm = __import__("bmesh").new(); bm.from_mesh(o.data)
__import__("bmesh").ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(o.data); bm.free()
bpy.ops.wm.save_as_mainfile(filepath=out)
sc = bpy.context.scene; sc.render.engine = "BLENDER_WORKBENCH"; sc.display.shading.light = "STUDIO"; sc.display.shading.color_type = "TEXTURE"
sc.render.resolution_x = 1800; sc.render.resolution_y = 1100
cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = 3.6
c = bpy.data.objects.new("c", cam); sc.collection.objects.link(c); sc.camera = c
c.location = (0.9, -8, 1.05); c.rotation_euler = (math.pi/2, 0, 0)
# side copy (seen from the model's left, +X: its front points to screen left)
d = o.copy(); d.data = o.data.copy(); sc.collection.objects.link(d); d.data.transform(Matrix.Rotation(-math.pi/2, 4, "Z")); d.location.x = 1.8
def line(a, b, col, r=0.0015):
    cu = bpy.data.curves.new("l", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r
    s = cu.splines.new("POLY"); s.points.add(1); s.points[0].co = (*a, 1); s.points[1].co = (*b, 1)
    m = bpy.data.materials.new("m"); m.diffuse_color = col; cu.materials.append(m)
    ob = bpy.data.objects.new("l", cu); sc.collection.objects.link(ob)
def text(t, at):
    cu = bpy.data.curves.new("t", "FONT"); cu.body = t; cu.size = 0.05
    m = bpy.data.materials.new("m"); m.diffuse_color = (0,0,0,1); cu.materials.append(m)
    ob = bpy.data.objects.new("t", cu); sc.collection.objects.link(ob); ob.location = at; ob.rotation_euler = (math.pi/2, 0, 0)
for i in range(0, 21):
    z = i/10; line((-0.8, -1, z), (2.6, -1, z), (0.2,0.4,1,1) if i%5 else (1,0,0,1)); text(f"{z:.1f}", (-0.88, -1, z-0.012))
for i in range(-7, 8):
    x = i/10; line((x, -1, 0), (x, -1, 2.0), (0.2,0.7,0.2,1) if i else (1,0,0,1)); text(f"{x:.1f}", (x-0.03, -1, -0.07))
    line((1.8+x, -1, 0), (1.8+x, -1, 2.0), (0.7,0.5,0.1,1) if i else (1,0,0,1)); text(f"{x:.1f}", (1.8+x-0.03, -1, -0.07))
sc.display.shading.color_type = "TEXTURE"
sc.render.filepath = png; bpy.ops.render.render(write_still=True)
