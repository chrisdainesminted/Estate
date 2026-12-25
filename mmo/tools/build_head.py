"""Builds the character's head (public/head.json): face, eyes, brows and hair.

  npm pack ara3d-data && tar xzf ara3d-data-*.tgz
  python3 -I tools/build_head.py package/assets public/head.json

The face starts from the MakeHuman base head (CC0, public domain). Its sliders
give it the features we want, then it is carved into clean planes. The eyes,
brows, hair and all the colours are ours. Needs numpy, scipy, trimesh and embreex.
"""
import gzip, json, struct, sys
import numpy as np, trimesh

SRC, OUT = sys.argv[1:3]
rng = np.random.default_rng(4)

def load(name):
    d = gzip.decompress(open(f'{SRC}/{name}.pack', 'rb').read())
    n = struct.unpack('<I', d[4:8])[0]
    head, body, out = json.loads(d[8:8 + n]), d[8 + n:], {}
    for a in head['arrays']:
        out[a['name']] = np.frombuffer(body, np.dtype(a['type'].replace('Array', '').lower()), a['length'], a['offset'])
    return head['meta'], out
meta, base = load('base')
sliders, tg = load('targets')

def slider(name):
    s, n, k = sliders['targets'][name]
    d = np.zeros((meta['vertexCount'], 3)); at = np.cumsum(tg['idx'][s:s + n].astype(np.int64)) # stored as steps
    for i, c in enumerate('xyz'):
        v = tg[c + 'lo'][s:s + n].astype(np.uint16) | (tg[c + 'hi'][s:s + n].astype(np.uint16) << 8)
        d[at, i] = np.cumsum(v, dtype=np.uint16).astype(np.int16) * k
    return d

# ---- The face we want ----
FACE = {
    'macrodetails/caucasian-male-young': .6, 'macrodetails/asian-male-young': .4,
    'macrodetails/universal-male-young-averagemuscle-averageweight': 1, 'head/head-age-decr': .5,
    'head/head-rectangular': .35, 'head/head-square': .35,
    'chin/chin-width-incr': .5, 'chin/chin-height-incr': .4, 'chin/chin-prominent-incr': .55, 'chin/chin-bones-incr': 1, 'chin/chin-cleft-decr': .5,
    'cheek/*-cheek-bones-incr': .7, 'cheek/*-cheek-volume-decr': .35,
    'nose/nose-greek-incr': .5, 'nose/nose-width2-incr': .5, 'nose/nose-point-width-incr': .45, 'nose/nose-scale-vert-incr': .2, 'nose/nose-scale-depth-incr': .4, 'nose/nose-flaring-decr': .3, 'nose/nose-base-up': .2,
    'eyes/*-eye-scale-incr': 1.9, 'eyes/*-eye-height2-decr': .3, 'eyes/*-eye-bag-decr': 1, 'eyes/*-eye-corner2-up': .3, 'eyes/*-eye-trans-out': .15,
    'mouth/mouth-scale-horiz-incr': .5, 'mouth/mouth-lowerlip-volume-decr': .4, 'mouth/mouth-upperlip-volume-decr': .4, 'mouth/mouth-angles-up': .45, 'mouth/mouth-philtrum-volume-decr': .5, 'mouth/mouth-laugh-lines-out': .4,
    'neck/neck-scale-horiz-incr': .3, 'neck/neck-scale-depth-incr': .3, 'neck/neck-double-decr': .5, 'ears/*-ear-scale-decr': .1,
}
v = base['positions'].reshape(-1, 3).astype(float).copy()
for name, k in FACE.items():
    for n in ([name.replace('*', s) for s in 'lr'] if '*' in name else [name]): v += slider(n) * k
joint = lambda j: v[meta['joints'][j]].mean(0)
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
ease = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
near = lambda p, c, r: np.exp(-(((np.asarray(p) - c) / r) ** 2).sum(-1))
NECK = joint('neck01____head')
m, a = load('proxies/eyes_high-poly') # only to learn where the eyes sit and how big they are
q = (v[a['refs'].reshape(-1, 3)] * a['weights'].reshape(-1, 3, 1)).sum(1) + a['offsets'].reshape(-1, 3); q = q[q[:, 0] > 0]
BALL = np.ptp(q[:, 0]) / 2; EYE = np.array([(q[:, 0].min() + q[:, 0].max()) / 2, (q[:, 1].min() + q[:, 1].max()) / 2, q[:, 2].max() - BALL * 1.06])
for s in (1, -1): # big painted-hero eyes: swell everything around each eye
    c = EYE * [s, 1, 1]; k = BIG = .16; f = np.exp(-(((v[:, :2] - c[:2]) / [.30, .24]) ** 2).sum(1) ** 1.5) * (v[:, 2] > .8)
    v += (v - c) * [1, 1.1, .5] * (k * f)[:, None]
BALL *= 1 + BIG; EYE = EYE - [0, 0, BALL * BIG * .72]

quads = base['faceVerts'].reshape(-1, 4)
keep = (v[:, 1] > NECK[1] - 1.15) & (np.abs(v[:, 0]) < 1.7)
quads = quads[keep[quads].all(1)]
used, quads = np.unique(quads, return_inverse=True); quads = quads.reshape(-1, 4)
P = v[used]
T = np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]])
n = len(P)

# Which loose edges make up the rims of the eyes?
edges = np.sort(np.concatenate([quads[:, [i, (i + 1) % 4]] for i in range(4)]), 1)
edge, times = np.unique(edges, axis=0, return_counts=True)
rim = np.unique(edge[times == 1])
CHIN = P[(np.abs(P[:, 0]) < .1) & (P[:, 2] > 1.2) & (P[:, 1] < EYE[1] - .9)][:, 1].min()

# ---- Carve it into planes: smooth the skin, then pull it onto broad flat faces ----
link = [[] for _ in range(n)]
for a, b in edge: link[a].append(b); link[b].append(a)
size = np.array([len(l) for l in link]); flat = np.concatenate(link); start = np.repeat(np.arange(n), size)
def average(x): out = np.zeros_like(x); np.add.at(out, start, x[flat]); return out / size[:, None]
side = np.abs(P) * [1, 0, 0] + P * [0, 1, 1]
lids = near(side, EYE + [0, .05, .3], [.34, .17, .6]); ear = ease((np.abs(P[:, 0]) - .80) / .12) * near(side, [.95, EYE[1] - .25, .25], [.5, .6, .5]) ** .4
lipy, tip = EYE[1] - .75, EYE[1] - .45 # heights of the mouth and the tip of the nose
lips = near(P, [0, lipy, 1.6], [.42, .17, .6]); nose = near(P, [0, tip, 1.75], [.26, .2, .5])
soft = np.clip(1 - 1.0 * lids - .75 * lips - .55 * nose - ear, 0, 1)[:, None]; soft[rim] = 0
for _ in range(2): P = P + (average(P) - P) * .4 * soft
def planes(P, rounds=6, sharp=.3, wide=.17):
    c = P[T].mean(1); a = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); area = np.linalg.norm(a, axis=1); N = unit(a)
    tree = trimesh.Trimesh(c, process=False).kdtree; pairs = tree.query_pairs(wide * 1.6, output_type='ndarray')
    i, j = np.concatenate([pairs, pairs[:, ::-1]]).T
    w0 = area[j] * np.exp(-((c[i] - c[j]) ** 2).sum(1) / (2 * wide ** 2 / 2))
    for _ in range(rounds):
        w = w0 * np.exp(-((N[i] - N[j]) ** 2).sum(1) / (2 * sharp ** 2)); M = N * area[:, None]
        np.add.at(M, i, N[j] * w[:, None]); N = unit(M)
    for _ in range(14):
        c = P[T].mean(1); d = np.zeros_like(P); k = np.zeros(len(P))
        for q in range(3):
            move = N * ((c - P[T[:, q]]) * N).sum(1, keepdims=True); np.add.at(d, T[:, q], move); np.add.at(k, T[:, q], 1)
        P = P + d / k[:, None] * soft
    return P
P = planes(P)
under = near(P, [0, CHIN + .02, 1.25], [.75, .16, .7])[:, None] * soft # the edge of the jaw stays clean
for _ in range(6): P = P + (average(P) - P) * .5 * under
for _ in range(2): P = P + (average(P) - P) * .35 * soft

# ---- Colours, painted on the points ----
def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
def mix(a, b, t): return a + (b - a) * np.clip(t, 0, 1)[..., None]
parts = [] # each: points, triangles, colours, how far they follow [head, neck, chest]
side = np.abs(P) * [1, 0, 0] + P * [0, 1, 1]
C = np.tile(rgb('#f2a874'), (n, 1))
C = mix(C, rgb('#dc7a45'), .85 * near(side, [.6, EYE[1] - .5, 1.0], [.36, .34, .8])) # cheeks
C = mix(C, rgb('#e08a60'), .7 * near(P, [0, tip, 1.85], [.2, .16, .35])) # nose
C = mix(C, rgb('#c4714d'), .25 * near(side, EYE + [0, -.2, .3], [.36, .1, .6])) # under the eyes
C = mix(C, rgb('#b9683f'), .6 * near(side, EYE + [0, .10, .3], [.32, .07, .6])) # lids, in the shade of the brow
C = mix(C, rgb('#c96f49'), .7 * ear)
C = mix(C, rgb('#b8654a'), .8 * near(P, [0, lipy, 1.6], [.30, .075, .6])) # lips
C = mix(C, rgb('#c78558'), .5 * ease((lipy - .15 - P[:, 1]) / .5)) # jaw and neck
SCALE, SEAT = .112, np.array([0, 1.535, -.022]) # set on his body, in metres: a little larger than life
ROOT = np.array([0, CHIN, NECK[2]])
def place(p): return (p - ROOT) * SCALE + SEAT
def lift(p): return (np.asarray(p) - SEAT) / SCALE + ROOT
def follow(m): # how much each point goes with the head, the neck and the chest: a smooth hand-over by height
    h = m[:, 1] + .30 * m[:, 2]; head = ease((h - 1.488) / .055); chest = .85 * (1 - ease((h - 1.455) / .055)) * (1 - head)
    return np.stack([head, 1 - head - chest, chest], 1)
parts.append([P, T, C, follow(place(P))])

skull = trimesh.Trimesh(P, T, process=False); MID = np.array([0, EYE[1] + .30, .30])
def hit(o, d, last=False): # where each line first (or last) meets the skin
    o, d = np.atleast_2d(np.asarray(o, float)), np.atleast_2d(np.asarray(d, float))
    where, ray, _ = skull.ray.intersects_location(o, d, multiple_hits=True); out = np.full(o.shape, np.nan)
    far = ((where - o[ray]) * d[ray]).sum(1); by = np.argsort(-far if not last else far)
    out[ray[by]] = where[by]
    return out
def aim(az, el): az, el = np.radians(az), np.radians(el); return np.stack([np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)], -1)

# ---- Sweep a flat shape along a line: brows, lashes and locks of hair ----
def sweep(line, up, wide, thick, shape, colour):
    """line: points; up: outward at each point; shape: [(across, height)]; one strip of triangles per side of the shape"""
    along = unit(np.gradient(line, axis=0)); across = unit(np.cross(up, along)); up = unit(np.cross(along, across)); m = len(line)
    if sum((shape[k][0] - shape[k - 1][0]) * (shape[k][1] + shape[k - 1][1]) for k in range(len(shape))) > 0: across = -across # faces must look outward
    ring = lambda k: line + across * (shape[k][0] * wide)[:, None] + up * (shape[k][1] * thick)[:, None]
    for k in range(len(shape)):
        a, b = ring(k), ring((k + 1) % len(shape)); i = np.arange(m - 1)
        tri = np.concatenate([np.stack([i, i + m, i + 1], 1), np.stack([i + 1, i + m, i + m + 1], 1)])
        parts.append([np.concatenate([a, b]), tri, np.concatenate([colour(k, 0), colour(k, 1)]), np.tile([1., 0, 0], (2 * m, 1))])
def curve(pts, m): # a smooth line through the points
    pts = np.asarray(pts, float); q = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]]); t = np.linspace(0, len(pts) - 1 - 1e-9, m); i = t.astype(int); f = (t - i)[:, None]
    a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)

# ---- Eyes: a ball with the iris painted in rings, and a heavy dark upper lid ----
def eyeball(s):
    c = EYE * [s, 1, 1]; look = unit(np.array([.02 * s, -.02, 1])); right = unit(np.cross([0, 1, 0], look)); up = np.cross(look, right)
    bands = [(0, 9, '#0d0a09'), (9, 19, '#3b2415'), (19, 23, '#1c110b'), (23, 75, '#d9d3cb')]
    for a, b, h in bands:
        t, k = np.radians(np.linspace(a, b, 2 if b < 30 else 5)), 20; f = np.linspace(0, 2 * np.pi, k + 1)
        p = np.array([c + BALL * (look * np.cos(x) + (right * np.cos(f)[:, None] + up * np.sin(f)[:, None]) * np.sin(x)) for x in t]).reshape(-1, 3)
        q = np.arange(k); tri = np.concatenate([np.concatenate([np.stack([q + o, q + o + k + 1, q + o + 1], 1), np.stack([q + o + 1, q + o + k + 1, q + o + k + 2], 1)]) for o in range(0, (len(t) - 1) * (k + 1), k + 1)])
        shade = 1 - .45 * ease((p[:, 1] - c[1] - .02) / .09) # the lid's shadow
        parts.append([p, tri, rgb(h) * shade[:, None], np.tile([1., 0, 0], (len(p), 1))])
    g = c + BALL * 1.01 * unit(look + right * -.10 + up * .13); d = .013
    parts.append([np.array([g - right * d - up * d, g + right * d - up * d, g + right * d + up * d, g - right * d + up * d]), np.array([[0, 1, 2], [0, 2, 3]]), np.tile(rgb('#ffffff'), (4, 1)), np.tile([1., 0, 0], (4, 1))])

FACEUP = lambda x, y: hit([[a, b, 4] for a, b in zip(x, y)], np.tile([0, 0, -1.], (len(x), 1)))
BOX = [(-1, 0), (-.7, 1), (.7, 1), (1, 0)]
HAIR, HAIRLIT = rgb('#231a17'), rgb('#86716a')
def on_face(s, xy, m): # a line drawn on the front of the face
    q = curve([(x * s, EYE[1] + y, 0) for x, y in xy], m); return FACEUP(q[:, 0], q[:, 1])

# ---- The neck: the shoulders fold down into a plain round neck that disappears inside the shirt ----
def neck():
    m = place(P); x, y, z = m.T; go = ease((1.548 - (y + .30 * np.minimum(z, .02))) / .05)
    far = np.maximum(np.hypot(x, (z + .020) * 1.10), 1e-6); y = y - np.maximum(far - .078, 0) * 1.3 * go # how far down the slope of the shoulder
    wide = np.interp(y, [1.38, 1.44, 1.48, 1.51, 1.54, 1.57], [.104, .096, .086, .078, .074, .080]) - np.maximum(far - .085, 0) * .12; held = ease((1.530 - y) / .04)
    pull = 1 + ((np.minimum(far, wide) * (1 - held) + wide * held) / far - 1) * go
    m = np.stack([x * pull, y, (z + .020) * pull - .020], 1); parts[0][0] = parts[0][0] + lift(m) - P; parts[0][3] = follow(m)

def save():
    pos, idx, col, wt, k = [], [], [], [], 0
    for p, t, c, w in parts: pos.append(p); idx.append(t + k); col.append(c); wt.append(w); k += len(p)
    pos, idx, col, wt = map(np.concatenate, (pos, idx, col, wt))
    pos = place(pos)
    use = pos[idx][:, :, 1].min(1) > 1.40; idx = idx[use]; kept, idx = np.unique(idx, return_inverse=True); idx = idx.reshape(-1, 3)
    pos, col, wt = pos[kept], col[kept], wt[kept]
    json.dump(dict(pos=(pos * 1e4).round().astype(int).ravel().tolist(), idx=idx.ravel().tolist(), col=np.clip(col, 0, 255).round().astype(int).ravel().tolist(), wt=(wt * 100).round().astype(int).ravel().tolist()), open(OUT, 'w'), separators=(',', ':'))
    print(len(pos), 'points', len(idx), 'triangles, height', (pos[:, 1].max()).round(3))

for s in (1, -1):
    eyeball(s)
    t = np.linspace(0, 1, 9)
    brow = on_face(s, [(.115, .150), (.24, .182), (.40, .212), (.54, .186), (.66, .100)], 9)
    sweep(brow + [0, 0, .012], np.tile([.25 * s, .1, 1.], (9, 1)), np.interp(t, [0, .06, .5, 1], [.050, .066, .056, .010]), np.interp(t, [0, .1, 1], [.035, .05, .02]), BOX, lambda k, e: np.tile(rgb('#1a1310') * (1.35 if k == 1 else 1), (9, 1)))
    # The upper lash line follows the edge where the lid meets the ball.
    x = np.linspace(-.98, 1.0, 11) * BALL * 1.0 + EYE[0]; line = []
    for a in x:
        y = np.linspace(EYE[1] + BALL * .95, EYE[1] - BALL * .3, 60); skin = FACEUP(np.full(60, a * s), y)[:, 2]
        ball = EYE[2] + np.sqrt(np.maximum(BALL ** 2 - (a - EYE[0]) ** 2 - (y - EYE[1]) ** 2, 0)); seen = np.nonzero((ball > skin) & ((a - EYE[0]) ** 2 + (y - EYE[1]) ** 2 < BALL ** 2))[0]
        if len(seen): line.append([a * s, y[seen[0]], max(ball[seen[0]], skin[seen[0]])])
    line = np.array(line); print('lash', len(line), line[[0, -1]].round(2).tolist())
    end = line[-1] + [.05 * s, .012, -.05]; line = curve(np.vstack([line, end]), 12)
    sweep(line + [0, .008, .018], np.tile([.35 * s, -.1, 1.], (12, 1)), np.linspace(.014, .032, 12) * np.append(np.ones(11), .2), np.full(12, .018), BOX, lambda k, e: np.tile(rgb('#140e0c'), (12, 1)))

# ---- Hair: a dark cap, then solid carved locks laid over each other ----
def scalp(az, el, lift): return hit(np.tile(MID, (len(az), 1)), aim(az, el), True) + aim(az, el) * lift[:, None]
def lock(path, wide, thick=.13, tip=.04, m=12, tone=1., belly=.45, twist=0.):
    """path: (around, up, lift) in degrees and decimetres from the scalp; around 0 is the front, positive is his left"""
    q = curve(path, m); line = scalp(q[:, 0], q[:, 1], q[:, 2]); line = curve(line[[0, 2, 4, 6, 8, 10, 11]] if m == 12 else line, m)
    t = np.linspace(0, 1, m); up = unit(line - MID); along = unit(np.gradient(line, axis=0)); across = np.cross(up, along)
    up = up * np.cos(np.radians(twist)) + across * np.sin(np.radians(twist))
    w = wide * np.interp(t, [0, .15, belly, .8, 1], [.55, .85, 1, .62, tip]); h = thick * np.interp(t, [0, .2, .6, 1], [.6, 1, .85, .15])
    j = lambda a: a + rng.uniform(-.06, .06)
    shape = [(-1, -.25), (j(-.78), .55), (j(-.32), .95), (j(.18), 1.02), (j(.62), .72), (1, -.25)]
    streak = rng.uniform(.62, 1.2, len(shape))
    def colour(k, e):
        if k == len(shape) - 1: return np.tile(HAIR * .55, (m, 1)) # the underside
        shine = np.interp(t, [0, .3, .65, 1], [.18, .75, .5, .1]) * streak[k] * tone * [.35, .8, 1, .85, .35][k]
        return mix(np.tile(HAIR, (m, 1)), HAIRLIT, shine)
    sweep(line, up, w, h, shape, colour)

# The scalp under the hair is dark and a little raised, so no skin shows between locks.
d = unit(P - MID); az = np.degrees(np.arctan2(d[:, 0], d[:, 2])); el = np.degrees(np.arcsin(d[:, 1]))
edge_ = np.interp(np.abs(az), [0, 25, 50, 62, 72, 84, 96, 112, 125, 150, 180], [50, 48, 38, 22, -8, -12, 8, 6, -22, -42, -46])
hairy = ease((el - edge_) / 7 + .5) * (P[:, 1] > EYE[1] - 1.0) * (1 - ear)
parts[0][2] = mix(parts[0][2], HAIR, hairy * 1.0); parts[0][0] = P + d * (hairy * .05)[:, None]

for s in (1, -1): # sides: over the ear and in front of it
    lock([(s * 68, 48, .10), (s * 74, 26, .13), (s * 77, 0, .09), (s * 70, -32, .07)], .23, .12, tone=.85)
    lock([(s * 82, 50, .10), (s * 88, 30, .17), (s * 89, 10, .16), (s * 80, -14, .12)], .24, .14, tone=1)
    lock([(s * 102, 50, .10), (s * 112, 32, .18), (s * 118, 16, .18), (s * 118, 2, .16)], .29, .15, tone=.85)
    lock([(s * 122, 48, .10), (s * 128, 22, .17), (s * 131, -4, .14), (s * 126, -26, .12)], .33, .15)
    lock([(s * 146, 46, .10), (s * 150, 18, .18), (s * 152, -14, .13), (s * 146, -44, .10)], .33, .15, tone=.85)
    lock([(s * 164, 46, .10), (s * 168, 16, .18), (s * 170, -20, .13), (s * 158, -58, .20)], .28, .15)
lock([(180, 48, .12), (180, 16, .20), (183, -22, .14), (188, -60, .20)], .30, .16, tone=.9)
# The crown, falling back in uneven lengths
for a, e, down, wide, k in [(96, 64, 40, .30, 1), (122, 60, 58, .27, .8), (142, 70, 48, .38, 1.05), (168, 62, 66, .28, .85), (190, 70, 50, .40, 1), (216, 60, 62, .27, .8), (238, 68, 46, .36, 1.05), (262, 62, 44, .30, .85)]:
    lock([(a, e + 14, .16), (a + 4, e - down * .3, .25), (a + 9, e - down * .7, .25), (a + 3, e - down * 1.15, .15)], wide, .19, tone=k)
# The fringe: parted on his right, swept across to his left
lock([(-58, 46, .10), (-62, 28, .15), (-66, 6, .12), (-58, -16, .09)], .21, .12, tone=.9)
lock([(-46, 50, .10), (-22, 42, .17), (6, 30, .18), (27, 3, .13)], .26, .14, tone=.75, tip=.05)
lock([(-48, 58, .14), (-14, 54, .26), (24, 38, .27), (46, 2, .15)], .29, .17, tone=1, tip=.05)
lock([(-50, 66, .18), (0, 66, .33), (46, 42, .32), (64, -2, .16), (58, -32, .12)], .30, .18, tone=.9, tip=.04)
lock([(-60, 74, .20), (28, 78, .38), (70, 50, .33), (80, 14, .20), (74, -8, .15)], .34, .18, tone=1.05)
# Loose tufts on top: two swept forward over the fringe, a few kicking up along the crown
lock([(-92, 62, .18), (-76, 76, .34), (-12, 78, .50), (12, 60, .64)], .29, .19, tone=1.15, tip=.03)
lock([(-104, 70, .20), (-120, 86, .38), (68, 78, .56), (56, 58, .74)], .28, .19, tone=1.1, tip=.03)
lock([(-66, 58, .16), (-42, 68, .32), (-14, 60, .44), (-2, 44, .52)], .25, .17, tone=1.0, tip=.03)
lock([(-118, 58, .16), (-128, 70, .30), (-140, 78, .52), (-150, 78, .80)], .22, .16, tone=1.0, tip=.05)
lock([(160, 60, .16), (156, 72, .32), (162, 78, .48), (178, 70, .70)], .22, .16, tone=.95, tip=.05)
lock([(118, 58, .16), (112, 70, .32), (118, 74, .44), (136, 64, .56)], .21, .15, tone=1.05, tip=.05)

# ---- Soft shadow where shapes crowd together, baked into the colours ----
def shadows(rays=64):
    p = np.concatenate([q[0] for q in parts]); k = np.cumsum([0] + [len(q[0]) for q in parts]); t = np.concatenate([q[1] + o for q, o in zip(parts, k)])
    N = np.zeros_like(p); f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    for i in range(3): np.add.at(N, t[:, i], f)
    N = unit(N); all_ = trimesh.Trimesh(p, t, process=False)
    g = rng.normal(size=(rays, 3)); g = unit(g); open_ = np.zeros(len(p))
    for r in g:
        d = unit(N * 1.02 + r) # evenly spread about the way the surface faces
        got = all_.ray.intersects_location(p + N * .012, d, multiple_hits=False); far = np.full(len(p), 9.); far[got[1]] = np.linalg.norm(got[0] - p[got[1]], axis=1)
        open_ += np.clip(far / .9, 0, 1)
    open_ /= rays
    for _ in range(4): open_[:n] += (average(open_[:n, None])[:, 0] - open_[:n]) * .6 # soft on the skin, crisp in the hair
    for q, a in zip(parts, k): o = open_[a:a + len(q[0])][:, None]; q[2] = q[2] * mix(np.array([[.42, .30, .27]]), np.array([[1.04, 1.04, 1.04]]), (o[:, 0] - .15) / .75)
neck()
shadows()
save()
