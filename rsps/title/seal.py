"""Draws the round seal of the Discord server: a gold D in a ring with gems, on purple.

    pip install bpy pillow && python rsps/title/seal.py <font.ttf> <out.png> [samples]

The font is Cinzel Decorative Black (SIL Open Font License), from Google Fonts.
"""
import math
import sys

import bpy
from mathutils import Vector
from PIL import Image, ImageChops, ImageFilter

FONT, OUT = sys.argv[1:3]
SAMPLES, SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 48, 1024
FACE_ON = math.pi / 2

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, colour, metallic, rough, glow=0.0, coat=0.0):
    """A colour with lighter and darker patches."""
    mat = bpy.data.materials.new(name); mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes["Principled BSDF"]
    for key, value in (("Metallic", metallic), ("Roughness", rough), ("Coat Weight", coat), ("Emission Strength", glow)): shader.inputs[key].default_value = value
    if glow: shader.inputs["Emission Color"].default_value = (*colour, 1)
    place, wear, ramp = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeValToRGB")
    wear.inputs["Scale"].default_value, wear.inputs["Detail"].default_value = 2.2, 6
    for end, at, times in zip(ramp.color_ramp.elements, (0.3, 0.7), (0.76, 1.12)): end.position, end.color = at, (*[min(1, c * times) for c in colour], 1)
    links.new(place.outputs["Object"], wear.inputs["Vector"]); links.new(wear.outputs["Fac"], ramp.inputs["Fac"]); links.new(ramp.outputs["Color"], shader.inputs["Base Color"])
    return mat


GOLD = material("gold", (1.0, 0.62, 0.17), 1, 0.24)
DEEP = material("deep gold", (0.55, 0.27, 0.06), 1, 0.35)
BLACK = material("black", (0.035, 0.03, 0.05), 0.9, 0.28)
TEAL = material("teal", (0.01, 0.10, 0.17), 0.1, 0.75)
GEM = material("gem", (0.05, 0.75, 1.0), 0.1, 0.08, 0.9, 1)


def add(data, mat):
    data.materials.append(mat)
    thing = bpy.data.objects.new("part", data)
    scene.collection.objects.link(thing)
    return thing


def plate(loops, y, depth, bevel, mat):
    """Cut from a plate, with slanted edges. A second loop, the other way round, is a hole."""
    curve = bpy.data.curves.new("plate", "CURVE")
    curve.dimensions, curve.fill_mode, curve.extrude, curve.bevel_depth, curve.bevel_resolution, curve.offset = "2D", "BOTH", depth, bevel, 0, -bevel
    for points in loops:
        line = curve.splines.new("POLY"); line.points.add(len(points) - 1); line.use_cyclic_u = True
        for i, (a, b) in enumerate(points): line.points[i].co = (a, b, 0, 1)
    thing = add(curve, mat)
    thing.rotation_euler.x, thing.location.y = FACE_ON, y


def mesh(corners, faces, mat):
    data = bpy.data.meshes.new("mesh"); data.from_pydata(corners, [], faces); data.update()
    add(data, mat)


def around(r, n=96, x=0.0, z=0.0, turn=0.0):
    return [(x + r * math.cos(2 * math.pi * (i + turn) / n), z + r * math.sin(2 * math.pi * (i + turn) / n)) for i in range(n)]


def ring(outer, inner, y, depth, bevel, mat, **where):
    plate([around(outer, **where), around(inner, **where)[::-1]], y, depth, bevel, mat)


def gem(x, z, r, y):
    n = 6
    ring(r + 0.09, r - 0.02, y - 0.02, 0.08, 0.03, GOLD, n=n, x=x, z=z, turn=0.5)
    low, high = around(r, n, x, z, 0.5), around(r * 0.55, n, x, z, 0.5)
    mesh([(a, y - 0.05, b) for a, b in low] + [(a, y - 0.05 - r * 0.55, b) for a, b in high],
         [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))], GEM)


def blade(x, z, turn, high, wide, y):
    """A small blade with a ridge."""
    at = lambda a, b, c: (x + a * math.cos(turn) + b * math.sin(turn), y - c, z - a * math.sin(turn) + b * math.cos(turn))
    mesh([at(0, high, 0), at(wide, high * 0.7, 0), at(wide * 0.9, 0, 0), at(-wide * 0.9, 0, 0), at(-wide, high * 0.7, 0), at(0, high * 0.65, wide * 0.8), at(0, 0, wide * 0.8)],
         [(0, 5, 1), (1, 5, 6, 2), (0, 4, 5), (4, 3, 6, 5)], GOLD)


def letter(high, y, depth, grow, bevel, mat):
    curve = bpy.data.curves.new("letter", "FONT")
    curve.body, curve.font, curve.resolution_u = "D", bpy.data.fonts.load(FONT), 16
    thing = add(curve, mat); bpy.context.view_layer.update()
    scale, box = high / thing.dimensions.y, [Vector(c) for c in thing.bound_box]
    x, z = ((min(c[i] for c in box) + max(c[i] for c in box)) / 2 for i in (0, 1))
    curve.extrude, curve.offset, curve.bevel_depth, curve.bevel_resolution = depth / scale, (grow - bevel) / scale, bevel / scale, 0
    thing.scale, thing.rotation_euler.x, thing.location = (scale,) * 3, FACE_ON, (-0.08 - x * scale, y, -z * scale)


ring(4.55, 3.45, 0.1, 0.15, 0.10, BLACK)
ring(4.70, 4.42, -0.1, 0.2, 0.09, GOLD)
ring(3.58, 3.30, -0.1, 0.2, 0.09, GOLD)
plate([around(3.4)], 0.2, 0.05, 0.01, TEAL)
for i in range(12):
    turn = 2 * math.pi * i / 12
    if i % 3: blade(3.72 * math.sin(turn), 3.72 * math.cos(turn), turn, 0.58, 0.15, -0.2)
    else: gem(4 * math.sin(turn), 4 * math.cos(turn), 0.26, -0.25)
letter(4.0, -0.1, 0.14, 0.17, 0.08, DEEP)
letter(4.0, -0.4, 0.18, 0.04, 0.17, GOLD)


def light(at, wide, high, power, colour):
    data = bpy.data.lights.new("light", "AREA")
    data.shape, data.size, data.size_y, data.energy, data.color = "RECTANGLE", wide, high, power, colour
    thing = bpy.data.objects.new("light", data)
    thing.location, thing.rotation_euler = at, (-Vector(at)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(thing)


light((-5, -7, 8), 5, 3, 1500, (1, 0.93, 0.8))
light((8, -5, 2), 1.5, 8, 520, (1, 0.62, 0.4))
light((-9, -4, -2), 1.5, 8, 420, (0.45, 0.55, 1))
light((0, -6, -8), 7, 2, 380, (0.35, 0.75, 1))
light((2, -12, 3), 3, 3, 300, (1, 1, 1))
# What the gold mirrors: a dark floor and a warm sky.
world = bpy.data.worlds.new("world"); scene.world = world; world.use_nodes = True
nodes, links = world.node_tree.nodes, world.node_tree.links
place, split, spread, ramp = (nodes.new(f"ShaderNode{kind}") for kind in ("TexCoord", "SeparateXYZ", "MapRange", "ValToRGB"))
spread.inputs[1].default_value = -1
links.new(place.outputs["Generated"], split.inputs[0]); links.new(split.outputs["Z"], spread.inputs[0]); links.new(spread.outputs[0], ramp.inputs[0]); links.new(ramp.outputs[0], nodes["Background"].inputs[0])
ends = ramp.color_ramp.elements
ends[0].color, ends[1].color = (0.03, 0.02, 0.07, 1), (1, 0.85, 0.65, 1)
ends.new(0.48).color, ends.new(0.62).color = (0.10, 0.06, 0.14, 1), (0.55, 0.36, 0.28, 1)

camera = bpy.data.cameras.new("camera"); camera.type, camera.ortho_scale = "ORTHO", 10
eye = bpy.data.objects.new("camera", camera); eye.location, eye.rotation_euler = (0, -20, 0), (FACE_ON, 0, 0)
scene.collection.objects.link(eye); scene.camera = eye
scene.render.engine, scene.cycles.samples, scene.cycles.use_denoising = "CYCLES", SAMPLES, True
scene.render.film_transparent, scene.view_settings.view_transform = True, "Standard"
scene.render.resolution_x = scene.render.resolution_y = round(SIZE * 0.94)
scene.render.image_settings.file_format, scene.render.image_settings.color_mode = "PNG", "RGBA"
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)

# Behind it a purple glow, its shadow, and light from the gems.
seal, layer = Image.open(OUT).convert("RGBA"), Image.new("RGBA", (SIZE, SIZE))
layer.paste(seal, ((SIZE - seal.width) // 2,) * 2)
shape, half = layer.getchannel("A"), SIZE // 2
picture = Image.new("RGB", (half, half))
far = lambda x, y: min(1, math.hypot(x - half / 2, y - half * 0.46) / (half * 0.68))
picture.putdata([tuple(round(a + (b - a) * far(x, y)) for a, b in zip((104, 58, 170), (13, 7, 32))) for y in range(half) for x in range(half)])
picture = picture.resize((SIZE, SIZE), Image.LANCZOS)
picture.paste((0, 0, 0), (0, 16), shape.filter(ImageFilter.GaussianBlur(22)).point(lambda v: round(v * 0.85)))
picture.paste(layer, (0, 0), shape)
red, _, blue = layer.convert("RGB").split()
bright = ImageChops.multiply(ImageChops.subtract(blue, red).point(lambda v: min(255, max(0, v - 90) * 3)), shape)
glow = Image.composite(layer.convert("RGB"), Image.new("RGB", (SIZE, SIZE)), bright).filter(ImageFilter.GaussianBlur(20))
ImageChops.screen(picture, glow).save(OUT)
