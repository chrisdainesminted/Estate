"""Paints UHD's textures. Needs pillow and numpy.

    python paint.py <hd.mjs> <folder with Poly Haven pictures: name.c.jpg, name.n.jpg>

Most are drawn from nothing (draw.py), in the colour the game has for that surface, with the grain of a photograph of
real stone, clay or wood worked in. The photographs are from polyhaven.com and are free for any use (CC0).
What is left of 117 HD's own pictures (BSD-2) is made sharper, with such a grain on top.
"""
import base64, io, json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
import draw
from draw import blur

SIZE = 512
rgb = lambda text: np.array([int(text[i:i + 2], 16) for i in (1, 3, 5)]) / 255
STONE, OLD, WOOD = "rock_boulder_dry", "rock_face_03", "rough_wood"

# name: (how, photograph for the grain, colour, quarter turns, settings)
DRAWN = {
    "wall-grey": ("stones", STONE, "#646059", 1, dict(seed=3, count=7, wide=3)),
    "wall-brown": ("stones", OLD, "#4d4327", 1, dict(seed=4, count=7, wide=3)),
    "wall-brown-flat": ("stones", OLD, "#4d4327", 0, dict(seed=4, count=7, wide=3)),
    "wall-sand": ("stones", STONE, "#a8935f", 1, dict(seed=9, count=5, wide=3, vary=.09, mortar=.55)),
    "bricks": ("stones", OLD, "#6a3f22", 0, dict(seed=6, count=8, wide=3, uneven=.04, bevel=.012, joint=.004, vary=.12)),
    "cave-blocks": ("stones", STONE, "#51493a", 0, dict(seed=21, count=3, wide=2, uneven=.25, vary=.08, bevel=.016)),
    "cobbles": ("cobbles", STONE, "#77706b", 0, dict(seed=5)),
    "roof-red": ("tiles", STONE, "#743a2a", 3, dict(seed=7, count=7, wide=5, curve=.45, arch=.035)),
    "roof-brown": ("tiles", STONE, "#453d34", 3, dict(seed=7, count=7, wide=5, curve=.45, arch=.035)),
    "roof-slate": ("tiles", STONE, "#5f5e53", 0, dict(seed=8, count=6, wide=5, uneven=.16, arch=.04, ragged=1)),
    "roof-moss": ("tiles", STONE, "#5d5b40", 0, dict(seed=8, count=6, wide=5, uneven=.16, arch=.04, ragged=1)),
    "roof-dark": ("tiles", STONE, "#2f3328", 0, dict(seed=8, count=6, wide=5, uneven=.16, arch=.04, ragged=1)),
    "roof-scales": ("tiles", OLD, "#3f2d14", 0, dict(seed=11, count=4, wide=4, arch=.2, curve=.2)),
    "planks-red": ("planks", WOOD, "#6b4229", 0, dict(seed=12, count=6)),
    "planks-floor": ("planks", WOOD, "#96642f", 1, dict(seed=13, count=5, wide=2, vary=.10)),
    "wood": ("planks", WOOD, "#573710", 0, dict(seed=14, count=4, joint=.0015, vary=.05, nails=False)),
}
for name, seed, colour, tip in [("green", 40, "#33400f", "#6f8f2a"), ("autumn", 40, "#4a2203", "#b0600e"), ("olive", 40, "#3e3705", "#857a1a"), ("moss", 40, "#363816", "#74762f"),
                                ("bright", 40, "#263f11", "#4f9027"), ("teal", 40, "#3a6450", "#76b39a"), ("dead", 40, "#25291f", "#4a5140"), ("yellow", 40, "#5a5114", "#aa9a2c"), ("brown", 40, "#40290d", "#805520"),
                                ("dark", 40, "#351812", "#6b3526")]:
    DRAWN[f"leaves-{name}"] = ("leaves", None, (colour, tip), 0, dict(seed=seed, cut=False))
    DRAWN[f"leaves-{name}-edge"] = ("leaves", None, (colour, tip), 0, dict(seed=seed + 1, cut=True))
DRAWN["leaves-willow-edge"] = ("fronds", None, ("#364312", "#75912f"), 0, dict(seed=60))
# The game's own numbers for its pictures -> ours. "world": laid over the ground as one piece, this many tiles wide.
GAME = {
    2: "wall-grey", 23: "wall-brown", 120: "wall-brown-flat", 35: "wall-sand", 44: "roof-brown", 3: "bricks", 125: "cave-blocks", 126: "cave-blocks", 46: "cobbles",
    6: "roof-red", 45: "roof-slate", 50: "roof-moss", 55: "roof-dark", 27: "roof-scales", 22: "planks-red", 51: "planks-floor", 16: "wood",
    60: "leaves-green", 8: "leaves-green-edge", 33: "leaves-autumn-edge", 41: "leaves-olive-edge", 123: "leaves-moss-edge", 124: "leaves-bright-edge", 128: "leaves-teal", 127: "leaves-teal-edge",
    89: "leaves-dead", 90: "leaves-dead-edge", 212: "leaves-yellow", 211: "leaves-yellow-edge", 214: "leaves-brown", 213: "leaves-brown-edge",
    210: "leaves-dark", 209: "leaves-dark-edge", 30: "leaves-willow-edge",
}
# HD's picture (by the name its bundle gives it today) -> how it is made. The game knows it by its print.
GROUND = {"v3": ("grass", dict(seed=31), .62, 2), "b0": ("pebbles", dict(seed=50, count=160), .65, 2), "f1": ("pebbles", dict(seed=51, count=700), .8, 2), "b1": (STONE, None, 1.1, 2), "U4": ("sand_01", None, 1.1, 2), "o0": ("pebbles", dict(seed=52, count=300), .8, 2)}
REFINE = {  # photograph for the grain, how strong, and whether it lies on its side
    "T4": (STONE, .13), "t6": (STONE, .13), "Ka": (STONE, .14), "S4": (WOOD, .15, 1), "ka": (WOOD, .13, 1), "a6": ("weathered_brown_planks", .12), "N3": (WOOD, .12, 1),
    "F2": (OLD, .16), "M3": (OLD, .16), "k1": (STONE, .12), "R4": (OLD, .13), "S3": (STONE, .16), "L4": (OLD, .13), "w3": (STONE, .12), "R6": (STONE, .12),
    "D4": ("pine_bark", .16), "Na": ("pine_bark", .16), "y2": (WOOD, .14), "C2": (WOOD, .12), "F0": ("white_plaster_02", .1), "R0": ("white_plaster_02", .1),
    "j0": (OLD, .12), "H3": (OLD, .12), "f4": (OLD, .12), "O0": (OLD, .12), "Fe": (STONE, .1),
}

def large(picture, n=SIZE):
    """Larger without a seam: with its neighbours around it."""
    a = np.asarray(picture); p = a.shape[0] // 4
    a = np.pad(a, ((p, p), (p, p)) + ((0, 0),) * (a.ndim - 2), mode="wrap"); s = n // picture.width
    b = Image.fromarray(a).resize((a.shape[1] * s, a.shape[0] * s), Image.LANCZOS)
    return np.asarray(b.crop((p * s, p * s, p * s + n, p * s + n))).astype(float) / 255
def half(a): return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4

grey = lambda a: a[..., :3] @ [.299, .587, .114]
def photo(folder, name, kind="c", n=SIZE): return np.asarray(Image.open(f"{folder}/{name}.{kind}.jpg").convert("RGB").resize((n, n), Image.LANCZOS)).astype(float) / 255
def grain(folder, name, n, radius):
    g = grey(photo(folder, name, "c", n)); g = g - blur(g, radius)
    return np.clip(g / g.std(), -2.6, 2.6)
def slopes(h, strength): return np.stack([np.roll(h, 1, 1) - np.roll(h, -1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0)], -1) * strength
def normal(xy):
    n = np.concatenate([xy, np.ones(xy.shape[:2] + (1,))], -1)
    return (n / np.linalg.norm(n, axis=-1, keepdims=True) + 1) / 2
def flat(n): v = n[..., :3] * 2 - 1; return v[..., :2] / np.maximum(v[..., 2:], .2)

def drawn(folder, how, name, colour, turns, settings):
    settings = dict(settings); seed = settings.pop("seed"); cover = None
    if name: shade, height = getattr(draw, how)(seed, grain(folder, name, draw.N, 14), **settings)
    else: shade, height, *more = getattr(draw, how)(seed, **settings); cover = more[0] if more else None
    # Edges stay as crisp as in the drawing, and every side is turned before the light is worked out.
    shade, height = np.rot90(half(shade), turns), np.rot90(half(height), turns)
    if how in ("leaves", "fronds"):
        a, b = map(rgb, colour); t = np.clip((shade - .3) / 1.15, 0, 1)[..., None]
        c = a * .38 * (1 - t) + (a * .72 + b * .38) * t
    else:
        c = rgb(colour) * (shade / shade.mean())[..., None]
        # A touch warmer or colder from stone to stone.
        c = c * (1 + .05 * np.clip(shade - 1, -1, 1)[..., None] * np.array([1, 0, -1]))
    n = normal(slopes(height, {"leaves": 2, "fronds": 2, "grass": 1.2}.get(how, 2.6)))
    if cover is not None: c = np.concatenate([c, half(cover)[..., None]], -1)
    return c, n

def ground(old, folder, name, settings, contrast):
    o = np.asarray(old.convert("RGB")).astype(float) / 255
    if settings:
        more = {"grain": grain(folder, OLD, draw.N, 14)} if name == "pebbles" else {}
        shade, height = getattr(draw, name)(**settings, **more); g = half(shade); g = (g / g.mean() - 1) * contrast; n = normal(slopes(half(height), 1.2))
    else:
        g = grey(photo(folder, name)); g = g - blur(g, 40); g = np.clip(g / g.std(), -2.6, 2.6) * .11 * contrast; n = photo(folder, name, "n")
    return o.reshape(-1, 3).mean(0) * (1 + g)[..., None], n

def refine(old, old_normal, folder, name, strength, lying=0):
    b = large(old.convert("RGB"))
    b = np.clip(b + 1.1 * (b - blur(b, 1.5)) + .35 * (b - blur(b, 6)), 0, 1)  # its edges, crisp again after the enlarging
    g, light = np.rot90(grain(folder, name, SIZE, 7), lying), grey(b)
    where = np.clip((blur(light, 2) - light.min()) / max(.05, np.percentile(light, 80) - light.min()), .25, 1)  # grooves stay dark and clean
    bumps = flat(large(old_normal.convert("RGB"))) if old_normal else slopes(blur(light, 1), 3)
    return b * (1 + strength * g * where)[..., None], normal(bumps * 1.25 + slopes(blur(g * where, .6), 1.5 * strength))

def mark(url):
    """A picture's print: its length and a small sum over it, quick for the game to make too."""
    h = 2166136261
    for i in range(0, len(url), 97): h = ((h ^ ord(url[i])) * 16777619) & 0xffffffff
    return f"{len(url)}-{h:08x}"

def save(name, pair):
    out = os.path.dirname(os.path.abspath(__file__))
    for a, part, q in ((pair[0], "", 88), (pair[1], "-bumps", 84)):
        Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f"{out}/{name}{part}.webp", quality=q, method=5)
def one(job):
    how, name, *rest = job
    save(name, globals()[how](*rest))

def main(bundle, folder):
    s = open(bundle).read()
    urls = {m[1]: m[2] for m in re.finditer(r'([\w$]+)="(data:image/\w+;base64,[A-Za-z0-9+/=]+)"', s)}
    normals = {m[1]: m[2] for m in re.finditer(r'file:([\w$]+),normal:([\w$]+)', s) if m[1] in urls and m[2] in urls}
    picture = lambda k: Image.open(io.BytesIO(base64.b64decode(urls[k].split(",")[1])))
    prints, jobs = {}, [("drawn", name, folder, *recipe) for name, recipe in DRAWN.items()]
    for i, (key, (name, settings, contrast, tiles)) in enumerate(GROUND.items(), 1):
        jobs.append(("ground", f"ground-{i}", picture(key), folder, name, settings, contrast)); prints[mark(urls[key])] = {"picture": f"ground-{i}", "tiles": tiles}
    for i, (key, recipe) in enumerate(REFINE.items(), 1):
        nk = normals.get(key)
        jobs.append(("refine", f"fine-{i}", picture(key), picture(nk) if nk else None, folder, *recipe)); prints[mark(urls[key])] = {"picture": f"fine-{i}", "tiles": 1}
    with ProcessPoolExecutor(3) as pool: list(pool.map(one, jobs))
    game = {id: {"picture": it, "tiles": 1} if isinstance(it, str) else {"picture": it[0], "tiles": it[1], "world": True} for id, it in GAME.items()}
    words = "".join(f"\nexport const {name}: Record<string, Entry> = {json.dumps(what, indent=2)};\n" for name, what in (("game", game), ("prints", prints)))
    with open(f"{os.path.dirname(os.path.abspath(__file__))}/list.ts", "w") as file:
        file.write(f"""// Written by paint.py: which picture goes in the place of which.

/** One of our pictures: its name, and over how many tiles it goes. `world`: laid over the ground as one piece. */
export type Entry = {{ picture: string; tiles: number; world?: boolean }};

/** `game`: by the game's own number of a picture. `prints`: by the print of one of HD's. */{words}""")

if __name__ == "__main__": main(*sys.argv[1:])
