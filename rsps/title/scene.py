"""Draws the pictures behind the login and loading screens: a castle over a moor at dusk.

    pip install bpy && python rsps/title/scene.py login|loading <out.png> [width] [samples]

Everything here is modelled by this script; no picture or model comes from anywhere else.
The login picture has its two fire bowls where the game draws its moving flames.
"""
import math
import random
import sys

import bpy
from mathutils import Vector, noise

SHOT, OUT = sys.argv[1], sys.argv[2]
WIDTH = int(sys.argv[3]) if len(sys.argv) > 3 else 2178
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 96
HEIGHT = round(WIDTH * 503 / 1089)
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
FOG = (0.30, 0.17, 0.30)
TEAL = (0.10, 0.75, 0.85)


# --- materials -------------------------------------------------------------------------------
def material(name, dark, light, scale=3.0, rough=0.9, bricks=None, glow=None, fog=1.0, bump=0.35, worn=None):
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
    if worn:
        # Where the ground is marked as walked on, it wears down to another pair of colours.
        walked, tread, mix = nodes.new("ShaderNodeVertexColor"), nodes.new("ShaderNodeValToRGB"), nodes.new("ShaderNodeMix")
        walked.layer_name, mix.data_type = "path", "RGBA"
        tread.color_ramp.elements[0].position, tread.color_ramp.elements[1].position = 0.35, 0.65
        tread.color_ramp.elements[0].color, tread.color_ramp.elements[1].color = (*worn[0], 1), (*worn[1], 1)
        links.new(cloud.outputs["Fac"], tread.inputs["Fac"])
        links.new(walked.outputs["Color"], mix.inputs[0]); links.new(colour, mix.inputs[6]); links.new(tread.outputs["Color"], mix.inputs[7])
        colour = mix.outputs[2]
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


STONE = material("stone", (0.10, 0.095, 0.12), (0.27, 0.25, 0.28), 2.2, bricks=1.1)
CASTLE = material("castle", (0.055, 0.05, 0.085), (0.19, 0.17, 0.23), 0.5, bricks=0.55)
ROCK = material("rock", (0.075, 0.075, 0.09), (0.24, 0.23, 0.26), 1.6, bump=0.8)
SLATE = material("slate", (0.035, 0.035, 0.07), (0.09, 0.08, 0.15), 1.5, bricks=1.6)
IRON = material("iron", (0.03, 0.03, 0.035), (0.10, 0.09, 0.09), 6, rough=0.45)
WOOD = material("wood", (0.03, 0.02, 0.018), (0.09, 0.06, 0.05), 5)
EARTH = material("earth", (0.045, 0.055, 0.03), (0.13, 0.115, 0.06), 0.9, bump=0.6, worn=((0.12, 0.09, 0.075), (0.30, 0.235, 0.19)))
HEATHER = material("heather", (0.20, 0.05, 0.20), (0.42, 0.14, 0.40), 0.35)
GRASS = material("grass", (0.05, 0.07, 0.03), (0.17, 0.17, 0.06), 0.4)
HILL = material("hill", (0.035, 0.03, 0.06), (0.075, 0.06, 0.10), 0.08, fog=1.15)
LAMP = material("lamp", (1, 0.6, 0.2), (1, 0.6, 0.2), glow=((1, 0.36, 0.06), 3.2), fog=0.2)
RUNE = material("rune", TEAL, TEAL, glow=(TEAL, 9), fog=0.2)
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


# --- the ground ------------------------------------------------------------------------------
RISE, GATE = 7.5, 92


def bump(x, y):
    return noise.noise(Vector((x * 0.05, y * 0.05, 3))) * 2.2 + noise.noise(Vector((x * 0.2, y * 0.2, 9))) * 0.35


def path_at(y):
    """Where the path runs: straight from the terrace, then a bend, then up to the gate."""
    t = max(0.0, min(1.0, (y + 6) / 96))
    return math.sin(t * math.pi * 2) * 5 * t


def ground(x, y):
    rise = max(0.0, min(1.0, (y - 6) / 78))
    height = bump(x, y) * min(1, max(0, (y + 13) / 12)) + (rise * rise * (3 - 2 * rise)) * RISE * math.exp(-(x / 75) ** 2)
    off = abs(x - path_at(y))
    if y < GATE - 4 and off < 5: height = height + (ground_mid(y) - height) * (1 - off / 5) ** 0.6
    return height


def ground_mid(y):
    rise = max(0.0, min(1.0, (y - 6) / 78))
    return bump(0, y) * 0.35 * min(1, max(0, (y + 13) / 12)) + (rise * rise * (3 - 2 * rise)) * RISE


def land():
    xs = [x * 0.9 - 85 for x in range(190)]
    ys = [-14 + 1.2 * i ** 1.13 for i in range(92)]
    points = [(x + random.uniform(-.2, .2), y + random.uniform(-.2, .2), ground(x, y)) for y in ys for x in xs]
    wide = len(xs)
    faces = [(j * wide + i, j * wide + i + 1, (j + 1) * wide + i + 1, (j + 1) * wide + i) for j in range(len(ys) - 1) for i in range(wide - 1)]
    thing = mesh("land", points, faces, EARTH)
    walked = thing.data.color_attributes.new("path", "FLOAT_COLOR", "POINT")
    for i, (x, y, _) in enumerate(points):
        width = 2.1 - 0.5 * min(1, max(0, y / 50)) + 0.5 * noise.noise(Vector((x * 0.4, y * 0.4, 1)))
        on = max(0, min(1, (width - abs(x - path_at(y))) / 0.8 + 0.5)) if y < GATE - 2 else 0
        walked.data[i].color = (on, on, on, 1)


def tufts():
    """Heather and grass: thousands of little cones, few of them near the path."""
    for mat, count, tall, fat in ((GRASS, 11000, 0.7, 0.14), (HEATHER, 8000, 0.5, 0.24)):
        points, faces = [], []
        placed = 0
        while placed < count:
            y = -12 + 100 * random.random() ** 2.1
            x = random.uniform(-1, 1) * (12 + (y + 14) * 1.05)
            if abs(x - path_at(y)) < 2.2 or (abs(x) < 8.6 and y < -6.5): continue
            # They grow in patches.
            if noise.noise(Vector((x * 0.17, y * 0.17, 5 if mat is GRASS else 40))) < random.uniform(-0.25, 0.45): continue
            placed += 1
            z = ground(x, y) - 0.05
            for _ in range(3):
                high, wide, lean = tall * random.uniform(0.5, 1.3), fat * random.uniform(0.6, 1.3), random.uniform(-.25, .25)
                turn, base = random.random() * 6.28, len(points)
                dx, dy = random.uniform(-.22, .22), random.uniform(-.22, .22)
                points += [(x + dx + wide * math.cos(turn + k * 2.094), y + dy + wide * math.sin(turn + k * 2.094), z) for k in range(3)]
                points.append((x + dx + lean, y + dy + lean * .5, z + high))
                faces += [(base, base + 1, base + 3), (base + 1, base + 2, base + 3), (base + 2, base, base + 3)]
        mesh("tufts", points, faces, mat)


def boulder(at, size, mat=ROCK, stretch=(1, 1, 1), jag=0.3, seed=0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1)
    thing = bpy.context.object
    for v in thing.data.vertices:
        push = 1 + jag * noise.noise(v.co * 1.3 + Vector((seed, 0, 0))) + jag * 0.5 * noise.noise(v.co * 3.1 + Vector((0, seed, 0)))
        v.co = Vector((v.co.x * stretch[0], v.co.y * stretch[1], v.co.z * stretch[2])) * push * size
    thing.location = at
    thing.data.materials.append(mat)
    return thing


# --- the castle ------------------------------------------------------------------------------
def crown(x, y, z, radius, sides, step=2):
    for i in range(0, sides, step):
        a = math.tau * (i + 0.5) / sides
        box((x + radius * math.cos(a), y + radius * math.sin(a), z), (0.55, 0.55, 0.9), CASTLE, a)


def tower(x, y, radius, height, roof=None, lights=()):
    z = ground(x, y) - 2.5
    lathe((x, y, z), [(radius * 1.18, 0), (radius * 1.1, 3.4), (radius, 4), (radius, height), (radius * 1.22, height + 0.9), (radius * 1.22, height + 1.7)], CASTLE, 14)
    top = z + height + 1.7
    if roof:
        lathe((x, y, top), [(radius * 1.42, -0.1), (radius * 0.72, roof * 0.42), (0.04, roof)], SLATE, 14)
        lathe((x, y, top + roof - 0.3), [(0.05, 0), (0.05, 1.8)], IRON, 5)
        mesh("flag", [(0, 0, 0), (1.9, 0.2, -0.35), (0, 0, -0.95)], [(0, 1, 2)], HEATHER, (x, y, top + roof + 1.4))
    else: crown(x, y, top + 0.35, radius * 1.1, 14)
    for angle, up in lights:
        a = -math.pi / 2 + angle
        box((x + radius * 1.0 * math.cos(a), y + radius * 1.0 * math.sin(a), z + up), (0.18, 0.62, 1.25), LAMP, a)


def wall(x1, y1, x2, y2, height):
    length, turn = math.hypot(x2 - x1, y2 - y1), math.atan2(y2 - y1, x2 - x1)
    x, y = (x1 + x2) / 2, (y1 + y2) / 2
    z = min(ground(x1, y1), ground(x2, y2)) - 2
    box((x, y, z + height / 2), (length, 1.6, height), CASTLE, turn)
    for i in range(int(length / 1.5)):
        t = (i + 0.5) / int(length / 1.5) - 0.5
        box((x + t * length * math.cos(turn), y + t * length * math.sin(turn), z + height + 0.4), (0.8, 1.7, 0.9), CASTLE, turn)


def castle():
    y = GATE
    tower(-6.2, y, 3.0, 15, None, [(0.2, 9), (-0.35, 11.5)])
    tower(6.2, y, 3.0, 15, None, [(-0.2, 9), (0.35, 11.5)])
    z = ground(0, y) - 1
    box((0, y + 0.6, z + 6.5), (9, 3, 13), CASTLE)
    for i in range(6): box((-3.75 + i * 1.5, y - 0.8, z + 13.4), (0.8, 0.8, 0.9), CASTLE)
    # The gate, open, with light behind it.
    arch = [(-2.1, 0, 0)] + [(-2.1 * math.cos(math.pi * i / 10), 0, 4.2 + 2.1 * math.sin(math.pi * i / 10)) for i in range(11)] + [(2.1, 0, 0)]
    mesh("gate", arch, [tuple(range(len(arch)))], LAMP, (0, y - 0.95, z + 0.6))
    for i in range(-2, 3): box((i * 0.75, y - 1.05, z + 4.4), (0.1, 0.1, 4.6), IRON)
    for h in (3.2, 4.4, 5.6): box((0, y - 1.05, z + h), (4, 0.1, 0.1), IRON)
    lamp_light((0, y - 4, z + 4), (1, 0.5, 0.18), 1800, 1.5)
    # Curtain walls, corner towers and the keep behind.
    for side in (-1, 1):
        wall(side * 8.5, y + 0.5, side * 23, y + 5, 11)
        wall(side * 25, y + 5, side * 40, y + 14, 10)
        tower(side * 24, y + 5, 3.4, 19 + side, 10, [(-side * 0.35, 9), (-side * 0.1, 14), (side * 0.5, 12)])
        tower(side * 40, y + 14, 3.2, 13 - side, 8, [(-side * 0.6, 8)])
        tower(side * 15, y + 16, 3.0, 25 + side * 2, 12, [(-side * 0.3, 17), (-side * 0.2, 22)])
    tower(-3.5, y + 24, 5.2, 34, 15, [(0.3, 24), (-0.3, 28), (0.1, 30)])
    tower(5.5, y + 20, 3.0, 30, 11, [(-0.3, 24)])
    box((0, y + 20, ground(0, y) + 10), (26, 9, 24), CASTLE)


# --- the near things -------------------------------------------------------------------------
def standing_stone(x, y, height, seed, lean=0.0):
    z = ground(x, y)
    thing = boulder((x, y, z + height * 0.42), 1, STONE_PLAIN, (0.62, 0.42, height * 0.56), 0.22, seed)
    thing.rotation_euler = (0.02, lean, random.uniform(-0.3, 0.3))
    # A rune: a ring with a mark through it, just proud of the face that looks at us.
    front = y - 0.62
    for k in range(3):
        up = z + height * (0.42 + 0.18 * k)
        mark(x + lean * height * 0.2, front, up, k + seed)
    lamp_light((x, y - 1.6, z + height * 0.45), TEAL, 30, 0.5)


def mark(x, y, z, kind):
    s = 0.13
    lines = [[(0, -s * 1.5), (0, s * 1.5), (s * 1.2, s * .5), (0, -s * .3)], [(-s, -s), (s, s), (0, s * 1.6), (-s, s), (s, -s)], [(-s, s * 1.4), (0, 0), (s, s * 1.4), (0, 0), (0, -s * 1.4)], [(-s, -s), (0, s * 1.5), (s, -s), (-s, -s)]][kind % 4]
    for (x1, z1), (x2, z2) in zip(lines, lines[1:]):
        long, turn = math.hypot(x2 - x1, z2 - z1), math.atan2(z2 - z1, x2 - x1)
        bar = box((x + (x1 + x2) / 2, y, z + (z1 + z2) / 2), (long + 0.03, 0.05, 0.045), RUNE)
        bar.rotation_euler.y = -turn


STONE_PLAIN = material("menhir", (0.08, 0.08, 0.10), (0.25, 0.24, 0.27), 2.4, bump=1.0)


def tree(x, y, size, seed):
    rnd = random.Random(seed)

    def limb(at, way, length, thick, depth):
        points, here, way = [at], at, way.copy()
        for _ in range(4):
            way = (way + Vector((rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), rnd.uniform(-.1, .22)))).normalized()
            here = here + way * length / 4
            points.append(here)
        curve = bpy.data.curves.new("limb", "CURVE")
        curve.dimensions, curve.bevel_depth, curve.bevel_resolution = "3D", thick, 1
        line = curve.splines.new("POLY")
        line.points.add(len(points) - 1)
        for i, p in enumerate(points):
            line.points[i].co = (*p, 1)
            line.points[i].radius = 1 - 0.55 * i / (len(points) - 1)
        curve.materials.append(WOOD)
        scene.collection.objects.link(bpy.data.objects.new("limb", curve))
        if depth:
            for i in range(2, 5):
                for _ in range(2 if i == 4 else 1):
                    limb(points[i], (way + Vector((rnd.uniform(-1.1, 1.1), rnd.uniform(-.7, .7), rnd.uniform(-.1, .7)))).normalized(), length * rnd.uniform(.5, .72), thick * (1 - 0.13 * i) * 0.62, depth - 1)
    limb(Vector((x, y, ground(x, y) - 0.3)), Vector((rnd.uniform(-.15, .15), 0, 1)), size, size * 0.055, 4)


def fire_bowl(x, y, top):
    """A pillar whose bowl stands `top` high, with a cold blue fire in it."""
    base = -0.35
    box((x, y, base + 0.25), (1.75, 1.75, 0.5), STONE, 0, 0.06)
    box((x, y, base + 0.68), (1.45, 1.45, 0.4), STONE, 0, 0.06)
    shaft = top - 0.9 - (base + 0.85)
    box((x, y, base + 0.85 + shaft / 2), (1.02, 1.02, shaft), STONE, 0, 0.07)
    box((x, y, top - 0.8), (1.5, 1.5, 0.26), STONE, 0, 0.05)
    box((x, y, top - 0.6), (1.2, 1.2, 0.2), STONE, 0, 0.04)
    # Carved on the front: a crescent moon over a rune.
    for k in range(3): mark(x, y - 0.54, base + 1.5 + k * (shaft - 1.1) / 2.4, k)
    lathe((x, y, top - 0.52), [(0.34, 0), (0.5, 0.08), (0.86, 0.38), (0.98, 0.6), (1.04, 0.62), (1.0, 0.7), (0.84, 0.6)], IRON, 20, True)
    lathe((x, y, top - 0.02), [(0.84, 0), (0.6, 0.12), (0.2, 0.2)], COAL, 14)
    for i in range(4):
        a = math.tau * (i + 0.5) / 4
        lathe((x + 0.99 * math.cos(a), y + 0.99 * math.sin(a), top - 0.1), [(0.07, 0), (0.09, 0.2), (0.01, 0.62)], IRON, 6)
    lamp_light((x, y - 0.15, top + 1.0), TEAL, 420, 0.45)
    lamp_light((x, y - 2.2, top + 0.6), TEAL, 60, 0.6)


def terrace():
    """The flagstones we stand on, and steps down to the moor."""
    for row in range(4):
        x = -9.4 + (row % 2) * 0.7
        while x < 9.4:
            wide = random.uniform(1.3, 2.1)
            box((x + wide / 2, -13.6 + row * 1.5, -0.42 + random.uniform(-.03, .03)), (wide - 0.06, 1.44, 0.3), STONE_PLAIN, 0, 0.05)
            x += wide
    for step in range(3): box((0, -7.35 + step * 0.55, -0.55 - step * 0.16), (9 + step * 0.4, 0.6, 0.24), STONE_PLAIN, 0, 0.04)
    for side in (-1, 1):
        box((side * 7.5, -7.4, -0.1), (5.2, 0.55, 0.75), STONE, 0, 0.05)
        box((side * 7.5, -7.4, 0.34), (5.4, 0.75, 0.16), STONE_PLAIN, 0, 0.04)


# --- the sky ---------------------------------------------------------------------------------
def sky(moon, size):
    world = bpy.data.worlds.new("dusk")
    scene.world = world
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    place, split, ramp = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeSeparateXYZ"), nodes.new("ShaderNodeValToRGB")
    links.new(place.outputs["Generated"], split.inputs[0])
    links.new(split.outputs["Z"], ramp.inputs["Fac"])
    stops = [(0.0, (0.95, 0.33, 0.13)), (0.07, (0.72, 0.20, 0.20)), (0.17, (0.30, 0.10, 0.27)), (0.34, (0.085, 0.05, 0.19)), (0.7, (0.018, 0.018, 0.07))]
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (*stops[0][1], 1), (*stops[-1][1], 1)
    ramp.color_ramp.elements[1].position = stops[-1][0]
    for at, colour in stops[1:-1]: ramp.color_ramp.elements.new(at).color = (*colour, 1)
    # Long torn clouds: stretched sideways, lit from below.
    stretch, cloud, cut = nodes.new("ShaderNodeMapping"), nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeValToRGB")
    stretch.inputs["Scale"].default_value = (2.2, 2.2, 13)
    cloud.inputs["Scale"].default_value, cloud.inputs["Detail"].default_value, cloud.inputs["Distortion"].default_value = 1.7, 9, 0.5
    cut.color_ramp.elements[0].position, cut.color_ramp.elements[1].position = 0.5, 0.72
    links.new(place.outputs["Generated"], stretch.inputs[0]); links.new(stretch.outputs[0], cloud.inputs["Vector"]); links.new(cloud.outputs["Fac"], cut.inputs["Fac"])
    tint = nodes.new("ShaderNodeValToRGB")
    tint.color_ramp.elements[0].color, tint.color_ramp.elements[1].color = (0.80, 0.22, 0.17, 1), (0.10, 0.055, 0.16, 1)
    tint.color_ramp.elements[0].position, tint.color_ramp.elements[1].position = 0.03, 0.38
    links.new(split.outputs["Z"], tint.inputs["Fac"])
    mix = nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    links.new(cut.outputs["Color"], mix.inputs[0]); links.new(ramp.outputs["Color"], mix.inputs[6]); links.new(tint.outputs["Color"], mix.inputs[7])
    # Stars, high up only.
    stars, few, high, both = nodes.new("ShaderNodeTexVoronoi"), nodes.new("ShaderNodeMapRange"), nodes.new("ShaderNodeMapRange"), nodes.new("ShaderNodeMath")
    stars.inputs["Scale"].default_value = 95
    links.new(place.outputs["Generated"], stars.inputs["Vector"]); links.new(stars.outputs["Distance"], few.inputs["Value"])
    few.inputs["From Min"].default_value, few.inputs["From Max"].default_value, few.inputs["To Min"].default_value, few.inputs["To Max"].default_value = 0.03, 0.075, 1, 0
    links.new(split.outputs["Z"], high.inputs["Value"])
    high.inputs["From Min"].default_value, high.inputs["From Max"].default_value = 0.16, 0.45
    both.operation = "MULTIPLY"
    links.new(few.outputs[0], both.inputs[0]); links.new(high.outputs[0], both.inputs[1])
    add = nodes.new("ShaderNodeMix"); add.data_type, add.blend_type = "RGBA", "ADD"
    links.new(both.outputs[0], add.inputs[0]); links.new(mix.outputs[2], add.inputs[6]); add.inputs[7].default_value = (0.75, 0.8, 1, 1)
    back = nodes["Background"]
    links.new(add.outputs[2], back.inputs["Color"])
    back.inputs["Strength"].default_value = 0.85

    # The moon: a disc far off, with seas on it, and a soft ring of light around it.
    def disc(radius, build, nearer=0):
        eye = (Vector((0, -20, 6)) - moon).normalized()
        thing = lathe((0, 0, 0), [(radius, 0), (radius, 0.01)], build, 64)
        thing.location = moon + eye * nearer
        thing.rotation_euler = eye.to_track_quat("Z", "Y").to_euler()
        thing.visible_diffuse = thing.visible_glossy = thing.visible_shadow = False
    face = bpy.data.materials.new("moon"); face.use_nodes = True
    n, l = face.node_tree.nodes, face.node_tree.links
    n.clear()
    out, glow, seas, shade, coords = n.new("ShaderNodeOutputMaterial"), n.new("ShaderNodeEmission"), n.new("ShaderNodeTexNoise"), n.new("ShaderNodeValToRGB"), n.new("ShaderNodeTexCoord")
    seas.inputs["Scale"].default_value, seas.inputs["Detail"].default_value = 2.6 / size, 7
    shade.color_ramp.elements[0].position, shade.color_ramp.elements[1].position = 0.40, 0.60
    shade.color_ramp.elements[0].color, shade.color_ramp.elements[1].color = (0.40, 0.36, 0.44, 1), (0.95, 0.84, 0.74, 1)
    l.new(coords.outputs["Object"], seas.inputs["Vector"]); l.new(seas.outputs["Fac"], shade.inputs["Fac"]); l.new(shade.outputs["Color"], glow.inputs["Color"])
    glow.inputs["Strength"].default_value = 0.95
    l.new(glow.outputs[0], out.inputs["Surface"])
    disc(size, face)
    ring = bpy.data.materials.new("ring"); ring.use_nodes = True
    n, l = ring.node_tree.nodes, ring.node_tree.links
    n.clear()
    out, glow, clear, blend, coords, far, fade = n.new("ShaderNodeOutputMaterial"), n.new("ShaderNodeEmission"), n.new("ShaderNodeBsdfTransparent"), n.new("ShaderNodeAddShader"), n.new("ShaderNodeTexCoord"), n.new("ShaderNodeVectorMath"), n.new("ShaderNodeMapRange")
    far.operation = "LENGTH"
    l.new(coords.outputs["Object"], far.inputs[0]); l.new(far.outputs["Value"], fade.inputs["Value"])
    # It dies away quickly at first and then slowly, so that nobody sees where it ends.
    fade.inputs["From Min"].default_value, fade.inputs["From Max"].default_value, fade.inputs["To Min"].default_value, fade.inputs["To Max"].default_value = size * 0.6, size * 4, 1, 0
    drop, dim = n.new("ShaderNodeMath"), n.new("ShaderNodeMath")
    drop.operation, drop.inputs[1].default_value = "POWER", 3.2
    dim.operation, dim.inputs[1].default_value = "MULTIPLY", 0.34
    l.new(fade.outputs[0], drop.inputs[0]); l.new(drop.outputs[0], dim.inputs[0])
    glow.inputs["Color"].default_value = (0.95, 0.62, 0.55, 1)
    l.new(dim.outputs[0], glow.inputs["Strength"]); l.new(glow.outputs[0], blend.inputs[0]); l.new(clear.outputs[0], blend.inputs[1]); l.new(blend.outputs[0], out.inputs["Surface"])
    disc(size * 4, ring, 2)


def hills():
    for y, high, seed in ((120, 13, 1), (165, 24, 2), (215, 37, 3)):
        points, faces, count = [], [], 160
        for i in range(count):
            x = (i / (count - 1) - 0.5) * 520
            top = high * (0.55 + 0.6 * noise.noise(Vector((x * 0.013, seed * 7, 0))) + 0.18 * noise.noise(Vector((x * 0.06, seed * 7, 4))))
            points += [(x, y, -20), (x, y + 6, top)]
        faces = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(count - 1)]
        mesh("hills", points, faces, HILL)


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


def build():
    land(); tufts(); hills(); castle()
    for i in range(46):
        y = random.uniform(-4, 45); x = random.choice((-1, 1)) * random.uniform(4, 13 + y * 0.8)
        boulder((x, y, ground(x, y)), random.uniform(0.2, 0.75), ROCK, (1.2, 1, 0.7), 0.35, i)
    sun((0.70, 0.30, -0.30), (1.0, 0.46, 0.22), 6.0)
    sun((-0.4, 0.75, -0.55), (0.42, 0.45, 0.95), 0.75, 0.6)
    if SHOT == "login":
        eye = Vector((0, -26, 3.55))
        cam = camera(eye, (0, 40, 5.6), 34)
        # The bowls go where the game draws its flames: 42 in from each side of the 765-wide
        # middle, and 252 down, of a picture 1089 by 503.
        away = 13.2
        half = away * (cam.data.sensor_width / 2) / cam.data.lens
        tilt = math.atan2(5.6 - eye.z, 40 - eye.y)
        x, up = half * (885 / 544.5 - 1), half * (251.5 - 258) / 544.5
        top = eye.z + away * math.sin(tilt) + up * math.cos(tilt)
        for side in (-1, 1): fire_bowl(side * x, eye.y + away, top)
        terrace()
        for n, (x, y, h, lean) in enumerate([(-5.9, 0.5, 3.7, 0.05), (6.1, 0.9, 3.9, -0.06), (-9.6, 9, 4.2, -0.05), (10.0, 10, 4.0, 0.07), (-13.4, 1.5, 4.0, 0.06), (13.6, 1, 4.2, -0.05), (-15.5, 21, 4.6, 0.05), (16, 22, 4.6, -0.03)]): standing_stone(x, y, h, n, lean)
        tree(-13.2, -3.5, 5.6, 5); tree(13.6, -2.8, 6.0, 12); tree(-19, 10, 5, 21); tree(20, 12, 5, 9)
        ravens([(-21, 45, 27, 1.0), (-24, 46, 29, .8), (-18, 45, 30.5, .7), (26, 48, 31, .9), (23, 48, 33, .7)])
        sky(Vector((0, 420, 122)), 44)
    else:
        camera((-17, -22, 6.4), (10, 60, 14.0), 33)
        for n, (x, y, h, lean) in enumerate([(-13.5, -11, 3.9, 0.05), (-9.2, -4, 3.9, -0.04), (-15, 1, 4.0, -0.05), (-5.5, 5, 4.2, 0.07), (-17, 10, 4.4, 0.05), (-9, 13, 4.4, -0.03)]): standing_stone(x, y, h, n, lean)
        tree(-24.5, -7, 6.4, 5); tree(5.8, -15, 5.4, 12); tree(24, 8, 5, 9)
        ravens([(6, 45, 33, 1.1), (3, 46, 35, .8), (9, 45, 36.5, .8), (30, 48, 32, .9)])
        sky(Vector((285, 420, 112)), 42)


build()
scene.render.engine = "CYCLES"
scene.cycles.samples, scene.cycles.use_denoising = SAMPLES, True
scene.cycles.max_bounces = 4
scene.cycles.sample_clamp_indirect = 3
scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Punchy"
scene.view_settings.exposure = 0.55
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
