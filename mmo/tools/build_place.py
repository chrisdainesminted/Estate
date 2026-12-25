"""Prepares sky, ground, bark, rock and foliage pictures in public/assets.

  npm pack aframe-enviropacks && tar xzf aframe-enviropacks-*.tgz
  python3 tools/build_place.py package/asset public/assets

Photos and scans are CC0 from Poly Haven and ambientCG. Needs numpy and pillow.
"""
import json, math, random, sys
import numpy as np
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS = None
SRC, OUT = sys.argv[1], sys.argv[2]

def save(im, name, q=84): im.save(f'{OUT}/{name}', quality=q); return im
def paint(im, r=5, wrap=True):
    """Kuwahara filter: every pixel takes the calmest neighbouring patch, which looks like brush strokes."""
    a = np.pad(np.asarray(im).astype(np.float64), ((2 * r, 2 * r), (2 * r, 2 * r), (0, 0)), 'wrap' if wrap else 'edge')
    n = r + 1
    def patch(v): # mean of each n x n square, named by its top left corner
        s = np.pad(v.cumsum(0).cumsum(1), ((1, 0), (1, 0)) + ((0, 0),) * (v.ndim - 2)); return (s[n:, n:] - s[:-n, n:] - s[n:, :-n] + s[:-n, :-n]) / (n * n)
    lum = a @ [.3, .59, .11]; mean = patch(a); var = patch(lum * lum) - patch(lum) ** 2
    h, w = im.size[1], im.size[0]; best = np.full((h, w), np.inf); out = np.zeros((h, w, 3))
    for dy in (r, 2 * r):
        for dx in (r, 2 * r):
            v = var[dy:dy + h, dx:dx + w]; k = v < best; best[k] = v[k]; out[k] = mean[dy:dy + h, dx:dx + w][k]
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
def scan(folder, name, size=1024, kinds=('diff', 'nor', 'rough')):
    for k in kinds:
        im = Image.open(f'{SRC}/{folder}_2k_jpg/{folder}_{k}_2k.jpg').convert('L' if k == 'rough' else 'RGB').resize((size, size), Image.LANCZOS)
        if k == 'diff': im = paint(im.resize((512, 512), Image.LANCZOS), 4).resize((size, size), Image.BICUBIC)
        if k == 'nor': im = im.resize((256, 256), Image.LANCZOS).resize((size, size), Image.BICUBIC)
        save(im, f'{name}_{k}.jpg', 88 if k == 'nor' else 82)
scan('aerial_grass_rock', 'grass'); scan('rock_05', 'dirt'); scan('sandstone_cracks', 'stone'); scan('mossy_rock', 'rock')
scan('bark_brown_02', 'bark'); scan('brown_planks_04', 'planks')

# The sky we see: the top half of the photo. Its ground is hidden by our own.
sky = Image.open(f'{SRC}/backstops/abandoned_tank_farm_02.jpg').convert('RGB')
w, h = sky.size
save(paint(sky.crop((0, 0, w, h // 2)).resize((2048, 512), Image.LANCZOS), 4, False).resize((4096, 1024), Image.BICUBIC), 'sky.jpg', 86)

# The light it gives: a small copy of the HDR photo, plus where the sun is.
b = open(f'{SRC}/hdris/abandoned_tank_farm_02_2k.hdr', 'rb').read()
i = b.index(b'\n\n') + 2; e = b.index(b'\n', i); H, W = int(b[i:e].split()[1]), int(b[i:e].split()[3]); p = e + 1
rgbe = np.zeros((H, W, 4), np.uint8)
for y in range(H):
    assert b[p:p + 2] == b'\2\2'; p += 4
    for c in range(4):
        x = 0
        while x < W:
            n = b[p]; p += 1
            if n > 128: rgbe[y, x:x + n - 128, c] = b[p]; p += 1; x += n - 128
            else: rgbe[y, x:x + n, c] = np.frombuffer(b, np.uint8, n, p); p += n; x += n
hdr = rgbe[..., :3] * np.where(rgbe[..., 3:] > 0, 2.0 ** (rgbe[..., 3:].astype(float) - 136), 0)
lum = hdr.sum(2).reshape(H // 8, 8, W // 8, 8).mean((1, 3)); sy, sx = (c * 8 + 4 for c in np.unravel_index(np.argmax(lum), lum.shape))
u, v = (sx + .5) / W, (sy + .5) / H
phi, th = (u - .5) * 2 * math.pi, v * math.pi # matches three.js equirect lookup
sun = [math.cos(phi) * math.sin(th), math.cos(th), math.sin(phi) * math.sin(th)]
small = np.minimum(hdr, 12).reshape(256, H // 256, 512, W // 512, 3).mean((1, 3)) # the sun itself becomes a lamp
m = small.max(2); ex = np.ceil(np.log2(np.maximum(m, 1e-9))) ; k = 256 / 2.0 ** ex
out = np.dstack([np.clip(small * k[..., None], 0, 255), ex + 128]).astype(np.uint8)
open(f'{OUT}/light.hdr', 'wb').write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 256 +X 512\n' + out.tobytes())
hz = np.asarray(sky)[h // 2 - 220:h // 2 - 120].reshape(-1, 3).mean(0).round().astype(int).tolist()
json.dump(dict(sun=[round(x, 4) for x in sun], horizon=hz), open(f'{OUT}/sky.json', 'w')); print('sun', sun, 'horizon', hz)

# A spray of oak-like leaves, leaf by leaf.
random.seed(4); S = 1024
im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
def leaf(x, y, a, l, g):
    side, tone = [], [int(c * g) for c in (92, 138, 44)]
    for i in range(13):
        t = i / 12; w = l * .25 * math.sin(math.pi * t ** .8) * (1 + .22 * math.cos(t * 19)); side.append((t * l, w))
    at = lambda u, v: (x + math.cos(a) * u - math.sin(a) * v, y + math.sin(a) * u + math.cos(a) * v)
    d.polygon([at(u, v) for u, v in side] + [at(u, -v) for u, v in reversed(side)], fill=(*tone, 255))
    d.polygon([at(u, v) for u, v in side], fill=(*[int(c * .82) for c in tone], 255))
    d.line([at(0, 0), at(l * .95, 0)], fill=(*[min(255, int(c * 1.3)) for c in tone], 255), width=3)
def twig(x, y, a, l, deep):
    x2, y2 = x + math.cos(a) * l, y + math.sin(a) * l
    d.line((x, y, x2, y2), fill=(70, 54, 34, 255), width=4 + deep * 3)
    if deep:
        for i in range(5): t = .25 + i * .19; twig(x + (x2 - x) * t, y + (y2 - y) * t, a + (-1) ** i * random.uniform(.5, 1.1), l * random.uniform(.5, .68), deep - 1)
    for i in range(7 if deep else 9): t = random.uniform(.2, 1.02); leaf(x + (x2 - x) * t, y + (y2 - y) * t, a + random.uniform(-1.3, 1.3), random.uniform(64, 112), random.uniform(.68, 1.2))
for i in range(7): twig(S / 2, S / 2, i * .9 + random.uniform(-.2, .2), random.uniform(230, 300), 1)
im = im.resize((512, 512), Image.LANCZOS)
a = np.asarray(im).copy(); solid = a[..., 3] > 60 # bleed green outward, so edges don't go dark at a distance
a[..., :3] = np.where(solid[..., None], a[..., :3], [84, 124, 42]); Image.fromarray(a).save(f'{OUT}/leaves.png', optimize=True)
