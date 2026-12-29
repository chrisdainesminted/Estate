"""Takes the pictures behind the login and loading screens: our own home, in better light than the game has.

    pip install bpy pillow
    python rsps/title/scene.py login|islands|ring|square <out.jpg> [width] [samples]
    python rsps/title/scene.py flight|flight-tall <folder> <width> <samples> [first] [last] [every]   the website's flight home

The islands, bridges, halls, rune ring and portal are the very shapes that rsps/home/ puts in the game (home.mjs writes them
down). What the game brings itself (trees, flowers, the fountain) is modelled here anew, and so is the hooded mage.
No picture or model comes from anywhere else. The login picture has two fire bowls where the game draws its moving flames.
"""
import colorsys
import json
import math
import random
import subprocess
import sys
import tempfile
from pathlib import Path

import bpy
import numpy
from mathutils import Vector, noise
from PIL import Image, ImageFilter

SHOT, OUT = sys.argv[1], sys.argv[2]
WIDTH = int(sys.argv[3]) if len(sys.argv) > 3 else 2178
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 64
FLIGHT = SHOT.startswith("flight")
HEIGHT = round(WIDTH * (2 if SHOT == "flight-tall" else 0.5625 if FLIGHT else 503 / 1089))
#: For each picture: the haze, the light where the clouds end, how bright it is, and then saturation, contrast and glow.
FOG, FAR, EXPOSURE, GRADE = {
    "islands": ((0.85, 0.46, 0.42), (1.0, 0.52, 0.32), -0.12, (1.35, 0.55, 0.35)),
    "ring": ((0.16, 0.075, 0.33), (0.26, 0.10, 0.42), 0.7, (1.3, 0.4, 0.75)),
    "square": ((0.50, 0.30, 0.38), (0.95, 0.52, 0.38), 0.55, (1.3, 0.45, 0.6)),
}["islands" if SHOT == "login" or FLIGHT else SHOT]
VIOLET, GOLD, TEAL = (0.42, 0.06, 1.0), (1.0, 0.55, 0.14), (0.10, 0.75, 0.85)
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
with tempfile.TemporaryDirectory() as folder:
    subprocess.run(["node", Path(__file__).with_name("home.mjs"), f"{folder}/home.json"], check=True)
    HOME = json.loads(Path(folder, "home.json").read_text())


# --- materials -------------------------------------------------------------------------------
def material(name, dark, light, scale=3.0, rough=0.9, bricks=None, glow=None, fog=1.0, bump=0.35):
    """A colour that wanders between two, fading into the evening haze with distance."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out, shader = nodes.new("ShaderNodeOutputMaterial"), nodes.new("ShaderNodeBsdfPrincipled")
    shader.inputs["Roughness"].default_value = rough
    place = nodes.new("ShaderNodeTexCoord")
    cloud = nodes.new("ShaderNodeTexNoise")
    cloud.inputs["Scale"].default_value, cloud.inputs["Detail"].default_value = scale, 6
    links.new(place.outputs["Object"], cloud.inputs["Vector"])
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.32, 0.68
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*dark, 1), (*light, 1)
    links.new(cloud.outputs["Fac"], ramp.inputs["Fac"])
    colour, height = ramp.outputs["Color"], cloud.outputs["Fac"]
    if bricks:
        # Blocks laid on the sides of a thing: the course runs with x + y, the rows with z.
        split, join, add = nodes.new("ShaderNodeSeparateXYZ"), nodes.new("ShaderNodeCombineXYZ"), nodes.new("ShaderNodeMath")
        links.new(place.outputs["Object"], split.inputs[0])
        links.new(split.outputs["X"], add.inputs[0]); links.new(split.outputs["Y"], add.inputs[1])
        links.new(add.outputs[0], join.inputs["X"]); links.new(split.outputs["Z"], join.inputs["Y"])
        wall = nodes.new("ShaderNodeTexBrick")
        wall.inputs["Scale"].default_value = bricks
        wall.inputs["Mortar Size"].default_value = 0.035
        wall.inputs["Color1"].default_value, wall.inputs["Color2"].default_value = (1, 1, 1, 1), (0.62, 0.62, 0.66, 1)
        wall.inputs["Mortar"].default_value = (0.16, 0.15, 0.18, 1)
        links.new(join.outputs[0], wall.inputs["Vector"])
        mix = nodes.new("ShaderNodeMix"); mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
        mix.inputs["Factor"].default_value = 1
        links.new(colour, mix.inputs[6]); links.new(wall.outputs["Color"], mix.inputs[7])
        colour = mix.outputs[2]
        height = wall.outputs["Color"]
    links.new(colour, shader.inputs["Base Color"])
    knock = nodes.new("ShaderNodeBump"); knock.inputs["Strength"].default_value = bump
    knock.inputs["Distance"].default_value = 0.08
    links.new(height, knock.inputs["Height"]); links.new(knock.outputs["Normal"], shader.inputs["Normal"])
    if glow:
        shader.inputs["Emission Color"].default_value = (*glow[0], 1)
        shader.inputs["Emission Strength"].default_value = glow[1]
    haze, far, seen = nodes.new("ShaderNodeEmission"), nodes.new("ShaderNodeMapRange"), nodes.new("ShaderNodeCameraData")
    haze.inputs["Color"].default_value, haze.inputs["Strength"].default_value = (*FOG, 1), 0.55
    far.inputs["From Min"].default_value, far.inputs["From Max"].default_value = 20, 250
    far.inputs["To Max"].default_value = 0.85 * fog
    links.new(seen.outputs["View Z Depth"], far.inputs["Value"])
    blend = nodes.new("ShaderNodeMixShader")
    links.new(far.outputs["Result"], blend.inputs["Fac"])
    links.new(shader.outputs[0], blend.inputs[1]); links.new(haze.outputs[0], blend.inputs[2])
    links.new(blend.outputs[0], out.inputs["Surface"])
    return mat


def glow(name, colour, power, see=1.0):
    """Light without shade; `see` is how much of it covers what is behind."""
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear()
    o, e = n.new("ShaderNodeOutputMaterial"), n.new("ShaderNodeEmission"); e.inputs[0].default_value, e.inputs[1].default_value = (*colour, 1), power
    if see >= 1: l.new(e.outputs[0], o.inputs[0]); return m
    t, x = n.new("ShaderNodeBsdfTransparent"), n.new("ShaderNodeMixShader"); x.inputs[0].default_value = see
    l.new(t.outputs[0], x.inputs[1]); l.new(e.outputs[0], x.inputs[2]); l.new(x.outputs[0], o.inputs[0]); return m


def painted(name, fog=1.0, rough=.85, grain=.35, bump=.5):
    """Our own faces in their own colours, with grain, wear and haze added."""
    m = material(name, (.5, .5, .5), (1, 1, 1), 1.4, rough=rough, bump=bump, fog=fog)
    n, l = m.node_tree.nodes, m.node_tree.links
    sh = next(x for x in n if x.type == "BSDF_PRINCIPLED"); ramp = next(x for x in n if x.type == "VALTORGB")
    lo = 1 - grain; ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (lo, lo, lo, 1), (1, 1, 1, 1)
    ac = n.new("ShaderNodeVertexColor"); ac.layer_name = "paint"
    mx = n.new("ShaderNodeMix"); mx.data_type, mx.blend_type = "RGBA", "MULTIPLY"; mx.inputs[0].default_value = 1
    l.new(ac.outputs[0], mx.inputs[6]); l.new(ramp.outputs[0], mx.inputs[7]); l.new(mx.outputs[2], sh.inputs["Base Color"])
    return m


def colour_of(c):
    """One of the game's colours as light."""
    h, s, v = ((c >> 10) & 63) / 64 + .0078, ((c >> 7) & 7) / 8 + .0625, (c & 127) / 128
    return tuple(q ** 2.0 for q in colorsys.hls_to_rgb(h % 1, v, s))


STONE = material("stone", (0.30, 0.27, 0.22), (0.62, 0.57, 0.48), 2.2)
ROCK = material("rock", (0.075, 0.075, 0.09), (0.24, 0.23, 0.26), 1.6, bump=0.8)
IRON = material("iron", (0.03, 0.03, 0.035), (0.10, 0.09, 0.09), 6, rough=0.45)
RUNE = material("rune", TEAL, TEAL, glow=(TEAL, 4), fog=0)
COAL = material("coal", TEAL, TEAL, glow=(TEAL, 5), fog=0)


# --- shapes ----------------------------------------------------------------------------------
def mesh(name, points, faces, mat, at=(0, 0, 0), smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(points, [], faces)
    data.materials.append(mat)
    thing = bpy.data.objects.new(name, data)
    thing.location = at
    scene.collection.objects.link(thing)
    if smooth:
        for face in data.polygons: face.use_smooth = True
    return thing


def bevel(thing, width, segments=2):
    mod = thing.modifiers.new("edge", "BEVEL")
    mod.width, mod.segments, mod.limit_method = width, segments, "ANGLE"
    return thing


def box(at, size, mat, turn=0, soft=0.0):
    x, y, z = (n / 2 for n in size)
    points = [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    thing = mesh("box", points, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, at)
    thing.rotation_euler.z = turn
    return bevel(thing, soft) if soft else thing


def lathe(at, rings, mat, sides=12, smooth=False, turn=0.0):
    """A thing turned around its middle: `rings` is a list of (radius, height)."""
    points, faces = [], []
    for radius, height in rings:
        points += [(radius * math.cos(turn + math.tau * i / sides), radius * math.sin(turn + math.tau * i / sides), height) for i in range(sides)]
    for ring in range(len(rings) - 1):
        for i in range(sides):
            a, b = ring * sides + i, ring * sides + (i + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.append(tuple(range(sides))[::-1])
    faces.append(tuple(range(len(points) - sides, len(points))))
    return mesh("turned", points, faces, mat, at, smooth)


def lamp_light(at, colour, power, size=0.4):
    light = bpy.data.lights.new("light", "POINT")
    light.color, light.energy, light.shadow_soft_size = colour, power, size
    thing = bpy.data.objects.new("light", light)
    thing.location = at
    scene.collection.objects.link(thing)


def boulder(at, size, mat=ROCK, stretch=(1, 1, 1), jag=0.3, seed=0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1)
    thing = bpy.context.object
    for v in thing.data.vertices:
        push = 1 + jag * noise.noise(v.co * 1.3 + Vector((seed, 0, 0))) + jag * 0.5 * noise.noise(v.co * 3.1 + Vector((0, seed, 0)))
        v.co = Vector((v.co.x * stretch[0], v.co.y * stretch[1], v.co.z * stretch[2])) * push * size
    thing.location = at
    thing.data.materials.append(mat)
    return thing


def mark(x, y, z, kind):
    s = 0.13
    lines = [[(0, -s * 1.5), (0, s * 1.5), (s * 1.2, s * .5), (0, -s * .3)], [(-s, -s), (s, s), (0, s * 1.6), (-s, s), (s, -s)], [(-s, s * 1.4), (0, 0), (s, s * 1.4), (0, 0), (0, -s * 1.4)], [(-s, -s), (0, s * 1.5), (s, -s), (-s, -s)]][kind % 4]
    for (x1, z1), (x2, z2) in zip(lines, lines[1:]):
        long, turn = math.hypot(x2 - x1, z2 - z1), math.atan2(z2 - z1, x2 - x1)
        bar = box((x + (x1 + x2) / 2, y, z + (z1 + z2) / 2), (long + 0.03, 0.05, 0.045), RUNE)
        bar.rotation_euler.y = -turn


def fire_bowl(x, y, top):
    """A pillar whose bowl stands `top` high, with a cold blue fire in it. Its foot is far below."""
    base = top - 9
    box((x, y, base + 0.25), (1.75, 1.75, 0.5), STONE, 0, 0.06)
    box((x, y, base + 0.68), (1.45, 1.45, 0.4), STONE, 0, 0.06)
    shaft = top - 0.9 - (base + 0.85)
    box((x, y, base + 0.85 + shaft / 2), (1.02, 1.02, shaft), STONE, 0, 0.07)
    box((x, y, top - 0.8), (1.5, 1.5, 0.26), STONE, 0, 0.05)
    box((x, y, top - 0.6), (1.2, 1.2, 0.2), STONE, 0, 0.04)
    for k in range(3): mark(x, y - 0.54, top - 1.6 - k * 0.8, k)
    lathe((x, y, top - 0.52), [(0.34, 0), (0.5, 0.08), (0.86, 0.38), (0.98, 0.6), (1.04, 0.62), (1.0, 0.7), (0.84, 0.6)], IRON, 20, True)
    lathe((x, y, top - 0.02), [(0.84, 0), (0.6, 0.12), (0.2, 0.2)], COAL, 14)
    for i in range(4):
        a = math.tau * (i + 0.5) / 4
        lathe((x + 0.99 * math.cos(a), y + 0.99 * math.sin(a), top - 0.1), [(0.07, 0), (0.09, 0.2), (0.01, 0.62)], IRON, 6)
    lamp_light((x, y - 0.15, top + 1.0), TEAL, 420, 0.45)
    lamp_light((x, y - 2.2, top + 0.6), TEAL, 60, 0.6)


def ravens(spots):
    for x, y, z, s in spots:
        a = random.uniform(-.3, .3)
        mesh("raven", [(-1.3 * s, 0, 0.35 * s + a * s), (-0.5 * s, 0, 0.42 * s), (0, 0, 0), (0.5 * s, 0, 0.42 * s), (1.3 * s, 0, 0.3 * s - a * s), (0, 0, 0.2 * s)], [(0, 1, 2), (1, 5, 2), (5, 3, 2), (3, 4, 2)], IRON, (x, y, z))


def camera(at, look, lens):
    cam = bpy.data.cameras.new("camera")
    cam.lens = lens
    cam.clip_end = 900
    thing = bpy.data.objects.new("camera", cam)
    thing.location = at
    thing.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(thing)
    scene.camera = thing
    return thing


def sun(way, colour, power, angle=0.03):
    light = bpy.data.lights.new("sun", "SUN")
    light.color, light.energy, light.angle = colour, power, angle
    thing = bpy.data.objects.new("sun", light)
    thing.rotation_euler = Vector(way).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(thing)


# --- the sky ---------------------------------------------------------------------------------
def sky(stops, cloud_low, cloud_high, light=1.0, cover=(0.45, 0.70), flat=9, scale=1.6, stars=0.16, turn=(0, 0, 0)):
    """Colours by height, torn clouds that are pressed `flat`, and stars from the height `stars` up."""
    world = bpy.data.worlds.new("w"); scene.world = world; world.use_nodes = True
    n, l = world.node_tree.nodes, world.node_tree.links
    co, sp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ")
    l.new(co.outputs["Generated"], sp.inputs[0])
    def ramp(points, src):
        r = n.new("ShaderNodeValToRGB"); e = r.color_ramp.elements
        e[0].position, e[0].color = points[0][0], (*points[0][1], 1); e[1].position, e[1].color = points[-1][0], (*points[-1][1], 1)
        for at, c in points[1:-1]: e.new(at).color = (*c, 1)
        l.new(src, r.inputs["Fac"]); return r.outputs["Color"]
    base = ramp(stops, sp.outputs["Z"])
    mp, cl = n.new("ShaderNodeMapping"), n.new("ShaderNodeTexNoise")
    mp.inputs["Scale"].default_value = (2, 2, flat); mp.inputs["Rotation"].default_value = turn
    cl.inputs["Scale"].default_value, cl.inputs["Detail"].default_value, cl.inputs["Distortion"].default_value = scale, 12, 0.7
    l.new(co.outputs["Generated"], mp.inputs[0]); l.new(mp.outputs[0], cl.inputs["Vector"])
    cut = ramp([(cover[0], (0, 0, 0)), (cover[1], (1, 1, 1))], cl.outputs["Fac"])
    tint = ramp([(0.02, cloud_low), (0.4, cloud_high)], sp.outputs["Z"])
    m = n.new("ShaderNodeMix"); m.data_type = "RGBA"; l.new(cut, m.inputs[0]); l.new(base, m.inputs[6]); l.new(tint, m.inputs[7])
    out = m.outputs[2]
    if stars < 1:
        vo, few, high, both = n.new("ShaderNodeTexVoronoi"), n.new("ShaderNodeMapRange"), n.new("ShaderNodeMapRange"), n.new("ShaderNodeMath")
        vo.inputs["Scale"].default_value = 110; l.new(co.outputs["Generated"], vo.inputs["Vector"]); l.new(vo.outputs["Distance"], few.inputs["Value"])
        for k, v in zip(("From Min", "From Max", "To Min", "To Max"), (0.02, 0.07, 1, 0)): few.inputs[k].default_value = v
        l.new(sp.outputs["Z"], high.inputs["Value"]); high.inputs["From Min"].default_value, high.inputs["From Max"].default_value = stars, stars + 0.2
        both.operation = "MULTIPLY"; l.new(few.outputs[0], both.inputs[0]); l.new(high.outputs[0], both.inputs[1])
        ad = n.new("ShaderNodeMix"); ad.data_type, ad.blend_type = "RGBA", "ADD"; l.new(both.outputs[0], ad.inputs[0]); l.new(out, ad.inputs[6]); ad.inputs[7].default_value = (0.8, 0.85, 1, 1); out = ad.outputs[2]
    b = n["Background"]; l.new(out, b.inputs["Color"]); b.inputs["Strength"].default_value = light


def veil(at, size, colour, power, thick=0.6, scale=1.2, seed=0.0, stretch=3.0):
    """A sheet of mist facing us, torn by noise and gone at its edges."""
    m = bpy.data.materials.new("veil"); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear()
    o, e, t, x = n.new("ShaderNodeOutputMaterial"), n.new("ShaderNodeEmission"), n.new("ShaderNodeBsdfTransparent"), n.new("ShaderNodeMixShader")
    e.inputs[0].default_value, e.inputs[1].default_value = (*colour, 1), power
    co, mp, no, r = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeMapping"), n.new("ShaderNodeTexNoise"), n.new("ShaderNodeMapRange")
    mp.inputs["Scale"].default_value, mp.inputs["Location"].default_value = (size[0] / size[1] / stretch * scale, scale, 1), (seed, seed * 2, 0)
    no.inputs["Scale"].default_value, no.inputs["Detail"].default_value = 3, 8
    l.new(co.outputs["Generated"], mp.inputs[0]); l.new(mp.outputs[0], no.inputs["Vector"]); l.new(no.outputs["Fac"], r.inputs["Value"])
    r.inputs["From Min"].default_value, r.inputs["From Max"].default_value, r.inputs["To Max"].default_value = 0.36, 0.72, thick
    sp = n.new("ShaderNodeSeparateXYZ"); l.new(co.outputs["Generated"], sp.inputs[0])
    val = r.outputs[0]
    for ax in ("X", "Z"):
        a, b, c = n.new("ShaderNodeMath"), n.new("ShaderNodeMath"), n.new("ShaderNodeMath")
        a.operation, a.inputs[1].default_value = "MULTIPLY", math.pi; b.operation = "SINE"; c.operation = "MULTIPLY"
        l.new(sp.outputs[ax], a.inputs[0]); l.new(a.outputs[0], b.inputs[0]); l.new(b.outputs[0], c.inputs[0]); l.new(val, c.inputs[1]); val = c.outputs[0]
    l.new(val, x.inputs[0]); l.new(t.outputs[0], x.inputs[1]); l.new(e.outputs[0], x.inputs[2]); l.new(x.outputs[0], o.inputs[0])
    w, h = size[0] / 2, size[1] / 2
    v = mesh("veil", [(-w, 0, -h), (w, 0, -h), (w, 0.01, h), (-w, 0.01, h)], [(0, 1, 2, 3)], m, at)
    v.visible_shadow = v.visible_diffuse = v.visible_glossy = False
    return v


def moon(at, size, dark, light, power):
    """A disc far off that looks at us, with seas on it."""
    mat = bpy.data.materials.new("moon"); mat.use_nodes = True; n, l = mat.node_tree.nodes, mat.node_tree.links; n.clear()
    out, shine, seas, shade, place = (n.new(f"ShaderNode{kind}") for kind in ("OutputMaterial", "Emission", "TexNoise", "ValToRGB", "TexCoord"))
    seas.inputs["Scale"].default_value, seas.inputs["Detail"].default_value = 2.4 / size, 9
    for end, position, colour in zip(shade.color_ramp.elements, (0.38, 0.62), (dark, light)): end.position, end.color = position, (*colour, 1)
    shine.inputs["Strength"].default_value = power
    l.new(place.outputs["Object"], seas.inputs["Vector"]); l.new(seas.outputs["Fac"], shade.inputs[0]); l.new(shade.outputs[0], shine.inputs[0]); l.new(shine.outputs[0], out.inputs[0])
    thing = lathe(at, [(size, 0), (size, 0.01)], mat, 64)
    thing.rotation_euler = (scene.camera.location - Vector(at)).to_track_quat("Z", "Y").to_euler()
    thing.visible_diffuse = thing.visible_glossy = thing.visible_shadow = False


# --- home ------------------------------------------------------------------------------------
def paving(mat):
    """Long and short stones laid flat, with moss between them."""
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = next(node for node in nodes if node.type == "BSDF_PRINCIPLED")
    colour, bumps = shader.inputs["Base Color"].links[0].from_socket, shader.inputs["Normal"].links[0].from_socket
    place, stones, mix, knock = (nodes.new(f"ShaderNode{kind}") for kind in ("TexCoord", "TexBrick", "Mix", "Bump"))
    stones.offset = 0.37
    for name, value in {"Scale": 1, "Brick Width": 0.92, "Row Height": 0.5, "Mortar Size": 0.028, "Color1": (1, 1, 1, 1), "Color2": (0.62, 0.60, 0.57, 1), "Mortar": (0.16, 0.22, 0.07, 1)}.items():
        stones.inputs[name].default_value = value
    mix.data_type, mix.blend_type, mix.inputs[0].default_value = "RGBA", "MULTIPLY", 1
    links.new(place.outputs["Object"], stones.inputs["Vector"])
    links.new(colour, mix.inputs[6]); links.new(stones.outputs["Color"], mix.inputs[7]); links.new(mix.outputs[2], shader.inputs["Base Color"])
    knock.inputs["Distance"].default_value, knock.inputs["Strength"].default_value, knock.invert = 0.06, 0.9, True
    links.new(stones.outputs["Fac"], knock.inputs["Height"]); links.new(bumps, knock.inputs["Normal"]); links.new(knock.outputs[0], shader.inputs["Normal"])
    return mat


def models(fog, night, violet, golden):
    """Makes our shapes by name, once each."""
    water = glow("fall", (0.42, 0.50, 0.95) if night else (0.80, 0.82, 1.0), 0.5 if night else 0.95, 0.5)
    mats = [painted("ours", fog, grain=0.38, bump=0.7), glow("violet", VIOLET, violet), glow("golden", GOLD, golden), glow("beam", GOLD, golden * 0.5, 0.10), water]
    OURS, SHINES, BURNS, BEAM, WATER = range(5)
    made = {}

    def kind(name, colour, clear, picture):
        hue, strong, light = (colour >> 10) & 63, (colour >> 7) & 7, colour & 127
        if picture: return WATER
        if clear > 100: return BEAM
        if name in ("upgrading", "eternalRift") and 48 <= hue <= 50 and strong >= 6: return SHINES
        if name in ("portal", "eternalFlame") and strong >= 6 and light >= 60 or name == "portal" and light > 108 and hue == 9: return BURNS
        return OURS

    def model(name):
        if name in made: return made[name]
        data, seen, faces = bpy.data.meshes.new(name), set(), []
        for *corners, colour, clear, picture in HOME["models"][name]["faces"]:
            # What shows from both sides is there twice.
            if len(set(corners)) < 3 or frozenset(corners) in seen: continue
            seen.add(frozenset(corners))
            faces.append((corners, colour, kind(name, colour, clear, picture)))
        data.from_pydata(HOME["models"][name]["points"], [], [corners for corners, _, _ in faces])
        for mat in mats: data.materials.append(mat)
        paint = data.color_attributes.new("paint", "FLOAT_COLOR", "CORNER")
        for face, (_, colour, mat) in zip(data.polygons, faces):
            face.material_index = mat
            for i in face.loop_indices: paint.data[i].color = (*colour_of(colour), 1)
        made[name] = data
        return data
    return model


def floors(fog):
    """The ground. Answers the tiles with grass on them."""
    mats = {
        "lawn": material("lawn", (0.055, 0.15, 0.018), (0.15, 0.27, 0.04), 1.1, bump=1, fog=fog), "lawn2": material("lawn2", (0.08, 0.17, 0.02), (0.20, 0.32, 0.05), 0.9, bump=1, fog=fog),
        "bridge": material("walk", (0.33, 0.27, 0.18), (0.50, 0.43, 0.31), 1.3, bump=0.8, fog=fog), "slab": paving(material("slabs", (0.34, 0.31, 0.27), (0.62, 0.57, 0.49), 0.7, bump=1, fog=fog)),
        "water": material("stream", (0.02, 0.10, 0.16), (0.05, 0.18, 0.26), 0.7, rough=0.12, bump=0.5, fog=fog),
    }
    sets, grassy = {kind: ([], []) for kind in mats}, []
    for x, y, kind, cut, a, b, c, d in HOME["tiles"]:
        corners = [(x, y, a), (x + 1, y, b), (x + 1, y + 1, c), (x, y + 1, d)]
        if cut >= 0: corners.pop(cut)
        points, faces = sets[kind]
        faces.append(tuple(range(len(points), len(points) + len(corners))))
        points += [(px, py, pz - (0.1 if kind == "water" else 0)) for px, py, pz in corners]
        if kind in ("lawn", "lawn2") and cut < 0: grassy.append((x, y, a))
    for kind, (points, faces) in sets.items(): mesh(kind, points, faces, mats[kind])
    return grassy


#: The game's numbers for the trees that home has. Its flowers are all the other numbers but what one can use.
TREES, USED = {10822, 1276, 51772, 36681}, {10061, 10060, 11730, 11729, 11734, 11731, 29241, 409, 31858}


def tree(x, y, z, size, bark, leaves, rnd):
    lathe((x, y, z - 0.1), [(0.42 * size, 0), (0.26 * size, 0.5 * size), (0.2 * size, 2.6 * size)], bark, 7)
    for i in range(7):
        far = 0.95 * size * rnd.uniform(0.7, 1.2) if i else 0
        up = 3.3 + (0.28 * i if i % 2 else 0) + rnd.uniform(-0.3, 0.5)
        boulder((x + far * math.cos(i * 2.4), y + far * math.sin(i * 2.4), z + up * size), size * rnd.uniform(0.75, 1.15), leaves, (1, 1, 0.82), 0.55, rnd.random() * 90)


def fountain(x, y, fog):
    basin, water, jets = material("basin", (0.22, 0.15, 0.14), (0.40, 0.30, 0.27), 1.2, fog=fog, bricks=1.1), glow("spring", (0.12, 0.62, 0.72), 1), glow("jets", (0.45, 0.85, 0.95), 1, 0.45)
    bevel(lathe((x, y, 0), [(3.6, 0), (3.6, 0.35), (3.2, 0.5), (3.2, 1.3), (3.5, 1.4), (3.5, 1.7), (3.05, 1.7), (3.05, 1.3)], basin, 12), 0.04)
    lathe((x, y, 1.3), [(0.8, 0), (0.6, 0.6), (0.5, 2.2), (1.7, 2.9), (1.75, 3.1), (1.5, 3.1)], basin, 12)
    lathe((x, y, 4.2), [(0.3, 0), (0.24, 1.2), (0.7, 1.5), (0.1, 2.1)], basin, 10)
    for radius, height in ((3.1, 1.4), (1.5, 4.3)): lathe((x, y, height), [(radius, 0), (radius, 0.02)], water, 24)
    fall = ((1.6, 4.4), (2.0, 3.9), (2.2, 2.7), (2.3, 1.45))
    for i in range(8):
        c, s = math.cos(i * math.pi / 4), math.sin(i * math.pi / 4)
        mesh("jet", [(x + r * c - side * s, y + r * s + side * c, up) for side in (0.16, -0.16) for r, up in fall], [(k, k + 1, k + 5, k + 4) for k in range(3)], jets)
    lamp_light((x, y, 5.8), (0.3, 0.85, 0.95), 120, 0.8)


def home(night=False, fog=1.0, violet=2.4, golden=4):
    rnd, eye, model = random.Random(5), scene.camera.location, models(fog, night, violet, golden)
    grassy = floors(fog)
    bark = material("bark", (0.05, 0.03, 0.02), (0.13, 0.085, 0.055), 4, fog=fog)
    leaves = [material("leaves", dark, light, 2.2, bump=1, fog=fog) for dark, light in (((0.035, 0.085, 0.015), (0.13, 0.22, 0.04)), ((0.10, 0.06, 0.012), (0.34, 0.19, 0.035)), ((0.07, 0.15, 0.025), (0.24, 0.36, 0.06)))]
    flowers = [(material("petals", colour, colour, fog=fog), [], []) for colour in ((0.12, 0.22, 0.85), (0.85, 0.55, 0.06), (0.75, 0.08, 0.06), (0.80, 0.80, 0.85))]
    for name, x, y, z, turn in HOME["things"]:
        if name == "fountain": fountain(x, y, fog)
        elif isinstance(name, str):
            if name.startswith("cloud"): continue  # a whole sea of them lies below
            thing = bpy.data.objects.new(name, model(name))
            thing.location, thing.rotation_euler.z = (x, y, z), -turn * math.pi / 2
            scene.collection.objects.link(thing)
            if name.startswith("fall"): thing.visible_shadow, thing.location.z = False, z + 0.02
            elif not name.startswith(("under", "islet")): bevel(thing, 0.035, 1)
        elif name in TREES:
            # None right in front of us.
            if math.hypot(x - eye.x, y - eye.y) > 11: tree(x + 0.5, y + 0.5, z, rnd.uniform(1, 1.45), bark, leaves[rnd.choice((0, 0, 1, 2, 2))], rnd)
        elif name not in USED:
            _, points, faces = rnd.choice(flowers)
            for _ in range(3):
                px, py, wide, up, first = x + rnd.uniform(-0.4, 0.4), y + rnd.uniform(-0.4, 0.4), rnd.uniform(0.07, 0.14), z + rnd.uniform(0.3, 0.6), len(points)
                points += [(px + wide * math.cos(k * math.tau / 5), py + wide * math.sin(k * math.tau / 5), up) for k in range(5)] + [(px, py, up - 0.1)]
                faces += [(first + k, first + (k + 1) % 5, first + 5) for k in range(5)]
    for mat, points, faces in flowers: mesh("flowers", points, faces, mat)
    # Blades of grass, fewer the farther away they are.
    points, faces = [], []
    for x, y, z in grassy:
        for _ in range(min(26, int(700 / (math.hypot(x - eye.x, y - eye.y) + 8)))):
            px, py, turn, wide, first = x + rnd.random(), y + rnd.random(), rnd.random() * math.tau, rnd.uniform(0.025, 0.05), len(points)
            dx, dy = wide * math.cos(turn), wide * math.sin(turn)
            points += [(px - dx, py - dy, z), (px + dx, py + dy, z), (px + rnd.uniform(-0.12, 0.12), py + rnd.uniform(-0.12, 0.12), z + rnd.uniform(0.12, 0.42))]
            faces.append((first, first + 1, first + 2))
    mesh("grass", points, faces, leaves[2])


def cloud_sea(base, high, tone, warm, power, round_=1.9):
    """Clouds as far as one can see, in front of the camera only."""
    mat = bpy.data.materials.new("clouds")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes["Principled BSDF"]
    for name, value in {"Base Color": (*tone, 1), "Roughness": 1, "Emission Color": (*warm, 1), "Emission Strength": power}.items(): shader.inputs[name].default_value = value
    light, far, seen, blend = (nodes.new(f"ShaderNode{kind}") for kind in ("Emission", "MapRange", "CameraData", "MixShader"))
    light.inputs["Color"].default_value = (*FAR, 1)
    far.inputs["From Min"].default_value, far.inputs["From Max"].default_value = 90, 600
    links.new(seen.outputs["View Z Depth"], far.inputs["Value"]); links.new(far.outputs[0], blend.inputs[0])
    links.new(shader.outputs[0], blend.inputs[1]); links.new(light.outputs[0], blend.inputs[2]); links.new(blend.outputs[0], nodes["Material Output"].inputs[0])
    eye, ahead = scene.camera.location, scene.camera.rotation_euler.to_matrix() @ Vector((0, 0, -1))
    middle, wide, deep, points = math.atan2(ahead.y, ahead.x), round(340 * round_ / 1.9), 240, []
    for row in range(deep):
        away = 12 + 700 * (row / deep) ** 2
        for i in range(wide):
            angle = middle + (i / (wide - 1) - 0.5) * round_
            x, y = eye.x + away * math.cos(angle), eye.y + away * math.sin(angle)
            at, up = Vector((x * 0.0085, y * 0.0085, 2)), 0
            for o in range(5):
                puff = max(0, 0.5 + 0.5 * noise.noise(at * 1.1 * 2.1 ** o + Vector((o * 7, 0, 0)))) ** 0.5
                up += puff * 0.5 ** o * (1 - 1.2 * abs(noise.noise(at * 2.4 * 2 ** o + Vector((3, o, 1)))))
            points.append((x, y, base + (up - 0.8) * high))
    mesh("clouds", points, [(j * wide + i, j * wide + i + 1, (j + 1) * wide + i + 1, (j + 1) * wide + i) for j in range(deep - 1) for i in range(wide - 1)], mat, smooth=True)


def mage(x, y, z):
    """Whoever takes offerings by the rune ring: a robe that floats, with a light between its hands."""
    robe, sides, big, points = material("robe", (0.010, 0.007, 0.016), (0.035, 0.022, 0.055), 3, rough=0.8, bump=0.6, fog=0), 40, 1.15, []
    rings = [(0.02, 2.02), (0.17, 1.97), (0.235, 1.82), (0.225, 1.68), (0.17, 1.56), (0.30, 1.47), (0.43, 1.34), (0.47, 1.1), (0.44, 0.8), (0.36, 0.4), (0.16, 0.02)]
    for radius, up in rings:
        low = max(0, (1.45 - up) / 1.45)
        for i in range(sides):
            a = math.tau * i / sides
            r = radius * (1 + low * 0.14 * math.sin(a * 9 + up * 2))
            points.append((r * math.cos(a), r * math.sin(a) * 0.8, up + low * 0.16 * math.sin(a * 5)))
    faces = [(k * sides + i, k * sides + (i + 1) % sides, (k + 1) * sides + (i + 1) % sides, (k + 1) * sides + i) for k in range(len(rings) - 1) for i in range(sides)]
    mesh("robe", points, faces, robe, (x, y, z), True).scale = (big, big, big)
    feet, eye = Vector((x, y, z)), scene.camera.location
    front = eye - feet
    front.z = 0
    front.normalize()
    aside, up = Vector((-front.y, front.x, 0)), Vector((0, 0, 1))
    face = feet + up * 1.79 * big
    boulder(face + front * 0.19, 0.155, glow("dark", (0, 0, 0), 0), (1, 1, 1.15), 0)
    for side in (-1, 1):
        boulder(face + front * 0.335 + aside * side * 0.055 + up * 0.02, 0.022, glow("eye", VIOLET, 14), (1, 1, 0.7), 0)
        sleeve = box(feet + up * 1.32 + aside * side * 0.42 + front * 0.22, (0.19, 0.6, 0.2), robe, math.atan2(front.y, front.x) - math.pi / 2, 0.05)
        sleeve.rotation_euler.x = 0.35
    boulder(feet + up * 1.52 + front * 0.72, 0.15, glow("orb", VIOLET, 5), (1, 1, 1.2), 0.3, 4)
    lamp_light(feet + up * 1.6 + front * 0.95, (0.46, 0.14, 1), 45, 0.1)
    lamp_light(eye + (Vector((x, y, 2.4)) - eye) * 1.18, (0.62, 0.5, 1), 120, 0.3)


# --- the pictures ----------------------------------------------------------------------------
PORTAL, TEMPLE, STATION = (155.5, 128.5), (160, 213), (97.5, 138.5)


def bowls():
    """Fire bowls where the game draws its flames: 42 in from each side of the 765-wide middle, and 252 down, of a picture 1089 by 503."""
    cam, away = scene.camera, 9.7
    dots, turn = cam.data.sensor_width / 2 / cam.data.lens / 544.5, cam.rotation_euler.to_matrix()
    for side in (-1, 1):
        x, y, z = cam.location + turn @ Vector((side * (885 - 544.5) * dots, (251.5 - 258) * dots, -1)) * away
        fire_bowl(x, y, z)


def islands(at=(86, 62, 37), look=(157, 141, 5), lens=25, round_=1.9):
    camera(at, look, lens)
    home(fog=0.34)
    cloud_sea(-38, 24, (0.80, 0.66, 0.70), (0.42, 0.20, 0.34), 0.22, round_)
    sun((0.55, -0.62, -0.34), (1, 0.56, 0.26), 8.5, 0.04)
    sun((-0.1, 0.8, -0.6), (0.55, 0.50, 0.85), 1.5, 0.5)
    lamp_light((*PORTAL, 3), GOLD, 700, 0.8)
    lamp_light((*TEMPLE, 6), (1, 0.7, 0.35), 1500, 1)
    for at, size, seed in (((165, 290, -6), (330, 50), 0), ((160, 360, 6), (520, 60), 2.3)): veil(at, size, (1.0, 0.62, 0.50), 0.85, 0.30, 1.3, seed)
    ravens([(120, 80, 26, 0.9), (124, 81, 28, 0.7), (116, 81, 29, 0.7), (175, 90, 30, 0.8)])
    sky([(0, (1.0, 0.50, 0.24)), (0.05, (0.95, 0.42, 0.27)), (0.15, (0.62, 0.28, 0.36)), (0.33, (0.22, 0.17, 0.42)), (0.7, (0.06, 0.08, 0.26))],
        (1.0, 0.58, 0.40), (0.42, 0.25, 0.46), cover=(0.46, 0.72), flat=7, scale=1.5, stars=0.33)


#: The flight home: [when, from 0 to 1, where the camera is, what it looks at].
WAY = [(0, (22, -20, 88), (150, 128, 0)), (0.35, (78, 48, 44), (157, 141, 2)), (0.7, (138, 86, 17), (158, 141, 4)), (1, (163.2, 111, 6.2), (157, 137.5, 4.4))]
FRAMES = 60


def on_the_way(part):
    """The camera goes by all of its stops in one smooth line."""
    i = max(k for k in range(len(WAY) - 1) if WAY[k][0] <= part)
    (t0, *a), (t1, *b) = WAY[i], WAY[i + 1]
    t, long = (part - t0) / (t1 - t0), t1 - t0
    def slope(j, one, k):
        if j == len(WAY) - 1: return 0
        before, after = WAY[max(0, j - 1)], WAY[j + 1]
        return (after[1 + one][k] - before[1 + one][k]) / (after[0] - before[0])
    return [Vector([(2*t**3 - 3*t*t + 1) * a[o][k] + (t**3 - 2*t*t + t) * long * slope(i, o, k) + (3*t*t - 2*t**3) * b[o][k] + (t**3 - t*t) * long * slope(i + 1, o, k) for k in range(3)]) for o in (0, 1)]


def flight():
    # What is near the end of it gets the most grass, and there are clouds all the way round.
    islands(WAY[-1][1], WAY[-1][2], 25 if SHOT == "flight" else 34, 6.4)


def login():
    islands()
    bowls()


def ring():
    # The rune ring looks east, so we stand to the east of it, by the bridge.
    eye = (112.2, 129.3, 2.9)
    camera(eye, (96.6, 139.3, 2.35), 27)
    home(night=True, fog=0.7, violet=2.1, golden=3)
    mage(99.9, 142.3, 0.45)
    cloud_sea(-30, 14, (0.40, 0.34, 0.62), (0.12, 0.04, 0.30), 0.35)
    for at, power, size in (((98.6, 138.4, 1.6), 130, 0.6), ((98.6, 138.4, 4.6), 260, 0.6), ((97, 140.9, 2.4), 60, 0.3), ((97, 135.9, 2.4), 60, 0.3), ((95.4, 138.5, 3), 160, 0.8)): lamp_light(at, (0.46, 0.14, 1), power, size)
    lamp_light((102.5, 134.5, 3.5), (1, 0.72, 0.36), 170, 0.5)
    sun((0.55, 0.50, -0.55), (0.50, 0.60, 1.0), 1.9, 0.05)
    sun((-0.75, 0.25, -0.45), (0.60, 0.45, 1.0), 0.7, 0.4)
    moon((eye[0] - 338, eye[1] + 217, 66), 58, (0.42, 0.32, 0.66), (0.80, 0.70, 0.98), 0.8)
    veil((60, 170, 4), (160, 22), (0.30, 0.14, 0.60), 0.8, 0.6, 1.3, 3.3).rotation_euler.z = 1
    sky([(0, (0.24, 0.09, 0.38)), (0.10, (0.12, 0.05, 0.28)), (0.30, (0.030, 0.020, 0.11)), (0.8, (0.006, 0.006, 0.035))],
        (0.42, 0.14, 0.55), (0.07, 0.045, 0.24), cover=(0.46, 0.74), flat=4, scale=1.5, stars=0.05, turn=(0.2, 0.3, 0))


def square():
    camera((163.2, 109.6, 6.4), (158.2, 137.5, 3.9), 25)
    home(fog=0.5, golden=5)
    cloud_sea(-32, 14, (0.80, 0.80, 0.95), (0.20, 0.16, 0.34), 0.3)
    for up in (1.6, 4.2): lamp_light((*PORTAL, up), GOLD, 420, 0.7)
    lamp_light((*TEMPLE, 6), (1, 0.7, 0.35), 1800, 1)
    sun((-0.62, 0.35, -0.34), (1, 0.66, 0.42), 3.0, 0.04)
    sun((0.5, 0.6, -0.6), (0.45, 0.52, 0.95), 1.0, 0.4)
    for at, size, seed in (((160, 178, 3), (190, 16), 1), ((160, 260, 14), (420, 46), 3.3)): veil(at, size, (0.85, 0.55, 0.62), 0.7, 0.5, 1.3, seed)
    ravens([(150, 170, 34, 1.1), (154, 171, 36, 0.9), (146, 171, 37, 0.9)])
    sky([(0, (0.95, 0.52, 0.36)), (0.06, (0.72, 0.36, 0.40)), (0.18, (0.27, 0.20, 0.44)), (0.36, (0.07, 0.085, 0.27)), (0.8, (0.015, 0.025, 0.10))],
        (0.95, 0.50, 0.45), (0.20, 0.17, 0.40), cover=(0.46, 0.72), flat=6, scale=1.5, stars=0.16)


def develop(raw, out):
    """Light spills over from what is bright, colours get stronger and the corners a little darker."""
    (strong, contrast, spill), photo = GRADE, Image.open(raw).convert("RGB")
    a = numpy.asarray(photo, float) / 255
    hot = Image.fromarray((numpy.clip((a.max(2, keepdims=True) - 0.72) / 0.28, 0, 1) * a * 255).astype("uint8"))
    light = sum(numpy.asarray(hot.filter(ImageFilter.GaussianBlur(photo.width * wide)), float) / 255 for wide in (0.004, 0.012, 0.035)) / 1.6
    a = 1 - (1 - a) * (1 - numpy.clip(light * spill, 0, 1))
    grey = (a @ [0.3, 0.59, 0.11])[..., None]
    a = numpy.clip(grey + (a - grey) * strong, 0, 1)
    a = a * (1 - contrast) + a * a * (3 - 2 * a) * contrast
    y, x = numpy.mgrid[-1:1:a.shape[0] * 1j, -1:1:a.shape[1] * 1j]
    a *= (1 - 0.22 * numpy.clip(x * x * 0.6 + y * y * 0.5, 0, 1))[..., None]
    Image.fromarray((numpy.clip(a, 0, 1) * 255).astype("uint8")).save(out, quality=88, optimize=True, progressive=True)


{"login": login, "islands": islands, "ring": ring, "square": square, "flight": flight, "flight-tall": flight}[SHOT]()
scene.render.engine = "CYCLES"
scene.cycles.samples, scene.cycles.use_denoising = SAMPLES, True
scene.cycles.max_bounces, scene.cycles.transparent_max_bounces, scene.cycles.sample_clamp_indirect = 5, 16, 3
scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
scene.view_settings.view_transform, scene.view_settings.look, scene.view_settings.exposure = "AgX", "AgX - Punchy", EXPOSURE
scene.render.image_settings.file_format = "PNG"
with tempfile.TemporaryDirectory() as folder:
    scene.render.filepath = f"{folder}/raw.png"
    if FLIGHT:
        scene.render.use_persistent_data = True
        first, last, every = (int(sys.argv[k]) if len(sys.argv) > k else other for k, other in ((5, 0), (6, FRAMES - 1), (7, 1)))
        Path(OUT).mkdir(parents=True, exist_ok=True)
        for frame in range(first, last + 1, every):
            scene.camera.location, look = on_the_way(frame / (FRAMES - 1))
            scene.camera.rotation_euler = (look - scene.camera.location).to_track_quat("-Z", "Y").to_euler()
            bpy.ops.render.render(write_still=True)
            develop(scene.render.filepath, f"{OUT}/{frame:02d}.jpg")
    else:
        bpy.ops.render.render(write_still=True)
        develop(scene.render.filepath, OUT)
