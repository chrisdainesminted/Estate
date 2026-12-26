"""Draws the name of the world in gold, on nothing, for the login and loading screens.

    pip install bpy && python rsps/title/logo.py <name> <font.ttf> <out.png> [width] [samples]

The font is Cinzel Decorative Black (SIL Open Font License), from Google Fonts.
"""
import math
import sys

import bpy
from mathutils import Vector

NAME, FONT, OUT = sys.argv[1:4]
WIDTH = int(sys.argv[4]) if len(sys.argv) > 4 else 960
SAMPLES = int(sys.argv[5]) if len(sys.argv) > 5 else 64
WIDE, HIGH = 10.0, 3.3

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def metal(name, dark, light, rough, metallic=1.0, glow=None):
    mat = bpy.data.materials.new(name); mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes["Principled BSDF"]
    shader.inputs["Metallic"].default_value, shader.inputs["Roughness"].default_value = metallic, rough
    place, wear, ramp, knock = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeValToRGB"), nodes.new("ShaderNodeBump")
    wear.inputs["Scale"].default_value, wear.inputs["Detail"].default_value = 3.5, 8
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.36, 0.60
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*dark, 1), (*light, 1)
    links.new(place.outputs["Object"], wear.inputs["Vector"]); links.new(wear.outputs["Fac"], ramp.inputs["Fac"]); links.new(ramp.outputs["Color"], shader.inputs["Base Color"])
    knock.inputs["Strength"].default_value, knock.inputs["Distance"].default_value = 0.25, 0.02
    links.new(wear.outputs["Fac"], knock.inputs["Height"]); links.new(knock.outputs["Normal"], shader.inputs["Normal"])
    if glow: shader.inputs["Emission Color"].default_value, shader.inputs["Emission Strength"].default_value = (*glow, 1), 1.6
    return mat


GOLD = metal("gold", (0.62, 0.27, 0.05), (1.0, 0.66, 0.20), 0.27)
EDGE = metal("edge", (0.02, 0.012, 0.03), (0.05, 0.03, 0.07), 0.55, 0.4)
MOON = metal("moon", (0.25, 0.55, 0.62), (0.75, 0.95, 1.0), 0.35, 0.2, (0.10, 0.55, 0.65))


def words(depth, grow, bevel, mat, y):
    curve = bpy.data.curves.new("name", "FONT")
    curve.body, curve.font = NAME, bpy.data.fonts.load(FONT)
    curve.align_x, curve.align_y = "CENTER", "CENTER"
    curve.extrude, curve.offset, curve.bevel_depth, curve.bevel_resolution, curve.resolution_u = depth, grow, bevel, 1, 6
    curve.materials.append(mat)
    thing = bpy.data.objects.new("name", curve)
    scene.collection.objects.link(thing)
    bpy.context.view_layer.update()
    size = thing.dimensions
    scale = min((WIDE - 0.5) / size.x, 1.75 / size.y)
    thing.scale = (scale,) * 3
    thing.rotation_euler.x = math.pi / 2
    bpy.context.view_layer.update()
    box = [thing.matrix_world @ Vector(c) for c in thing.bound_box]
    thing.location = (-(min(b.x for b in box) + max(b.x for b in box)) / 2, y, -0.42 - (min(b.z for b in box) + max(b.z for b in box)) / 2)
    return thing


def flat(points, depth, mat, y):
    """A shape cut from a plate, from points in the picture's plane."""
    curve = bpy.data.curves.new("plate", "CURVE")
    curve.dimensions, curve.fill_mode, curve.extrude, curve.bevel_depth = "2D", "BOTH", depth, 0.03
    line = curve.splines.new("POLY"); line.points.add(len(points) - 1); line.use_cyclic_u = True
    for i, (a, b) in enumerate(points): line.points[i].co = (a, b, 0, 1)
    curve.materials.append(mat)
    thing = bpy.data.objects.new("plate", curve)
    thing.rotation_euler.x, thing.location.y = math.pi / 2, y
    scene.collection.objects.link(thing)


def crescent(x, z, r, mat, y, grow=0.0):
    """A moon on its back: one circle with another, a little higher, cut out of it."""
    outer, inner, up = r + grow, r * 0.84 - grow, r * 0.46
    meet = (outer ** 2 - inner ** 2 + up ** 2) / (2 * up)
    a, b = math.asin(meet / outer), math.asin((meet - up) / inner)
    points = [(outer * math.cos(t), outer * math.sin(t)) for t in (a - (math.pi + 2 * a) * i / 48 for i in range(49))]
    points += [(-inner * math.cos(t), up + inner * math.sin(t)) for t in (b - (math.pi + 2 * b) * i / 48 for i in range(1, 48))]
    flat([(x + px, z + pz) for px, pz in points], 0.05, mat, y)


words(0.10, 0.0, 0.028, GOLD, -0.25)
words(0.05, 0.035, 0.03, EDGE, 0.10)
crescent(0, 0.98, 0.46, MOON, -0.1)
crescent(0, 0.98, 0.46, EDGE, 0.14, 0.055)
for side in (-1, 1):
    # A thin blade to each side of the moon.
    flat([(side * 0.72, 0.98), (side * 1.05, 1.05), (side * 3.5, 0.985), (side * 1.05, 0.92)][:: side], 0.03, GOLD, -0.1)
    flat([(side * 0.64, 0.98), (side * 1.05, 1.11), (side * 3.75, 0.985), (side * 1.05, 0.86)][:: side], 0.03, EDGE, 0.1)


def light(at, size, power, colour):
    data = bpy.data.lights.new("light", "AREA")
    data.size, data.energy, data.color = size, power, colour
    thing = bpy.data.objects.new("light", data)
    thing.location = at
    thing.rotation_euler = (-Vector(at)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(thing)


light((-3, -6, 6), 5, 900, (1, 0.86, 0.66))
light((5, -7, 1), 3, 300, (1, 0.6, 0.35))
light((0, -5, -5), 6, 200, (0.25, 0.65, 0.9))
world = bpy.data.worlds.new("w"); scene.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.35, 0.22, 0.32, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.7

cam = bpy.data.cameras.new("camera"); cam.type, cam.ortho_scale = "ORTHO", WIDE
eye = bpy.data.objects.new("camera", cam)
eye.location, eye.rotation_euler = (0, -20, 0), (math.pi / 2, 0, 0)
scene.collection.objects.link(eye)
scene.camera = eye
scene.render.engine = "CYCLES"
scene.cycles.samples, scene.cycles.use_denoising = SAMPLES, True
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = WIDTH, round(WIDTH * HIGH / WIDE)
scene.view_settings.view_transform = "Standard"
scene.render.image_settings.file_format, scene.render.image_settings.color_mode = "PNG", "RGBA"
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
