"""Builds the story set pieces (castle wall, gatehouse, torii, pines, bamboo, stone lantern).

Run: blender --background --python tools/blender/sets.py
Writes public/assets/sets.glb. Each top-level object is one piece, standing on the ground at the
origin; material names match the game's so its snow and grime shaders pick them up.
"""
import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "assets", "sets.glb")
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)

MATS = {}


def mat(name, color, rough=0.85, metal=0.0):
    if name not in MATS:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*color, 1)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        MATS[name] = m
    return MATS[name]


PLASTER = lambda: mat("plaster", (0.55, 0.53, 0.48), 0.92)
WOOD = lambda: mat("wood_dark", (0.045, 0.028, 0.018), 0.7)
TILE = lambda: mat("kawara", (0.028, 0.032, 0.04), 0.55, 0.15)
STONE = lambda: mat("stone", (0.12, 0.12, 0.13), 0.9)
IRON = lambda: mat("iron", (0.03, 0.03, 0.032), 0.42, 0.9)
RED = lambda: mat("vermilion", (0.36, 0.035, 0.02), 0.6)
NEEDLES = lambda: mat("pine_needles", (0.012, 0.04, 0.028), 0.95)
BAMBOO = lambda: mat("bamboo", (0.075, 0.13, 0.04), 0.6)
LEAVES = lambda: mat("maple_leaves", (0.42, 0.028, 0.012), 0.8)
GLOW = lambda: mat("window", (1.0, 0.45, 0.14), 0.8)


class Piece:
    """Collects parts into one object. Coordinates are Blender's: x along, y depth, z up."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.slots = []

    def _slot(self, m):
        if m not in self.slots:
            self.slots.append(m)
        return self.slots.index(m)

    def add(self, make, m, matrix, bevel=0.0, smooth=False):
        part = bmesh.new()
        make(part)
        if bevel > 0:
            bmesh.ops.bevel(part, geom=list(part.edges), offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
        bmesh.ops.transform(part, matrix=matrix, verts=part.verts)
        slot = self._slot(m)
        for f in part.faces:
            f.material_index = slot
            f.smooth = smooth
        data = bpy.data.meshes.new("part")
        part.to_mesh(data)
        part.free()
        self.bm.from_mesh(data)
        bpy.data.meshes.remove(data)

    def box(self, m, size, at, bevel=0.012, rot=(0, 0, 0)):
        def make(part):
            bmesh.ops.create_cube(part, size=1)
            bmesh.ops.scale(part, vec=size, verts=part.verts)

        self.add(make, m, Matrix.Translation(at) @ _euler(rot), bevel)

    def cyl(self, m, r1, r2, depth, at, segments=12, rot=(0, 0, 0), smooth=True, caps=True):
        def make(part):
            bmesh.ops.create_cone(part, cap_ends=caps, radius1=r1, radius2=r2, depth=depth, segments=segments)

        self.add(make, m, Matrix.Translation(at) @ _euler(rot), 0.0, smooth)

    def rock(self, m, radius, at, squash=(1, 1, 0.6)):
        def make(part):
            bmesh.ops.create_icosphere(part, subdivisions=2, radius=radius)
            for v in part.verts:
                v.co *= 1 + random.uniform(-0.16, 0.16)
            bmesh.ops.scale(part, vec=squash, verts=part.verts)

        self.add(make, m, Matrix.Translation(at), 0.0)

    def finish(self):
        data = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(data)
        self.bm.free()
        for m in self.slots:
            data.materials.append(m)
        obj = bpy.data.objects.new(self.name, data)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def _euler(rot):
    from mathutils import Euler

    return Euler(rot).to_matrix().to_4x4()


def tiled_roof(p, width, depth, z, rise, ridge=True, step=0.26):
    """Two slopes of round tiles running down from a ridge along x."""
    half = depth / 2
    slope = math.atan2(rise, half)
    length = math.hypot(rise, half)
    for side in (-1, 1):
        centre = Vector((0, side * half / 2, z + rise / 2))
        p.box(TILE(), (width, length, 0.05), centre, 0.01, rot=(-side * slope, 0, 0))
        x = -width / 2 + step / 2
        while x < width / 2:
            p.cyl(TILE(), 0.052, 0.052, length + 0.04, (x, centre.y, centre.z + 0.04), 8, rot=(-side * slope + math.pi / 2, 0, 0))
            # The round tile end at the eave.
            p.cyl(TILE(), 0.07, 0.07, 0.03, (x, side * half, z + 0.035), 10, rot=(math.pi / 2, 0, 0))
            x += step
        p.box(WOOD(), (width, 0.09, 0.09), (0, side * (half - 0.08), z - 0.06))
    if ridge:
        p.box(TILE(), (width + 0.08, 0.2, 0.16), (0, 0, z + rise + 0.05), 0.05)
        for x in (-width / 2 - 0.04, width / 2 + 0.04):
            p.box(TILE(), (0.12, 0.3, 0.3), (x, 0, z + rise + 0.1), 0.06)


def wall():
    """Four metres of castle parapet: stone footing, plaster panels between posts, tiled cap."""
    p = Piece("wall")
    x = -2.0
    while x < 2.0:
        w = random.uniform(0.42, 0.66)
        w = min(w, 2.0 - x)
        p.box(STONE(), (w - 0.03, random.uniform(0.5, 0.58), 0.34), (x + w / 2, 0, 0.17), 0.07)
        x += w
    p.box(STONE(), (4.0, 0.46, 0.06), (0, 0, 0.36))
    p.box(PLASTER(), (4.0, 0.26, 1.0), (0, 0, 0.88), 0.0)
    for x in (-2.0, -0.667, 0.667):
        p.box(WOOD(), (0.14, 0.34, 1.04), (x + 0.07, 0, 0.89))
    p.box(WOOD(), (4.0, 0.33, 0.09), (0, 0, 0.62))
    p.box(WOOD(), (4.0, 0.36, 0.11), (0, 0, 1.39))
    # Arrow slits, square and triangle by turns, dark against the plaster.
    for i, x in enumerate((-1.3, 0.05, 1.37)):
        for y in (-0.135, 0.135):
            if i % 2:
                p.cyl(IRON(), 0.11, 0.11, 0.02, (x, y, 1.0), 3, rot=(math.pi / 2, 0, 0), smooth=False)
            else:
                p.box(IRON(), (0.12, 0.02, 0.2), (x, y, 1.0))
    tiled_roof(p, 4.0, 0.82, 1.5, 0.24)
    p.finish()


def gatehouse():
    """The shut gate: two great doors between heavy posts, a plastered upper storey and a roof."""
    p = Piece("gatehouse")
    for side in (-1, 1):
        x = side * 2.55
        p.box(STONE(), (0.86, 0.86, 0.45), (x, 0, 0.22), 0.1)
        p.box(WOOD(), (0.5, 0.55, 3.7), (x, 0, 2.25), 0.04)
        for z in (0.75, 2.2, 3.6):
            p.box(IRON(), (0.56, 0.61, 0.12), (x, 0, z), 0.02)
        # Stone banks running off the posts: a solid core with coursed blocks cut flush to it.
        inner, outer, top = 2.8, 5.5, 3.44
        p.box(STONE(), (outer - inner - 0.04, 0.6, top), (side * (inner + outer) / 2, 0.02, top / 2), 0.0)
        for row in range(9):
            sx = inner
            while sx < outer - 0.01:
                w = random.uniform(0.5, 0.85)
                if outer - sx - w < 0.4:
                    w = outer - sx
                p.box(STONE(), (w - 0.025, random.uniform(0.7, 0.76), 0.362), (side * (sx + w / 2), 0.02, 0.19 + row * 0.382), 0.035)
                sx += w
        p.box(STONE(), (outer - inner + 0.1, 0.86, 0.16), (side * (inner + outer) / 2, 0.02, top + 0.06), 0.03)
    p.box(WOOD(), (5.7, 0.62, 0.5), (0, 0, 4.1), 0.05)
    p.box(WOOD(), (11.2, 0.9, 0.22), (0, 0, 4.46), 0.04)
    for i in range(-10, 11):
        p.box(WOOD(), (0.16, 1.1, 0.14), (i * 0.54, 0, 4.3))
    # Upper storey with barred windows lit from inside.
    p.box(PLASTER(), (9.6, 0.8, 1.35), (0, 0, 5.25), 0.0)
    for x in (-4.8, -2.4, 0, 2.4, 4.8):
        p.box(WOOD(), (0.18, 0.9, 1.4), (x, 0, 5.27))
    for x in (-3.6, -1.2, 1.2, 3.6):
        p.box(GLOW(), (1.2, 0.84, 0.56), (x, 0, 5.32), 0.0)
        for k in range(7):
            p.box(WOOD(), (0.06, 0.92, 0.62), (x - 0.54 + k * 0.18, 0, 5.32), 0.0)
        p.box(WOOD(), (1.36, 0.94, 0.09), (x, 0, 4.99))
        p.box(WOOD(), (1.36, 0.94, 0.09), (x, 0, 5.66))
    tiled_roof(p, 11.0, 2.5, 6.0, 0.95, step=0.3)
    p.finish()

    for name, side in (("door_l", -1), ("door_r", 1)):
        d = Piece(name)
        # Built from the hinge (the object's origin) toward the middle.
        inward = -side
        width = 2.3
        for i in range(6):
            w = width / 6
            d.box(WOOD(), (w - 0.012, 0.2, 3.75), (inward * (i + 0.5) * w, 0, 1.93), 0.018)
        for z in (0.35, 1.3, 2.4, 3.45):
            d.box(IRON(), (width, 0.245, 0.14), (inward * width / 2, 0, z), 0.012)
            for i in range(8):
                for y in (-0.135, 0.135):
                    d.cyl(IRON(), 0.045, 0.02, 0.05, (inward * (0.16 + i * 0.28), y, z), 8, rot=(math.pi / 2, 0, 0))
        for y in (-0.15, 0.15):
            d.cyl(IRON(), 0.13, 0.13, 0.035, (inward * (width - 0.3), y, 1.85), 14, rot=(math.pi / 2, 0, 0))
        obj = d.finish()
        obj.location = (side * 2.3, 0, 0)


def torii():
    p = Piece("torii")
    for side in (-1, 1):
        p.cyl(STONE(), 0.42, 0.36, 0.3, (side * 2.3, 0, 0.15), 16)
        p.cyl(RED(), 0.24, 0.2, 4.6, (side * 2.3, 0, 2.4), 16, rot=(0, -side * 0.035, 0))
        p.cyl(IRON(), 0.27, 0.27, 0.34, (side * 2.3, 0, 0.45), 16)
    p.box(RED(), (5.3, 0.22, 0.26), (0, 0, 3.72), 0.03)
    p.box(RED(), (0.3, 0.2, 0.62), (0, 0, 4.16), 0.02)
    p.box(RED(), (5.9, 0.3, 0.3), (0, 0, 4.6), 0.04)
    p.box(TILE(), (6.3, 0.46, 0.18), (0, 0, 4.86), 0.06)
    for side in (-1, 1):
        p.box(TILE(), (0.7, 0.46, 0.18), (side * 3.35, 0, 4.96), 0.06, rot=(0, -side * 0.32, 0))
    p.finish()


def pine():
    p = Piece("pine")
    p.cyl(WOOD(), 0.24, 0.07, 6.2, (0, 0, 3.1), 9)
    for i in range(9):
        t = i / 8
        z = 1.9 + t * 4.7
        r = (1.85 - 1.5 * t) * random.uniform(0.88, 1.1)

        def make(part, r=r):
            bmesh.ops.create_cone(part, cap_ends=False, radius1=r, radius2=0.04, depth=r * 0.62, segments=17)
            for k, v in enumerate(part.verts):
                if v.co.z < 0:
                    # A ragged, drooping skirt.
                    v.co.xy *= 1.0 if k % 4 < 2 else 0.68
                    v.co.z += random.uniform(-0.12, 0.08)

        p.add(make, NEEDLES(), Matrix.Translation((random.uniform(-0.08, 0.08), random.uniform(-0.08, 0.08), z)) @ _euler((0, 0, random.uniform(0, 6.3))))
    p.finish()


def bamboo():
    p = Piece("bamboo")
    for i in range(11):
        x, y = random.uniform(-0.9, 0.9), random.uniform(-0.7, 0.7)
        h = random.uniform(4.2, 6.6)
        lean = (random.uniform(-0.06, 0.06), random.uniform(-0.06, 0.06), 0)
        axis = _euler(lean)
        r = random.uniform(0.04, 0.062)
        p.cyl(BAMBOO(), r, r * 0.8, h, Vector((x, y, 0)) + axis @ Vector((0, 0, h / 2)), 6, rot=lean, caps=False)
        for k in range(1, int(h / 0.9)):
            p.cyl(BAMBOO(), r * 1.18, r * 1.18, 0.04, Vector((x, y, 0)) + axis @ Vector((0, 0, k * 0.9)), 6, rot=lean, caps=False)
        for k in range(16):
            z = random.uniform(h * 0.55, h)
            a = random.uniform(0, math.tau)
            at = Vector((x, y, 0)) + axis @ Vector((0, 0, z)) + Vector((math.cos(a), math.sin(a), 0)) * 0.24

            def leaf(part):
                vs = [part.verts.new(c) for c in ((-0.24, 0, 0), (0, 0.045, 0.012), (0.24, 0, -0.03), (0, -0.045, 0.012))]
                part.faces.new(vs)

            p.add(leaf, NEEDLES(), Matrix.Translation(at) @ _euler((random.uniform(-0.4, 0.4), random.uniform(0.1, 0.7), a)))
    p.finish()


def lantern():
    p = Piece("toro")
    p.cyl(STONE(), 0.36, 0.3, 0.18, (0, 0, 0.09), 6, smooth=False)
    p.cyl(STONE(), 0.13, 0.11, 0.8, (0, 0, 0.58), 10)
    p.cyl(STONE(), 0.2, 0.3, 0.14, (0, 0, 1.05), 6, smooth=False)
    p.box(GLOW(), (0.24, 0.24, 0.26), (0, 0, 1.25), 0.0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box(STONE(), (0.07, 0.07, 0.28), (sx * 0.14, sy * 0.14, 1.25))
    p.cyl(STONE(), 0.46, 0.1, 0.24, (0, 0, 1.51), 6, smooth=False)
    p.cyl(STONE(), 0.07, 0.02, 0.18, (0, 0, 1.71), 8)
    p.finish()


def maple():
    """A red maple: forking trunk under clouds of five-pointed leaves."""
    p = Piece("maple")
    p.cyl(WOOD(), 0.2, 0.13, 1.8, (0, 0, 0.9), 8)
    crowns = []
    for i in range(6):
        a = i * 1.05 + random.uniform(-0.3, 0.3)
        lean = random.uniform(0.45, 0.85)
        axis = _euler((0, lean, a))
        length = random.uniform(1.3, 1.9)
        p.cyl(WOOD(), 0.09, 0.03, length, Vector((0, 0, 1.7)) + axis @ Vector((0, 0, length / 2)), 6, rot=(0, lean, a), caps=False)
        crowns.append(Vector((0, 0, 1.7)) + axis @ Vector((0, 0, length)))
    crowns.append(Vector((0, 0, 3.5)))

    def leaf(part):
        vs = [part.verts.new((math.cos(k * math.tau / 10) * (0.11 if k % 2 == 0 else 0.045), math.sin(k * math.tau / 10) * (0.11 if k % 2 == 0 else 0.045), 0)) for k in range(10)]
        part.faces.new(vs)

    for c in crowns:
        for _ in range(150):
            d = Vector((random.gauss(0, 0.38), random.gauss(0, 0.38), random.gauss(0, 0.22)))
            p.add(leaf, LEAVES(), Matrix.Translation(c + d) @ _euler((random.uniform(-0.7, 0.7), random.uniform(-0.7, 0.7), random.uniform(0, 6.3))))
    p.finish()


def rock():
    p = Piece("rock")
    p.rock(STONE(), 0.6, (0, 0, 0.18), (1.2, 0.95, 0.7))
    p.rock(STONE(), 0.34, (0.6, 0.3, 0.08), (1, 1, 0.7))
    p.rock(STONE(), 0.22, (-0.55, -0.35, 0.05))
    p.finish()


maple()
rock()
wall()
gatehouse()
torii()
pine()
bamboo()
lantern()

bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True, export_texcoords=True, export_normals=True)
print("wrote", OUT, os.path.getsize(OUT), "bytes")
