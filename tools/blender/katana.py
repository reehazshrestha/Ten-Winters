# The owner's pair of katana -> one model for the hero and one for the bosses, in the game's sword
# frame: grip at the origin, blade along +Y from the guard, cutting edge towards +Z.
#   blender -b --factory-startup --python tools/blender/katana.py -- pairofkatana.glb out_dir
import bpy, bmesh, sys
from mathutils import Vector

src, outdir = sys.argv[sys.argv.index("--") + 1:]
TSUBA = 0.075  # guard above the grip, and blade lengths: skinnedConfig.ts `sword`, which hits use.
SWORDS = {"katana_player": ("lower", 0.95), "katana_boss": ("upper", 1.06)}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
pair = next(o for o in bpy.context.scene.objects if o.type == "MESH")
pair.data.transform(pair.matrix_world); pair.parent = None; pair.matrix_world.identity()
# Keep the supplied image dimensions; packing restores the exact source image bytes.

for name, (which, blade) in SWORDS.items():
    o = pair.copy(); o.data = pair.data.copy(); o.name = name
    bpy.context.scene.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.co.z > 0) != (which == "upper")], context="VERTS")
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)  # weld first, or decimating cracks it
    bm.to_mesh(o.data); bm.free()
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    o.data.calc_loop_triangles()
    m = o.modifiers.new("d", "DECIMATE"); m.ratio = min(1.0, 14000 / len(o.data.loop_triangles))
    bpy.ops.object.modifier_apply(modifier=m.name)

    co = [v.co for v in o.data.vertices]
    pommel, tip = min(c.y for c in co), max(c.y for c in co)
    # The guard is the widest thing in the handle half.
    bins = {}
    for c in co:
        if c.y < (pommel + tip) / 2:
            bins.setdefault(round(c.y, 2), []).append(c)
    wide = {y: max(c.x for c in v) - min(c.x for c in v) + max(c.z for c in v) - min(c.z for c in v) for y, v in bins.items()}
    guard = max(wide, key=wide.get)
    grip = [c for c in co if pommel + 0.03 < c.y < guard - 0.04]
    mid = Vector((sum(c.x for c in grip) / len(grip), 0, sum(c.z for c in grip) / len(grip)))
    handle = guard - pommel
    for v in o.data.vertices:
        c = v.co - mid
        # Lengthwise: the handle keeps its size, the blade stretches to the game's reach.
        y = (c.y - guard) * (blade / (tip - guard) if c.y > guard else 1.0) + TSUBA
        # Source: edge towards -Z. Blender -> glTF turns (x, y, z) into (x, z, -y).
        v.co = Vector((-c.x * 1.1, -(-c.z * 1.1), y))
    print("SWORD", name, "tris", len(o.data.polygons), "handle", round(handle, 3), "blade", round(tip - guard, 3))
    bpy.ops.export_scene.gltf(filepath=f"{outdir}/{name}.glb", export_format="GLB", use_selection=True)
    bpy.data.objects.remove(o)
