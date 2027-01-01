# blender -b --factory-startup --python prep.py -- in.glb out.glb preview.png tris tex
import bpy, sys, math, mathutils
src, out, png, tris, tex = sys.argv[sys.argv.index("--")+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
# Weld first: the download is split along every texture seam, and decimating it split opens cracks.
import bmesh
for o in meshes:
    bm = bmesh.new(); bm.from_mesh(o.data)
    size = max(o.dimensions)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=size * 2e-5)
    bm.to_mesh(o.data); bm.free()
total = sum(len(o.data.loop_triangles) if o.data.calc_loop_triangles() is None else 0 for o in meshes)
for o in meshes:
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new("d", "DECIMATE"); m.ratio = min(1.0, float(tris) / total)
    bpy.ops.object.modifier_apply(modifier=m.name)
for img in bpy.data.images:
    if img.size[0] > int(tex): img.scale(int(tex), int(tex)); img.pack()
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_image_format="AUTO")
pts = [o.matrix_world @ mathutils.Vector(c) for o in meshes for c in o.bound_box]
lo = mathutils.Vector([min(p[i] for p in pts) for i in range(3)]); hi = mathutils.Vector([max(p[i] for p in pts) for i in range(3)])
c = (lo+hi)/2; size = max(hi-lo)
sc = bpy.context.scene; sc.render.engine = "BLENDER_WORKBENCH"
sc.display.shading.light = "STUDIO"; sc.display.shading.color_type = "TEXTURE"
sc.render.resolution_x = 1200; sc.render.resolution_y = 500
cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = size*3.6
co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
# three copies: front, side, back
base = list(meshes)
for k, ang in ((1, math.pi/2), (2, math.pi)):
    for o in base:
        d = o.copy(); sc.collection.objects.link(d)
        d.matrix_world = mathutils.Matrix.Translation((k*size*1.2, 0, 0)) @ mathutils.Matrix.Translation(c) @ mathutils.Matrix.Rotation(ang, 4, "Z") @ mathutils.Matrix.Translation(-c) @ o.matrix_world
co.location = (c.x + size*1.2, c.y - size*6, c.z); co.rotation_euler = (math.pi/2, 0, 0)
sc.render.filepath = png; bpy.ops.render.render(write_still=True)
