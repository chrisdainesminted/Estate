"""Draws the chat icons of soft black and gold metal, from scratch, in Blender:
python icons/draw.py boss-slayer|achiever|prestige-<1|2|3>-<blue|red|gold>|veteran-<silver|gold> [size of the picture] [samples]   (needs bpy, shapely and pillow)
Leaves icons/art/<name>.png for the game page and icons/art/<name>-not-yet.png for who doesn't have it (prestige has one for all of its).
The Veteran's has a darker one for the pale chat instead, icons/art/<name>-chat.png."""
import math, os, re, sys, tempfile
import bpy
from mathutils import Vector
from PIL import Image, ImageEnhance, ImageOps
from shapely.affinity import rotate, scale, translate
from shapely.geometry import Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
which, size, samples = sys.argv[1], int((sys.argv + ["640"])[2] if len(sys.argv) > 2 else 640), int(sys.argv[3]) if len(sys.argv) > 3 else 32

# ---- the shapes, on a sheet about 100 wide with y going down ----
def outline(d):
    """The outline of M, L, Q and Z, as in an SVG."""
    t, out, i, c = re.findall(r"[MLQZ]|-?[\d.]+", d), [], 0, None
    while i < len(t):
        if t[i] in "MLQZ": c = t[i]; i += 1; continue
        if c in "ML": out.append((float(t[i]), float(t[i + 1]))); i += 2
        else:
            a, b, e = out[-1], (float(t[i]), float(t[i + 1])), (float(t[i + 2]), float(t[i + 3])); i += 4
            out += [tuple((1 - u) ** 2 * a[k] + 2 * u * (1 - u) * b[k] + u * u * e[k] for k in (0, 1)) for u in (j / 10 for j in range(1, 11))]
    return Polygon(out).buffer(0)
def both(*shapes):
    """Each shape and its mirror image."""
    shapes = [outline(s) if isinstance(s, str) else s for s in shapes]
    return [g for s in shapes for g in (s, scale(s, -1, 1, origin=(50, 0)))]

def boss():
    horns = both("M3,0 Q-6,32 22,45 L31,33 Q13,26 3,0", "M7,41 Q13,55 27,59 L31,50 Q17,50 7,41", "M17,60 Q22,70 32,72 L33,63 Q24,65 17,60")
    face = both("M36,17 Q45,17 49,27 L49,51 L34,38 Z", "M34,46 L45,55 L49,63 L49,94 L42,84 L41,74 L35,67 Z")
    return horns, face, (50, 30, .34)
def achiever():
    points = []
    for i in range(5):
        a = math.radians(-90 + 72 * i)
        for s in (-1, 1):
            b = a + s * math.pi / 5
            points.append(Polygon([(50, 34), (50 + 23 * math.cos(a), 34 + 23 * math.sin(a)), (50 + 9.5 * math.cos(b), 34 + 9.5 * math.sin(b))]))
    leaves = []
    for x, y, turn, long in ((40, 85, 196, 26), (27, 76, 222, 26), (17, 62, 244, 26), (12, 46, 262, 25), (12, 30, 280, 24)):
        leaves.append(translate(rotate(outline(f"M0,0 Q{long*.45},-9 {long},0 Q{long*.45},7 0,0"), turn, origin=(0, 0)), x, y))
        leaves.append(translate(rotate(outline(f"M0,0 Q{long*.4},-7 {long*.8},0 Q{long*.4},6 0,0"), turn + 62, origin=(0, 0)), x + 3, y - 3))
    return both(*leaves, "M49,92 Q30,88 20,66 Q34,84 49,87 Z"), [unary_union(points)], (50, 34, .42)
def prestige(times):
    """As many wings on each side as somebody has prestiged."""
    wings = ["M8,-6 Q-4,30 29,50 L33,36 Q14,24 8,-6", "M8,38 Q14,60 34,68 L35,55 Q18,52 8,38", "M18,66 Q24,80 40,84 L37,72 Q26,72 18,66"][:times]
    point = [translate(g, 0, (-7, -4, 0)[times - 1]).difference(STONE.buffer(3)) for g in both("M49.4,78 L41,72 L45,90 L49.4,100 Z")]
    return [g.difference(STONE.buffer(3)) for g in both(*wings)], point, (50, 38, 17)
def veteran():
    """The V two wings join in, and their feathers."""
    v = outline("M0,0 L33,19 L50,48 L67,19 L100,0 L98,6 L93,12 L72,24 L50,66 L28,24 L7,12 L2,6 Z")
    return [], [v, *both("M5,14.5 L26,26 L31,35 L17,30 L9,22 Z", "M12,28.5 L33,38 L37,46 L24,42.5 L16,36 Z", "M23,44.5 L38.5,49 L42,56 L32,54.5 L26,50 Z")], (50, 38, 0)
# The stone of a prestige is large and pointed. The others are small, with six sides.
LONG = 1.75; STONE = Polygon([(50, 38 - 17 * LONG), (67, 38), (50, 38 + 17 * LONG), (33, 38)])
pointed, plain = which.startswith("prestige"), which.startswith("veteran")
black, gold, (gx, gy, gr) = prestige(int(which.split("-")[1])) if pointed else {"boss-slayer": boss, "achiever": achiever}.get(which, veteran)()

# ---- the metal ----
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def mat(name, colour, metal, rough, glow=None, strength=0, coat=0, uneven=.12):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]
    b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value, b.inputs["Coat Weight"].default_value = metal, rough, coat
    t, w, r = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeTexNoise"), N.new("ShaderNodeValToRGB")
    w.inputs["Scale"].default_value, w.inputs["Detail"].default_value = 2.2, 6
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .3, .7
    r.color_ramp.elements[0].color = (*[v * (1 - uneven * 2) for v in colour], 1); r.color_ramp.elements[1].color = (*[min(1, v * (1 + uneven)) for v in colour], 1)
    L.new(t.outputs["Object"], w.inputs["Vector"]); L.new(w.outputs["Fac"], r.inputs["Fac"]); L.new(r.outputs["Color"], b.inputs["Base Color"])
    if glow: b.inputs["Emission Color"].default_value = (*glow, 1); b.inputs["Emission Strength"].default_value = strength
    return m
GOLD = mat("gold", {"veteran-silver": (.26, .31, .36), "veteran-gold": (.70, .33, .006)}.get(which, (.82, .47, .06)), .22, .6, uneven=.04)
ONYX = mat("onyx", (.014, .014, .02), 0, .75, uneven=.03)
GEM = None if plain else {
    "boss-slayer": lambda: mat("ruby", (.55, .01, .015), .5, .3, coat=.15),
    "achiever": lambda: mat("ice", (.05, .55, .8), .4, .2, (.02, .45, .8), .35, coat=.15),
    "blue": lambda: mat("blue", (.03, .22, .95), .25, .2, (.02, .2, 1), .22, coat=.15),
    "red": lambda: mat("red", (.8, .015, .02), .25, .2, (1, .02, .02), .16, coat=.15),
    "gold": lambda: mat("amber", (1, .36, .005), .35, .2, (1, .3, 0), .2, coat=.15),
}[which.split("-")[-1] if pointed else which]()
def add(data, m):
    data.materials.append(m); o = bpy.data.objects.new("o", data); sc.collection.objects.link(o); return o
def plate(loops, y, depth, bevel, m):
    c = bpy.data.curves.new("c", "CURVE"); c.dimensions = "2D"; c.fill_mode = "BOTH"; c.extrude, c.bevel_depth, c.bevel_resolution, c.offset = depth, bevel, 0, -bevel
    for points in loops:
        l = c.splines.new("POLY"); l.points.add(len(points) - 1); l.use_cyclic_u = True
        for i, (a, b) in enumerate(points): l.points[i].co = (a, b, 0, 1)
    o = add(c, m); o.rotation_euler.x = math.pi / 2; o.location.y = y

# A thin gold rim around everything; the star's leaves lie close, so theirs is smoothed less.
near = .5 if which == "achiever" else .8
rim = unary_union([g.buffer(1.7) for g in black + gold] + ([STONE.buffer(2.4, join_style=2)] if pointed else [])).buffer(near).buffer(-2 * near).buffer(near)
a, b, c, d = unary_union([rim, *black, *gold]).bounds; k = 8.9 / max(c - a, d - b)
at = lambda x, y: ((x - (a + c) / 2) * k, ((b + d) / 2 - y) * k)
for shapes, m, y, bevel in (([] if plain else [rim], GOLD, .05, .04), (black, ONYX, -.3, .08), (gold, GOLD, -.42, .09)):
    for nth, shape in enumerate(shapes):
        shape = shape.simplify(.08)
        for g in getattr(shape, "geoms", [shape]):
            if g.geom_type != "Polygon" or g.area < 1: continue
            g = orient(g, 1); plate([[at(*p) for p in ring.coords[:-1]] for ring in (g.exterior, *g.interiors)], y - nth * .006, .12, bevel, m)
(x, z), mesh = at(gx, gy), bpy.data.meshes.new("gem")
def cut(n, rx, rz, turn, y, deep, inner):
    """A stone of `n` sides, whose flat face is `inner` as large as its edge."""
    edge = lambda s: [(x + rx * s * math.cos(2 * math.pi * (i + turn) / n), z + rz * s * math.sin(2 * math.pi * (i + turn) / n)) for i in range(n)]
    mesh.from_pydata([(p, y, q) for p, q in edge(1)] + [(p, y - rx * deep, q) for p, q in edge(inner)], [], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))])
    mesh.update(); add(mesh, GEM); return edge
if pointed:
    edge = cut(4, gr * k, gr * k * LONG, 0, -.35, .42, .46)
    plate([edge(1.1), edge(.97)[::-1]], -.3, .12, .1, GOLD)
elif not plain:
    rx, rz = gr * 1.7, gr * 1.25 * 1.7
    cut(6, rx, rz, .5, -.95, .55, .55)
    ring = lambda grow: [(x + (rx + grow) * math.cos(2 * math.pi * (i + .5) / 6), z + (rz + grow) * math.sin(2 * math.pi * (i + .5) / 6)) for i in range(6)]
    plate([ring(.1), ring(-.02)[::-1]], -.92, .08, .03, GOLD)

# ---- the light and the picture ----
for place, sx, sy, power, colour in (((-5, -7, 8), 5, 3, 1500, (1, .93, .8)), ((8, -5, 2), 1.5, 8, 520, (1, .62, .4)), ((-9, -4, -2), 1.5, 8, 420, (.45, .55, 1)), ((0, -6, -8), 7, 2, 380, (.35, .75, 1)), ((2, -12, 3), 3, 3, 300, (1, 1, 1))):
    power, colour = power * .8, tuple(1 - (1 - one) * .45 for one in colour)
    l = bpy.data.lights.new("l", "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y, l.energy, l.color = sx, sy, power, colour
    o = bpy.data.objects.new("l", l); o.location = place; o.rotation_euler = (-Vector(place)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links
t, sp, r, mp = (N.new(f"ShaderNode{one}") for one in ("TexCoord", "SeparateXYZ", "ValToRGB", "MapRange")); mp.inputs[1].default_value = -1
L.new(t.outputs["Generated"], sp.inputs[0]); L.new(sp.outputs["Z"], mp.inputs[0]); L.new(mp.outputs[0], r.inputs[0]); L.new(r.outputs[0], N["Background"].inputs[0])
e = r.color_ramp.elements; e[0].color, e[1].color = (.03, .02, .07, 1), (1, .85, .65, 1); q = e.new(.48); q.color = (.10, .06, .14, 1); q = e.new(.62); q.color = (.55, .36, .28, 1)
cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = 10; o = bpy.data.objects.new("c", cam); o.location = (0, -20, 0); o.rotation_euler = (math.pi / 2, 0, 0); sc.collection.objects.link(o); sc.camera = o
sc.render.engine = "CYCLES"; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = size
raw = os.path.join(tempfile.mkdtemp(), "icon.png")
sc.view_settings.view_transform = "Standard"; sc.render.image_settings.file_format, sc.render.image_settings.color_mode, sc.render.filepath = "PNG", "RGBA", raw; bpy.ops.render.render(write_still=True)

image = Image.open(raw).convert("RGBA"); image = image.crop(image.getbbox()); alpha = image.getchannel("A")
# Chat pictures are at most 32 high, and no screen draws them more than ten times larger.
def save(colours, name): colours.putalpha(alpha); colours.thumbnail((320, 320), 3); colours.save(os.path.join(HERE, "art", name + ".png"), optimize=True)
save(ImageEnhance.Brightness(image.convert("RGB")).enhance(1.12), which)
if which in ("boss-slayer", "achiever", "prestige-3-gold"): save(ImageOps.colorize(ImageOps.grayscale(image.convert("RGB")), "#2b251f", "#6b6155"), ("prestige" if pointed else which) + "-not-yet")
if plain:
    darker = (.48, .53, .61) if which == "veteran-silver" else (.88, .72, .1)
    save(Image.merge("RGB", [band.point(lambda v, by=by: round(v * by * 1.12)) for band, by in zip(image.convert("RGB").split(), darker)]), which + "-chat")
