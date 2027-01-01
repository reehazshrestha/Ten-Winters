# Rigs an unrigged Tripo character with a Mixamo-named skeleton, weighted by distance to each bone.
#   blender -b --factory-startup --python tools/blender/rig_tripo.py -- normalised.blend out.glb name
# The input already faces -Y with its feet on the floor. Joint positions are read off a gridded
# front / side render, in that render's pixels (front x, row, and side x for depth).
import bpy, sys
from mathutils import Vector

blend, out, who = sys.argv[sys.argv.index("--") + 1:]

def P(px, py, side=1350):
    return Vector(((px - 450) / 500, (side - 1350) / 500, (1074 - py) / 500))

# spine rows: pelvis, spine, spine1, spine2, neck, head, top. Arms: shoulder, elbow, wrist, hand end.
MODELS = {
    "samurai": dict(rows=(560, 520, 465, 400, 325, 290, 180),
        L=dict(arm=[P(545,375), P(580,500,1340), P(500,535,1240), P(450,540,1215)], leg=[P(500,600), P(545,840,1330), P(572,1010,1360), P(590,1055,1280)]),
        R=dict(arm=[P(355,375), P(335,490), P(315,635,1330), P(305,690,1320)], leg=[P(400,600), P(370,840,1330), P(345,1010,1360), P(320,1055,1280)])),
    "first": dict(rows=(560, 510, 445, 370, 265, 220, 80),
        L=dict(arm=[P(555,330), P(625,450), P(625,585,1310), P(625,645,1300)], leg=[P(510,600), P(545,820,1340), P(565,1010,1365), P(590,1055,1280)]),
        R=dict(arm=[P(360,330), P(290,430,1325), P(250,400,1280), P(268,395,1262)], leg=[P(400,600), P(370,820,1340), P(355,1010,1365), P(320,1055,1280)])),
    "second": dict(rows=(560, 510, 450, 385, 300, 260, 160),
        L=dict(arm=[P(560,350), P(620,470,1360), P(575,540,1260), P(545,550,1240)], leg=[P(505,600), P(545,840), P(575,1005,1360), P(600,1055,1285)]),
        R=dict(arm=[P(340,350), P(290,480), P(262,600,1325), P(262,655,1310)], leg=[P(395,600), P(355,840), P(335,1005,1360), P(305,1055,1285)])),
    "finalboss": dict(rows=(560, 510, 450, 385, 305, 265, 170),
        L=dict(arm=[P(545,360), P(610,485), P(618,615,1315), P(615,665,1305)], leg=[P(500,600), P(545,840), P(570,1005,1360), P(590,1055,1285)]),
        R=dict(arm=[P(355,360), P(305,485), P(290,610,1315), P(290,665,1305)], leg=[P(400,600), P(355,840), P(335,1005,1360), P(310,1055,1285)])),
}
M = MODELS[who]
bpy.ops.wm.open_mainfile(filepath=blend)
body = next(o for o in bpy.context.scene.objects if o.type == "MESH")

if who == "first":
    # The guard's spear is part of the mesh: cut it away, he fights with the sword.
    import bmesh
    bm = bmesh.new(); bm.from_mesh(body.data)
    gone = [v for v in bm.verts if (-0.43 < v.co.x < -0.35 and (v.co.z > 1.45 or v.co.z < 1.22))
            or (-0.47 < v.co.x < -0.33 and v.co.z > 1.62) or (v.co.x < -0.36 and v.co.z < 0.7)]
    bmesh.ops.delete(bm, geom=gone, context="VERTS")
    bm.to_mesh(body.data); bm.free()

Z = [(1074 - r) / 500 for r in M["rows"]]
spine = [Vector((0, 0, z)) for z in Z]
joints = {}  # name -> (head, tail, parent)
for i, n in enumerate(["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head"]):
    joints[n] = (spine[i], spine[i + 1], None if i == 0 else ["Hips", "Spine", "Spine1", "Spine2", "Neck"][i - 1])
joints["HeadTop_End"] = (spine[6], spine[6] + Vector((0, 0, 0.05)), "Head")
for side, word, sign in (("L", "Left", 1), ("R", "Right", -1)):
    sh, el, wr, end = M[side]["arm"]
    joints[word + "Shoulder"] = (Vector((sign * 0.05, 0, sh.z + 0.01)), sh, "Spine2")
    joints[word + "Arm"] = (sh, el, word + "Shoulder")
    joints[word + "ForeArm"] = (el, wr, word + "Arm")
    joints[word + "Hand"] = (wr, end, word + "ForeArm")
    # Fists are rigid; the finger joints only tell the game how the hand is turned.
    along = (end - wr).normalized()
    across = Vector((0, -1, 0)) if abs(along.y) < 0.6 else Vector((0, 0, 1))
    across = (across - along * across.dot(along)).normalized()
    knuckle = wr.lerp(end, 0.6)
    for finger, off in (("Thumb", 0.045), ("Index", 0.035), ("Middle", 0.01), ("Ring", -0.012), ("Pinky", -0.035)):
        base = knuckle + across * off
        if finger == "Thumb":
            base = wr.lerp(end, 0.3) + across * off + Vector((-sign * 0.02, 0, 0))
        parent = word + "Hand"
        for k in (1, 2, 3):
            n = f"{word}Hand{finger}{k}"
            joints[n] = (base + along * 0.025 * (k - 1), base + along * 0.025 * k, parent)
            parent = n
    hip, knee, ankle, toe = M[side]["leg"]
    joints[word + "UpLeg"] = (hip, knee, "Hips")
    joints[word + "Leg"] = (knee, ankle, word + "UpLeg")
    joints[word + "Foot"] = (ankle, toe, word + "Leg")
    joints[word + "ToeBase"] = (toe, toe + Vector((0, -0.05, 0)), word + "Foot")
    joints[word + "Toe_End"] = (toe + Vector((0, -0.05, 0)), toe + Vector((0, -0.09, 0)), word + "ToeBase")

arm = bpy.data.armatures.new("rig")
rig = bpy.data.objects.new("rig", arm)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for n, (h, t, parent) in joints.items():
    b = arm.edit_bones.new(n)
    b.head, b.tail = h, t if (t - h).length > 1e-3 else h + Vector((0, 0, 0.02))
    if parent:
        b.parent = arm.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")

# How thick the body is round each bone: a vertex goes to the bone it is deepest inside.
RADIUS = dict(Hips=0.17, Spine=0.17, Spine1=0.18, Spine2=0.19, Neck=0.07, Head=0.15, Shoulder=0.1,
              Arm=0.095, ForeArm=0.075, Hand=0.06, UpLeg=0.12, Leg=0.095, Foot=0.08, ToeBase=0.06)
bones = []
for n, (h, t, _) in joints.items():
    kind = n.replace("Left", "").replace("Right", "")
    if kind in RADIUS:
        bones.append((n, kind, 1 if n.startswith("Left") else -1 if n.startswith("Right") else 0, h, t, RADIUS[kind]))
pelvis, neck, head = Z[0], Z[4], Z[5]
knee_z = M["L"]["leg"][1].z
shoulder_x = M["L"]["arm"][0].x

def dist(p, a, b):
    ab = b - a
    u = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - a - ab * u).length

# The hero was modelled with his left hand resting on his swords, the two welded together. Splitting
# them tears the armour, so that arm stays with the trunk and only the sword arm moves.
STILL = ("LeftArm", "LeftForeArm", "LeftHand") if who == "samurai" else ()

def scores(p):
    near = {}
    for n, kind, side, a, b, r in bones:
        if n in STILL: continue
        if side and p.x * side < -0.04: continue
        if kind in ("UpLeg", "Leg", "Foot", "ToeBase") and p.z > pelvis + 0.02: continue
        if kind == "Head" and p.z < neck - 0.02: continue
        if kind in ("Hips", "Spine", "Spine1", "Spine2") and abs(p.x) > shoulder_x + 0.03: continue
        near[n] = dist(p, a, b) / r
    return near

# Bone heat over the welded surface: weights follow the body instead of straight-line distance, and
# nothing is cut, so nothing can tear open. Fingers only tell the game how the hand is turned.
for b in arm.bones:
    b.use_deform = b.name.replace("Left", "").replace("Right", "") in RADIUS and b.name not in STILL
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True); rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
names = [g.name for g in body.vertex_groups]
heat = [{names[g.group]: g.weight for g in v.groups if g.weight > 0.001} for v in body.data.vertices]
unsolved = sum(not w for w in heat)
print("UNSOLVED", who, unsolved)
if unsolved > len(heat) * 0.05:
    sys.exit("bone heat failed for " + who)

shoulders = [M["L"]["arm"][0], M["R"]["arm"][0]]

def weigh(p, w):
    if p.z > head - 0.03 and abs(p.x) < 0.3:
        return {"Head": 1.0}
    near = scores(p)
    best = min(near.values()) if near else 9
    if best > 2.1 and p.z > 0.35 and p.z < pelvis + 0.25:
        return {"Hips": 1.0}  # swords and whatever else sticks out from the belt
    # An arm resting against the body must not drag the armour it touches.
    arm_near = min([s for n, s in near.items() if "Arm" in n or n.endswith("Hand")] or [9])
    if arm_near > 1.45 and min((p - q).length for q in shoulders) > 0.2:
        w = {n: x for n, x in w.items() if not (n.endswith("Arm") or n.endswith("Hand"))}
    if p.z < pelvis and p.z > knee_z - 0.05 and min([s for n, s in near.items() if "Leg" in n] or [9]) > 1.15:
        # Skirt plates, coat tails: they hang from the belt and give way to the thigh under them.
        k = max(0.0, min(1.0, (pelvis - p.z) / (pelvis - knee_z))) * 0.75
        right = max(0.0, min(1.0, 0.5 - p.x / 0.2))
        return {"Hips": 1 - k, "LeftUpLeg": k * (1 - right), "RightUpLeg": k * right}
    total = sum(w.values())
    if not total:
        return {min(near, key=near.get) if near else "Hips": 1.0}
    return {n: x / total for n, x in w.items()}

weights = [weigh(v.co, w) for v, w in zip(body.data.vertices, heat)]

# Soften the seams between bones along the surface.
links = [[] for _ in weights]
for e in body.data.edges:
    a, b = e.vertices
    links[a].append(b); links[b].append(a)
for _ in range(12):
    new = []
    for i, w in enumerate(weights):
        if not links[i]: new.append(w); continue
        acc = {n: x * 0.5 for n, x in w.items()}
        for j in links[i]:
            for n, x in weights[j].items():
                acc[n] = acc.get(n, 0) + x * 0.5 / len(links[i])
        top = sorted(acc.items(), key=lambda x: -x[1])[:4]
        total = sum(x for _, x in top) or 1
        new.append({n: x / total for n, x in top})
    weights = new

# Hands rest beside the hips and swords: an arm bone may only move what is really round it, fading out
# with distance, and what is inside an arm must not be held back by the trunk. After the smoothing, so
# that it cannot bleed back.
def fence(p, w):
    near = scores(p)
    at_shoulder = min((p - q).length for q in shoulders) <= 0.22
    inside = min([s for n, s in near.items() if n.endswith("ForeArm") or n.endswith("Hand")] or [9])
    # A gauntlet or sleeve nearer its arm than anything else is all arm, however heat shared it out.
    arms = {n: d for n, d in near.items() if n.endswith("Arm") or n.endswith("Hand")}
    other = min([d for n, d in near.items() if n not in arms and not n.endswith("Shoulder")] or [9])
    if arms and not at_shoulder and min(arms.values()) < min(1.7, other):
        top = sorted(((n, max(d, 0.25) ** -7) for n, d in arms.items()), key=lambda x: -x[1])[:3]
        total = sum(x for _, x in top)
        return {n: x / total for n, x in top}
    out = {}
    for n, x in w.items():
        if "Arm" in n or n.endswith("Hand"):
            if not at_shoulder:
                x *= max(0.0, min(1.0, (1.8 - near.get(n, 9)) / 0.5))
        elif inside < 1.1 and not at_shoulder:
            x *= max(0.0, min(1.0, (inside - 0.7) / 0.4))
        if x > 0.001: out[n] = x
    total = sum(out.values())
    if not total:
        return {min(near, key=near.get) if near else "Hips": 1.0}
    return {n: x / total for n, x in out.items()}

weights = [fence(v.co, w) for v, w in zip(body.data.vertices, weights)]

body.vertex_groups.clear()
groups = {n: body.vertex_groups.new(name=n) for n in joints}
for i, w in enumerate(weights):
    for n, x in w.items():
        if x > 0.001: groups[n].add([i], x, "REPLACE")
# A hand fused to a thigh or a sword cannot be fixed by weights: the faces between them are pulled
# out as long bands. Part the surface where arm meets trunk (never at the shoulder) and give each
# side only its own bones.
import bmesh
armish = {g.index for g in body.vertex_groups if g.name.endswith("Arm") or g.name.endswith("Hand")}
bm = bmesh.new(); bm.from_mesh(body.data)
deform = bm.verts.layers.deform.active
side = bm.faces.layers.int.new("arm")
for f in bm.faces:
    f[side] = sum(sum(x for g, x in v[deform].items() if g in armish) for v in f.verts) / len(f.verts) > 0.5
def free(co):
    return all((co - q).length > 0.2 for q in shoulders)
cut_tag = bm.edges.layers.int.new("contact_cut")
seam = [e for e in bm.edges if len(e.link_faces) == 2 and e.link_faces[0][side] != e.link_faces[1][side]
        and free((e.verts[0].co + e.verts[1].co) / 2)]
for e in seam: e[cut_tag] = 1
bmesh.ops.split_edges(bm, edges=seam)
for v in bm.verts:
    if not v.link_faces or not free(v.co): continue
    mine = max(f[side] for f in v.link_faces)
    keep = {g: x for g, x in v[deform].items() if (g in armish) == bool(mine)}
    total = sum(keep.values())
    if total <= 0.02:
        # Nothing of its own side: take the nearest bone that is, so no face straddles the two.
        near = {n: d for n, d in scores(v.co).items() if (n.endswith("Arm") or n.endswith("Hand")) == bool(mine)}
        if not near: continue
        keep, total = {body.vertex_groups[min(near, key=near.get)].index: 1.0}, 1.0
    v[deform].clear()
    for g, x in keep.items():
        v[deform][g] = x / total
# Preserve every original component: small islands can be fingers, laces or armour studs.
# Close intentional arm/body contact cuts so sleeves and gauntlets have a back surface.
cut_edges = [e for e in bm.edges if e[cut_tag] and e.is_boundary]
filled = bmesh.ops.holes_fill(bm, edges=cut_edges, sides=0)["faces"] if cut_edges else []
if filled: bmesh.ops.recalc_face_normals(bm, faces=filled)
print("SEALED", who, len(filled), "caps; retained all components")
print("PARTED", who, len(seam))
bm.to_mesh(body.data); bm.free()

bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_animations=False, export_all_influences=False)
print("RIGGED", who, len(body.data.vertices), "verts")
