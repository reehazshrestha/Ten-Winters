# A character already rigged by Tripo (humanoid joint names) -> this game's Mixamo-named rig, keeping
# its own joint places and skin weights.
#   blender -b --factory-startup --python tools/blender/from_rig.py -- rigged.glb out.glb
import bpy, bmesh, math, sys
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1:]
src, out, who = args[0], args[1], args[2]  # who: player | onikage
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
old = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
body = max((o for o in bpy.context.scene.objects if o.type == "MESH" and o.vertex_groups), key=lambda o: len(o.data.vertices))
heads = {b.name: old.matrix_world @ b.head_local for b in old.data.bones}
parents = {b.name: b.parent.name if b.parent else None for b in old.data.bones}
heads = {n.replace("mixamorig:", ""): p for n, p in heads.items()}
parents = {n.replace("mixamorig:", ""): p.replace("mixamorig:", "") if p else None for n, p in parents.items()}
for g in body.vertex_groups:
    g.name = g.name.replace("mixamorig:", "")
# Turn him to face -Y: the way the toes point.
foot, toe = next((n, n.replace("Foot", "Toes" if "Left_Toes" in heads else "ToeBase")) for n in ("Left_Foot", "LeftFoot") if n in heads)
ahead = heads[toe] - heads[foot]
turn = Matrix.Rotation(-math.pi / 2 - round(math.atan2(ahead.y, ahead.x) / (math.pi / 2)) * math.pi / 2, 4, "Z")
world = turn @ body.matrix_world
body.parent = None
body.data.transform(world)
body.matrix_world = Matrix()
body.modifiers.clear()
for e in [e for e in bpy.context.scene.objects if e is not body]:
    bpy.data.objects.remove(e)

# 1.78 m to the top of the helmet (antlers stand above it), feet on the floor.
co = [v.co for v in body.data.vertices]
zmin, zmax = min(c.z for c in co), max(c.z for c in co)
k = 1.78 / ((zmax - zmin) * (0.93 if who == "onikage" else 0.95))
feet = [c for c in co if c.z < zmin + 0.04 * (zmax - zmin)]
cx = (min(c.x for c in feet) + max(c.x for c in feet)) / 2
cy = sum(c.y for c in feet) / len(feet)
place = Matrix.Scale(k, 4) @ Matrix.Translation((-cx, -cy, -zmin))
body.data.transform(place)
heads = {n: place @ turn @ p for n, p in heads.items()}

bm = bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=3e-5)  # split along texture seams
bm.to_mesh(body.data); bm.free()

# The great sword he holds is part of the mesh: cut it away, the game gives him one.
# (Pommel, guard and tip, read off a front view of the final boss.)
SWORD = [Vector((0.81, 0, 1.58)), Vector((0.724, 0, 1.18)), Vector((0.41, 0, 0.024))]

def on_sword(co):
    # Preserve the supplied fingers/gauntlet at the grip even when they touch the blade.
    hands = [p for n, p in heads.items() if n.endswith("Hand") or n.endswith("_Hand")]
    if any((co - p).length < 0.11 for p in hands): return False
    p = Vector((co.x, 0, co.z))
    if co.x < 0.34 or 1.225 < p.z < 1.38 and p.x < 0.83: return False  # keep the fist
    for a, b in zip(SWORD, SWORD[1:]):
        u = max(0.0, min(1.0, (p - a).dot(b - a) / (b - a).length_squared))
        if (p - a - (b - a) * u).length < (0.15 if 1.11 < p.z < 1.225 else 0.085): return True
    return False

if who == "onikage":
    bm = bmesh.new(); bm.from_mesh(body.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if on_sword(v.co)], context="VERTS")
    bm.to_mesh(body.data); bm.free()

def rename(n):
    side, _, rest = n.partition("_")
    if side not in ("Left", "Right"):
        return {"Chest": "Spine1", "UpperChest": "Spine2"}.get(n, n)
    for finger in ("Thumb", "Index", "Middle", "Ring", "Pinky"):
        if rest.startswith(finger):
            return side + "Hand" + finger + {"Proximal": "1", "Intermediate": "2", "Distal": "3", "DistalEnd": "4"}[rest[len(finger):]]
    return side + {"UpperArm": "Arm", "LowerArm": "ForeArm", "UpperLeg": "UpLeg", "LowerLeg": "Leg", "Toes": "ToeBase", "ToesEnd": "Toe_End"}.get(rest, rest)

# Twist and eye joints are not animated: their skin goes to the joint above.
folded = {"Neck_Twist_A": "Neck", "Left_Eye": "Head", "Right_Eye": "Head"}
for extra, into in folded.items():
    g = body.vertex_groups.get(extra)
    if not g: continue
    target = body.vertex_groups.get(into) or body.vertex_groups.new(name=into)
    for v in body.data.vertices:
        for e in v.groups:
            if e.group == g.index:
                target.add([v.index], e.weight, "ADD")
    body.vertex_groups.remove(g)
    heads.pop(extra)
if parents["Head"] in folded:
    parents["Head"] = folded[parents["Head"]]
for g in body.vertex_groups:
    g.name = rename(g.name)

joints = {rename(n): (p, rename(parents[n]) if parents[n] and parents[n] in heads else None) for n, p in heads.items()}
joints["HeadTop_End"] = (Vector((0, joints["Head"][0].y, 1.78)), "Head")

arm = bpy.data.armatures.new("rig")
rig = bpy.data.objects.new("rig", arm)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for n, (p, _) in joints.items():
    b = arm.edit_bones.new(n)
    kids = [q for m, (q, parent) in joints.items() if parent == n]
    # A bone's turn comes from where it points: where it forks, point it along the chain (as
    # rig_tripo.py does), or the hands end up turned a quarter off.
    onward = {"Hips": "Spine", "Spine2": "Neck", "Head": "HeadTop_End", "LeftHand": "LeftHandMiddle1", "RightHand": "RightHandMiddle1"}.get(n)
    tail = joints[onward][0] if onward in joints else kids[0] if len(kids) == 1 else p + Vector((0, 0, 0.04))
    b.head, b.tail = p, tail if (tail - p).length > 1e-3 else p + Vector((0, 0, 0.02))
for n, (_, parent) in joints.items():
    if parent:
        arm.edit_bones[n].parent = arm.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")
body.parent = rig
body.modifiers.new("skin", "ARMATURE").object = rig

if who == "player":
    # The scabbard is one stiff thing on his belt: skinned to a thigh or a finger it would bend.
    hips = body.vertex_groups["Hips"]
    ends = Vector((0.2, -0.29, 1.10)), Vector((0.39, 0.51, 0.52))  # pommel, chape (front / side view)
    ab = ends[1] - ends[0]
    stiff = []
    for v in body.data.vertices:
        u = max(0.0, min(1.0, (v.co - ends[0]).dot(ab) / ab.length_squared))
        off = v.co - ends[0] - ab * u
        # Seen from the side it is a thin line; its depth across the body is only roughly known.
        if Vector((off.x * 0.4, off.y, off.z)).length < 0.05 and v.co.x > 0.12 and not -0.13 < v.co.y < 0.15:
            stiff.append(v.index)
    for g in body.vertex_groups:
        g.remove(stiff)
    hips.add(stiff, 1.0, "REPLACE")
    print("RIGGED scabbard", len(stiff))

if who == "player":
    # His fists were modelled against his thighs, so the automatic weights let a finger drag the
    # skirt. An arm may only move what is round it; where the two are one surface, part them.
    def along(p, a, b):
        ab = b - a
        u = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
        return (p - a - ab * u).length

    at = lambda n: joints[n][0]
    reach = {side: [(at(side + "Arm"), at(side + "ForeArm"), 0.11), (at(side + "ForeArm"), at(side + "Hand"), 0.085),
                    (at(side + "Hand"), at(side + "HandMiddle3"), 0.075)] for side in ("Left", "Right")}
    group = lambda n: body.vertex_groups.get(n) or body.vertex_groups.new(name=n)
    for n in ("Left", "Right", "Hips", "Spine2"):
        if n in ("Left", "Right"): group(n + "Hand")
        else: group(n)
    names = {g.index: g.name for g in body.vertex_groups}
    index = {n: i for i, n in names.items()}
    armish = {i for i, n in names.items() if n.endswith("Arm") or "Hand" in n}
    shoulders = [at("LeftArm"), at("RightArm")]
    free = lambda co: all((co - q).length > 0.2 for q in shoulders)
    bm = bmesh.new(); bm.from_mesh(body.data)
    deform = bm.verts.layers.deform.active
    for v in bm.verts:
        w = {}
        for g, x in v[deform].items():
            n = names[g]
            for side in ("Left", "Right"):  # a fist is one solid thing
                if n.startswith(side + "Hand"): n = side + "Hand"
            w[n] = w.get(n, 0) + x
        score = {side: min(along(v.co, a, b) / r for a, b, r in reach[side]) for side in ("Left", "Right")}
        if free(v.co):
            inside = min(score, key=score.get)
            for n in list(w):
                side = "Left" if n.startswith("Left") else "Right"
                if n.endswith("Arm") or n.endswith("Hand"):
                    w[n] *= max(0.0, min(1.0, (1.8 - score[side]) / 0.5))
                elif score[inside] < 1.15 and not n.endswith("Shoulder"):
                    w[n] *= max(0.0, min(1.0, (score[inside] - 0.75) / 0.4))
            if sum(w.values()) < 0.05:
                if score[inside] < 1.4: w = {inside + "Hand": 1.0}
                else: w = {"Hips" if v.co.z < at("Spine1").z else "Spine2": 1.0}
        total = sum(w.values()) or 1
        v[deform].clear()
        for n, x in w.items():
            if x > 0.001: v[deform][index[n]] = x / total
    side_of = bm.faces.layers.int.new("arm")
    for f in bm.faces:
        f[side_of] = sum(sum(x for g, x in v[deform].items() if g in armish) for v in f.verts) / len(f.verts) > 0.5
    # Small stray patches go with what surrounds them, or they fly off as chips.
    bm.faces.ensure_lookup_table(); bm.faces.index_update()
    around = lambda f: [g for e in f.edges for g in e.link_faces if g is not f]
    done = set()
    for f in bm.faces:
        if f.index in done: continue
        patch, todo, beside = [f], [f], []
        done.add(f.index)
        while todo:
            for g in around(todo.pop()):
                if g[side_of] != f[side_of]: beside.append(g)
                elif g.index not in done:
                    done.add(g.index); patch.append(g); todo.append(g)
        if len(patch) < 120 and beside:
            for g in patch:
                g[side_of] = 1 - f[side_of]
    cut_tag = bm.edges.layers.int.new("contact_cut")
    seam = [e for e in bm.edges if len(e.link_faces) == 2 and e.link_faces[0][side_of] != e.link_faces[1][side_of]
            and free((e.verts[0].co + e.verts[1].co) / 2)]
    for e in seam: e[cut_tag] = 1
    bmesh.ops.split_edges(bm, edges=seam)
    for v in bm.verts:
        if not v.link_faces or not free(v.co): continue
        mine = max(f[side_of] for f in v.link_faces)
        keep = {g: x for g, x in v[deform].items() if (g in armish) == bool(mine)}
        total = sum(keep.values())
        if total <= 0.02:
            n = min(("Left", "Right"), key=lambda s: (v.co - at(s + "Hand")).length) + "Hand" if mine else "Hips"
            keep, total = {index[n]: 1.0}, 1.0
        v[deform].clear()
        for g, x in keep.items():
            v[deform][g] = x / total
    # Do not discard disconnected fingers or clothing details. Cap only the contact cuts.
    cut_edges = [e for e in bm.edges if e[cut_tag] and e.is_boundary]
    filled = bmesh.ops.holes_fill(bm, edges=cut_edges, sides=0)["faces"] if cut_edges else []
    if filled: bmesh.ops.recalc_face_normals(bm, faces=filled)
    print("RIGGED sealed", len(filled), "caps; retained all components")
    print("RIGGED parted", len(seam))
    bm.to_mesh(body.data); bm.free()

# Keep native image dimensions; final packing restores the exact source texture bytes.
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_animations=False, export_all_influences=False)
print("RIGGED from", src, len(body.data.vertices), "verts")
