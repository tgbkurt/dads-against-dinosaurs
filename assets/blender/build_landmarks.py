"""Builds the Phase 1 landmarks as low-poly flat-colour meshes.

    blender --background --factory-startup --python assets/blender/build_landmarks.py

Writes <name>.blend next to this file and public/models/<name>.glb.
1 unit = 1 metre, origin at ground level under the footprint centroid.
Blender x = east, y = north (the glTF export turns this into three.js x = east, z = south).
Footprints come from footprints-*.json, written by scripts/vancouver/build.mjs.
"""
import json
import math
import os

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "public", "models")
os.makedirs(OUT, exist_ok=True)


def footprint(hood, lid):
    with open(os.path.join(HERE, f"footprints-{hood}.json"), encoding="utf-8") as fh:
        entry = next(e for e in json.load(fh) if e["id"] == lid)
    # data is [x, z-south]; Blender wants y-north
    pts = [(x, -z) for x, z in (entry["footprint"] or [])]
    return entry, pts


def mat(name, hex_color, rough=0.85, emit=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    rgb = [int(hex_color[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*lin, 1)
    bsdf.inputs["Roughness"].default_value = rough
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*lin, 1)
        bsdf.inputs["Emission Strength"].default_value = emit
    m.diffuse_color = (*lin, 1)
    return m


def mesh(name, verts, faces, material):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(material)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def signed_area(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


def prism(name, pts, z0, z1, material):
    pts = list(pts) if signed_area(pts) > 0 else list(reversed(pts))
    n = len(pts)
    verts = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    faces = [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    faces.append(tuple(range(n, 2 * n)))
    return mesh(name, verts, faces, material)


def offset(pts, d):
    """Grow a footprint outwards by d metres (mitred, clamped for sharp corners)."""
    pts = list(pts) if signed_area(pts) > 0 else list(reversed(pts))
    out = []
    n = len(pts)
    for i in range(n):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        e1, e2 = (p1 - p0).normalized(), (p2 - p1).normalized()
        n1, n2 = Vector((e1.y, -e1.x)), Vector((e2.y, -e2.x))
        m = n1 + n2
        m = m.normalized() if m.length > 1e-6 else n1
        out.append(tuple(p1 + m * min(d / max(m.dot(n1), 0.35), d * 2.5)))
    return out


def box(name, cx, cy, z0, sx, sy, sz, material, angle=0.0):
    c, s = math.cos(angle), math.sin(angle)
    pts = [(cx + c * x - s * y, cy + s * x + c * y)
           for x, y in ((-sx / 2, -sy / 2), (sx / 2, -sy / 2), (sx / 2, sy / 2), (-sx / 2, sy / 2))]
    return prism(name, pts, z0, z0 + sz, material)


def frustum(name, z0, z1, r0, r1, sides, material, cx=0.0, cy=0.0, turn=math.pi / 4):
    verts = []
    for r, z in ((r0, z0), (r1, z1)):
        verts += [(cx + r * math.cos(turn + i * 2 * math.pi / sides), cy + r * math.sin(turn + i * 2 * math.pi / sides), z)
                  for i in range(sides)]
    faces = [(i, (i + 1) % sides, (i + 1) % sides + sides, i + sides) for i in range(sides)]
    faces.append(tuple(range(sides, 2 * sides)))
    return mesh(name, verts, faces, material)


def finish(name):
    """One mesh per material keeps the draw calls low, then save and export."""
    groups = {}
    for ob in list(bpy.context.scene.collection.objects):
        groups.setdefault(ob.data.materials[0].name, []).append(ob)
    for mat_name, obs in groups.items():
        bpy.ops.object.select_all(action="DESELECT")
        for ob in obs:
            ob.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]
        if len(obs) > 1:
            bpy.ops.object.join()
        obs[0].name = f"{name}_{mat_name}"
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, f"{name}.blend"))
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f"{name}.glb"), export_format="GLB",
                              export_yup=True, export_texcoords=False, export_apply=True)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------------------------------------------------------------- steam clock
def steam_clock():
    clear()
    stone = mat("stone", "a9a39a")
    bronze = mat("bronze", "4d5a52", 0.55)
    gold = mat("gold", "e3b451", 0.4)
    face = mat("face", "fdf6e3", 0.6, 0.35)
    black = mat("black", "262a2e")
    glass = mat("glass", "a9d8dc", 0.2)

    frustum("plinth", 0.0, 0.25, 1.15, 1.1, 4, stone)
    frustum("base", 0.25, 1.1, 0.85, 0.68, 4, bronze)
    frustum("band", 1.1, 1.22, 0.78, 0.78, 4, gold)
    frustum("glass", 1.22, 2.55, 0.52, 0.52, 4, glass)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        box("post", 0.52 * math.cos(a), 0.52 * math.sin(a), 1.22, 0.11, 0.11, 1.35, bronze, a)
    box("engine", 0, 0, 1.22, 0.22, 0.22, 1.1, gold)
    frustum("neck", 2.55, 3.0, 0.55, 0.85, 4, bronze)
    box("head", 0, 0, 3.0, 1.3, 1.3, 1.15, bronze)
    for i in range(4):
        a = i * math.pi / 2
        dx, dy = math.cos(a), math.sin(a)
        # dial: a ring, a face and two hands, standing on each side of the head
        for r, depth, m in ((0.55, 0.66, gold), (0.47, 0.675, face)):
            verts = []
            for k in range(16):
                t = k * math.pi / 8
                u, v = r * math.cos(t), r * math.sin(t)
                verts.append((dx * depth - dy * u, dy * depth + dx * u, 3.575 + v))
            mesh("dial", verts, [tuple(range(16))], m)
        box("hand_h", dx * 0.69, dy * 0.69, 3.55, 0.02, 0.05, 0.27, black, a)
        box("hand_m", dx * 0.69 - dy * 0.17, dy * 0.69 + dx * 0.17, 3.55, 0.02, 0.38, 0.045, black, a)
    frustum("cornice", 4.15, 4.3, 1.05, 1.05, 4, gold)
    frustum("roof", 4.3, 4.95, 0.95, 0.25, 4, bronze)
    frustum("chimney", 4.95, 5.35, 0.13, 0.11, 8, gold)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        frustum("whistle", 4.3, 4.85, 0.09, 0.07, 8, gold, 0.68 * math.cos(a), 0.68 * math.sin(a))
    finish("gastown-steam-clock")


# ---------------------------------------------------------------- Hotel Europe
def hotel_europe():
    clear()
    _, pts = footprint("gastown", "hotel-europe")
    clean = [pts[0]]
    for p in pts[1:]:
        if (Vector(p) - Vector(clean[-1])).length > 1.8:
            clean.append(p)
    pts = clean
    base = mat("base_stone", "8d7f78")
    brick = mat("cream_brick", "f2d9a6")
    trim = mat("trim", "fff6e6")
    cornice = mat("cornice", "a9554a")
    glass = mat("shopfront", "4f6d7a", 0.3)
    roof = mat("roof", "9d9690")

    prism("plinth", offset(pts, 0.15), 0.0, 0.7, base)
    prism("shopfront", pts, 0.7, 3.8, glass)
    prism("ground_band", offset(pts, 0.55), 3.8, 4.7, trim)
    prism("shaft", pts, 4.7, 18.2, brick)
    for z in (8.2, 15.0):
        prism("string_course", offset(pts, 0.35), z, z + 0.35, trim)
    prism("frieze", offset(pts, 0.2), 18.2, 19.6, trim)
    prism("cornice_low", offset(pts, 0.8), 19.6, 20.1, cornice)
    prism("cornice_top", offset(pts, 1.5), 20.1, 20.9, cornice)
    prism("parapet", offset(pts, 0.2), 20.9, 22.0, brick)
    prism("roof", offset(pts, -0.6), 22.0, 22.4, roof)
    # piers give the flatiron its vertical rhythm without drawing windows
    ring = pts if signed_area(pts) > 0 else list(reversed(pts))
    for a, b in zip(ring, ring[1:] + ring[:1]):
        a, b = Vector(a), Vector(b)
        length = (b - a).length
        if length < 8:
            continue
        d = (b - a).normalized()
        count = int(length // 6)
        for i in range(count + 1):
            p = a + d * (length * (i + 0.0) / max(count, 1))
            box("pier", p.x, p.y, 0.7, 0.8, 0.55, 17.5, trim if i in (0, count) else brick, math.atan2(d.y, d.x))
    box("penthouse", 13.0, 2.0, 22.0, 8.0, 7.0, 2.6, brick)
    finish("hotel-europe")


# ---------------------------------------------------------------- community centre
def community_centre():
    clear()
    entry, pts = footprint("trout-lake", "trout-lake-cc")
    wall = mat("wall", "e8ddc8")
    plinth = mat("plinth", "9c8f85")
    wood = mat("cedar", "c98d5a")
    glass = mat("glazing", "6fa9b8", 0.25)
    rink_roof = mat("rink_roof", "f4f7f8", 0.45)
    rink_trim = mat("rink_trim", "2f8f95", 0.5)
    flat = mat("flat_roof", "ded6c6")

    prism("plinth", offset(pts, 0.3), 0.0, 0.8, plinth)
    prism("walls", pts, 0.8, 6.6, wall)
    prism("eaves", offset(pts, 0.9), 6.6, 7.2, wood)
    prism("roof_deck", offset(pts, -0.6), 7.2, 7.35, flat)

    def rel(x, z):  # neighbourhood metres -> model space
        return Vector((x - entry["x"], -(z - entry["z"])))

    # community wing: a raised cedar hall with a glazed front facing the lake (east)
    c = rel(-228, 66)
    box("hall", c.x, c.y, 7.2, 24, 30, 3.6, wood, math.radians(-4))
    box("hall_glass", c.x + 12.2, c.y - 0.9, 7.8, 0.4, 26, 2.4, glass, math.radians(-4))
    box("hall_roof", c.x + 1.0, c.y, 10.8, 29, 33, 0.6, flat, math.radians(-4))
    g = rel(-208, 94)
    box("entry_glass", g.x, g.y, 0.8, 14, 8, 5.0, glass)
    box("entry_canopy", g.x + 1.0, g.y, 5.8, 17, 11, 0.55, wood)

    # ice rink: long barrel-vault roof over the south hall
    centre = rel(-221, 146)
    axis = Vector((-0.36, -0.933)).normalized()  # runs south-south-west
    side = Vector((-axis.y, axis.x))
    length, width, eave, rise, seg = 60.0, 40.0, 9.2, 7.0, 12
    box("rink_walls", centre.x, centre.y, 0.8, length - 3, width - 3, eave - 0.8, wall, math.atan2(axis.y, axis.x))
    box("rink_windows", centre.x, centre.y, 6.2, length - 2.6, width - 2.6, 1.6, glass, math.atan2(axis.y, axis.x))
    profile = []
    for i in range(seg + 1):
        t = -1 + 2 * i / seg
        profile.append((t * width / 2, eave + rise * math.cos(t * math.pi / 2) ** 0.75 if abs(t) < 1 else eave))

    def at(a, u, z):
        p = centre + axis * a + side * u
        return (p.x, p.y, z)

    half = length / 2
    for a0, a1, m, lift in ((-half, half, rink_roof, 0.0),):
        verts = [at(a, u, z + lift) for a in (a0, a1) for u, z in profile]
        n = len(profile)
        mesh("vault", verts, [(i, i + 1, i + 1 + n, i + n) for i in range(seg)], m)
    for a in (-half, -half / 3, half / 3, half):  # teal arch ribs
        verts = [at(a + d, u, z + 0.35) for d in (-0.7, 0.7) for u, z in profile]
        n = len(profile)
        mesh("rib", verts, [(i, i + 1, i + 1 + n, i + n) for i in range(seg)], rink_trim)
    for a in (-half + 0.8, half - 0.8):  # gable ends
        verts = [at(a, u, z) for u, z in profile]
        mesh("gable", verts, [tuple(range(len(verts)))], glass)
    finish("trout-lake-community-centre")


steam_clock()
hotel_europe()
community_centre()
print("LANDMARKS DONE")
