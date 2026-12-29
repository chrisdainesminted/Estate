"""Makes the server's mark, `art/mark.svg`, a solid thing: cut black metal with burning eyes, on nothing.

    pip install numpy scipy pillow && python rsps/title/dragon.py [out.png] [size]
"""
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

HERE = Path(__file__).parent
OUT = sys.argv[1] if len(sys.argv) > 1 else HERE / "art/dragon.png"
SIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 1024
N = 1800
LEFT, TOP, WIDE = -320, 160, 640  # the part of the drawing that is in the picture
UNIT = N / WIDE
FINE = 2400 / N  # the lengths below are for a picture of 2400
SLOPE = 0.95
BASE, LAMP, BACK = np.array([0.010, 0.010, 0.013]), np.array([1, 1, 1.05]), np.array([0.55, 0.60, 0.72])


def outline(d):
    points = []
    for letter, numbers in re.findall(r"([MLC])([^MLCZ]*)", d):
        xy = np.array(re.findall(r"-?[\d.]+", numbers), float).reshape(-1, 2)
        if letter != "C":
            points += list(xy)
            continue
        for a, b, c in xy.reshape(-1, 3, 2):
            t, start = np.linspace(0, 1, 160)[1:, None], points[-1]
            points += list(start * (1 - t) ** 3 + 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + c * t ** 3)
    return np.array(points)


def piece(points, line):
    """How much of each dot a shape covers, with its outline around it."""
    shape = Image.new("L", (N, N))
    ImageDraw.Draw(shape).polygon([tuple(p) for p in (points - (LEFT, TOP)) * UNIT], fill=1)
    return np.clip(line / 2 * UNIT + 0.5 - nd.distance_transform_edt(np.asarray(shape) == 0), 0, 1)


half = [(outline(d), float(w)) for w, d in re.findall(r'stroke-width="(\d+)" d="([^"]+)"', (HERE / "art/mark.svg").read_text())[:3]]
horn, eye, small = [np.maximum(piece(p, w), piece(p * (-1, 1), w)) for p, w in half]
shape = np.maximum(np.maximum(horn, eye), small).astype(np.float32)
inside = shape > 0.5
edge = nd.distance_transform_edt(inside).astype(np.float32) * FINE

# Two slopes that meet in a ridge along the middle of each piece.
gy, gx = np.gradient(nd.gaussian_filter(edge, 3) * SLOPE)
gy, gx = gy / FINE, gx / FINE
faces, _ = nd.label((np.hypot(gx, gy) > 0.8 * SLOPE) & inside)
ax, ay, done = np.zeros_like(gx), np.zeros_like(gx), np.zeros_like(gx)
for number, box in enumerate(nd.find_objects(faces), 1):  # each slope by itself, so that the ridges stay sharp
    box = tuple(slice(max(0, s.start - 60), s.stop + 60) for s in box)
    face = (faces[box] == number).astype(np.float32)
    if face.sum() < 150:
        continue
    near = nd.gaussian_filter(face, 16) + 1e-6
    x, y = (nd.gaussian_filter(g[box] * face, 16) / near for g in (gx, gy))
    far = np.hypot(x, y) + 1e-6
    ax[box] += face * x / far * SLOPE
    ay[box] += face * y / far * SLOPE
    done[box] += face
rest = 1 - nd.gaussian_filter(done, 1.2)
normal = np.dstack([-(nd.gaussian_filter(ax, 1.2) + gx * rest), nd.gaussian_filter(ay, 1.2) + gy * rest, np.ones_like(gx)])
normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
seen = 2 * normal[..., 2:3] * normal - (0, 0, 1)


def lamp(towards, size, soft):
    """A soft lamp, as the metal mirrors it."""
    angle = np.arccos(np.clip(seen @ (np.array(towards) / np.linalg.norm(towards)), -1, 1))
    return (np.clip((size - angle) / soft, 0, 1) ** 1.5)[..., None]


down = (np.mgrid[0:N, 0:N][0] / N)[..., None]
metal = BASE * (1 + 1.2 * np.clip(normal @ np.array([-0.45, 0.75, 0.5]), 0, 1)[..., None])
metal = metal + LAMP * (1.25 * lamp([-0.5, 0.85, 0.25], 0.75, 0.7) * (1.05 - 0.6 * down) + 0.16 * lamp([0.75, 0.55, 0.2], 0.8, 0.8))
metal = metal + BACK * 0.42 * lamp([0.55, -0.85, 0.05], 0.8, 0.75) * (0.35 + 0.9 * down)
metal = metal + LAMP * 0.10 * np.clip(1 - edge / 5, 0, 1)[..., None]
metal = metal / (1 + 0.25 * metal)

core = np.clip(edge / 62, 0, 1)[..., None] ** 1.3
ember = (np.array([0.62, 0.05, 0]) * (1 - core) + np.array([1.25, 0.42, 0.03]) * core) * (0.80 + 0.9 * np.clip(metal.mean(-1, keepdims=True), 0, 1))
burning = nd.maximum_filter(eye, 5)[..., None]
front = metal * (1 - burning) + ember * burning

# How thick it is, seen a little from above.
DEEP = 40
sides, under = np.zeros((N, N, 3)), np.zeros_like(shape)
for k in range(DEEP, 0, -1):
    layer = np.zeros_like(shape)
    layer[k:] = shape[:-k]
    sides = sides * (1 - layer[..., None]) + layer[..., None] * (BASE + BACK * (0.10 * (1 - k / DEEP) ** 2 + 0.16 * (k > DEEP - 5)))
    under = np.maximum(under, layer)
colour = np.clip(sides * (1 - shape[..., None]) + front * shape[..., None], 0, 1) ** (1 / 1.9)
picture = np.dstack([colour, np.maximum(under, shape)])
Image.fromarray((picture * 255).round().astype("uint8"), "RGBA").resize((SIZE, SIZE), Image.LANCZOS).save(OUT, optimize=True)
