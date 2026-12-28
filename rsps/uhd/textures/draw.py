"""The pictures UHD draws from nothing: stones, roof tiles, planks, leaves and grass. Each repeats without a seam.

Every one is a height map first. Its colour, its dark joints and the way it catches the light all follow from the heights.
"""
import numpy as np

N = 1024  # drawn at twice the size, then made smaller, so that edges are smooth
Y, X = np.mgrid[0:N, 0:N].astype(float) / N

def blur(a, radius):
    f = np.fft.fftfreq(a.shape[0])
    g = np.exp(-2 * (np.pi * radius) ** 2 * (f[:, None] ** 2 + f[None] ** 2))
    if a.ndim == 3: return np.stack([blur(a[..., i], radius) for i in range(a.shape[2])], -1)
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))

def cloud(seed, size, stretch=1):
    """Soft patches of about `size` dots, from about -2 to 2; `stretch` makes them longer sideways."""
    a = np.fft.fft2(np.random.default_rng(seed).normal(size=(N, N)))
    f = np.fft.fftfreq(N)
    a = np.real(np.fft.ifft2(a * np.exp(-2 * (np.pi * size) ** 2 * (f[:, None] ** 2 + (f[None] * stretch) ** 2))))
    return a / a.std()

step = lambda a, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((a - lo) / (hi - lo), 0, 1))
turn = lambda d: (d + .5) % 1 - .5

def rows(seed, count, wide, uneven=.3, offset=None, crooked=.0035):
    """Courses of stones: for every dot its stone's number, and how far it is from the stone's left, right, top and bottom edge."""
    rng = np.random.default_rng(seed)
    warp = (cloud(seed + 1, 26) * crooked, cloud(seed + 2, 26) * crooked)
    y, x = (Y + warp[0]) % 1, (X + warp[1]) % 1
    tall = 1 + rng.uniform(-uneven, uneven, count)
    cuts = np.concatenate([[0], np.cumsum(tall / tall.sum())])
    which, left, right = np.zeros((N, N), int), np.zeros((N, N)), np.zeros((N, N))
    row = np.clip(np.searchsorted(cuts, y, side="right") - 1, 0, count - 1)
    number = 0
    for r in range(count):
        n = max(1, round(wide + rng.uniform(-1, 1) * wide * uneven * .5)) if uneven else wide
        w = 1 + rng.uniform(-uneven, uneven, n) * 1.4
        c = np.concatenate([[0], np.cumsum(w / w.sum())])
        start = rng.random() if offset is None else (r * offset) % 1 / wide
        inside = row == r
        u = (x[inside] - start) % 1
        k = np.clip(np.searchsorted(c, u, side="right") - 1, 0, n - 1)
        which[inside] = number + k; left[inside] = u - c[k]; right[inside] = c[k + 1] - u
        number += n
    return which, left, right, y - cuts[row], cuts[row + 1] - y, rng.normal(size=number), rng.normal(size=number)

def rounded(left, right, top, bottom, radius):
    """How deep a dot lies inside its stone, with round corners."""
    a, b = np.minimum(left, right), np.minimum(top, bottom)
    return np.where((a < radius) & (b < radius), radius - np.hypot(radius - a, radius - b), np.minimum(a, b))

def stones(seed, grain, count=7, wide=3, joint=.006, bevel=.022, uneven=.35, vary=.16, rough=.10, mortar=.42):
    which, l, r, t, b, light, tilt = rows(seed, count, wide, uneven)
    deep = rounded(l, r, t, b, .02) - joint + cloud(seed + 5, 5) * .0009
    body = step(deep, 0, bevel)
    height = body * (1 + .12 * tilt[which]) + rough * grain * body + .10 * cloud(seed + 6, 14) * body
    shade = np.where(deep > 0, 1 + vary * light[which] + rough * 1.5 * grain + .07 * cloud(seed + 7, 30), 0)
    # Light from above on the upper edge of each stone, shade below it.
    rim = step(.03 - t, 0, .02) * .16 - step(.035 - b, 0, .03) * .2
    shade = shade * (.62 + .38 * body) + rim * body
    return np.where(deep > 0, np.maximum(shade, mortar), mortar * (1 + .25 * grain)), height

def cobbles(seed, grain, count=34, joint=.012, bevel=.03, mortar=.22, vary=.17):
    rng = np.random.default_rng(seed)
    p = rng.random((count, 2))
    s = np.stack(np.meshgrid(np.arange(48) / 48, np.arange(48) / 48), -1).reshape(-1, 2)
    for _ in range(9):  # spread them evenly
        d = turn(s[:, None] - p[None]); near = (d ** 2).sum(-1).argmin(1)
        for i in range(count):
            if (near == i).any(): p[i] = (p[i] + d[near == i, i].mean(0)) % 1
    x, y = X + cloud(seed + 1, 20) * .006, Y + cloud(seed + 2, 20) * .006
    d = np.stack([np.hypot(turn(x - a), turn(y - b)) for a, b in p])
    two = np.argsort(d, 0)[:2]
    a, b = np.take_along_axis(d, two[:1], 0)[0], np.take_along_axis(d, two[1:], 0)[0]
    gap = np.stack([turn(p[two[0], 0] - p[two[1], 0]), turn(p[two[0], 1] - p[two[1], 1])], -1)
    deep = (b ** 2 - a ** 2) / (2 * np.maximum(1e-3, np.hypot(gap[..., 0], gap[..., 1]))) - joint
    body = step(deep, 0, bevel)
    light = rng.normal(size=count)[two[0]]
    shade = (1 + vary * light + .14 * grain) * (.5 + .5 * body)
    return np.where(deep > 0, np.maximum(shade, mortar), mortar), body * (1 + .1 * light) + .1 * grain * body

def tiles(seed, grain, count=6, wide=5, uneven=0, arch=.05, vary=.13, ragged=0, curve=.0):
    """Roof tiles: each course lies over the one below it, and drops its shade on it."""
    which, l, r, t, b, light, tilt = rows(seed, count, wide, uneven, .5 if not uneven else None)
    w, h = l + r, t + b
    u = (l / w) * 2 - 1
    rag = cloud(seed + 3, 9) * .004 * ragged
    # Where this course's lower edge runs: round, so that the next course shows at its corners.
    edge = b - arch * np.abs(u) ** 2.4 * h * 2 + rag
    side = np.minimum(l, r) - .0035 + rag * .5
    on = np.minimum(edge, side)
    body = step(on, 0, .008)
    slope = 1 - np.clip(t / h, 0, 1)
    swell = np.sqrt(np.maximum(0, 1 - (u * .92) ** 2)) * curve
    height = body * (.55 + .7 * (1 - slope) + swell + .1 * tilt[which] * u) + .07 * grain * body
    under = step(t, 0, .24 * h)
    shade = (1 + vary * light[which] + .13 * grain + .05 * cloud(seed + 8, 25)) * (.55 + .45 * under) * (1 + .22 * (1 - slope) - .1)
    shade = shade * (1 - .22 * curve * u ** 4) + step(.02 - edge, 0, .012) * .16 * body
    return np.where(on > 0, shade, .34 + .05 * grain), height

def planks(seed, grain, count=6, wide=1, joint=.004, vary=.13, nails=True):
    """Boards lying on their side, with their grain along them."""
    which, l, r, t, b, light, tilt = rows(seed, count, wide, .18, crooked=.0006)
    deep = np.minimum(np.minimum(l, r), np.minimum(t, b)) - joint
    body = step(deep, 0, .008)
    shift = (which * 0.137) % 1
    line = cloud(seed + 4, 2.2, 26); wave = cloud(seed + 5, 11, 9)
    rings = np.sin((Y * 90 + wave * 1.7 + shift * 40) * 2 * np.pi / 6)
    wood = .5 * line + .35 * rings + .5 * grain
    shade = (1 + vary * light[which] + .10 * wood) * (.68 + .32 * body) + step(.016 - t, 0, .01) * .1 * body
    if nails:
        hole = np.minimum(np.hypot(l - .022, (t - (t + b) / 2) * 1.0), np.hypot(r - .022, t - (t + b) / 2))
        shade = np.where(hole < .0055, .4, shade)
    return np.where(deep > 0, shade, .3), body * (1 + .08 * tilt[which]) + .05 * wood * body

def leaves(seed, cut, size=.078, count=620, slim=.8):
    """Leaves laid over one another from the dark inside out. `cut`: where they end at the right, for the rim of a tree."""
    rng = np.random.default_rng(seed)
    shade, height, cover = np.full((N, N), .30), np.zeros((N, N)), np.zeros((N, N))
    if not cut: cover[:] = 1
    rim = .80 + .07 * np.sin(2 * np.pi * (2 * np.linspace(0, 1, N) + .1)) + .05 * np.sin(2 * np.pi * (5 * np.linspace(0, 1, N) + .6))
    if cut: cover = step(rim[:, None] - .14 - X, -.004, .004) * step(X + .001, 0, .001)
    for i in range(count):
        depth = i / count
        x, y = rng.random(2)
        if cut:
            x *= rim[int(y * N) % N] - .03
            angle = rng.normal(0, 1.1)
        else: angle = rng.uniform(0, 2 * np.pi)
        long = size * rng.uniform(.75, 1.3) * (1.15 - .25 * depth)
        r = int(long * N * 1.1) + 2
        cy, cx = int(y * N), int(x * N)
        yy, xx = np.arange(cy - r, cy + r) % N, np.arange(cx - r, cx + r)
        if cut:  # nothing may come round on the other side
            keep = (xx >= 0) & (xx < N); xx = xx[keep]
        dy, dx = np.mgrid[-r:r, 0:len(xx)].astype(float); dx += (xx[0] - cx); dy /= N * long; dx /= N * long
        xx = xx % N
        a, b = dx * np.cos(angle) + dy * np.sin(angle), -dx * np.sin(angle) + dy * np.cos(angle)
        half = slim * .5 * np.sqrt(np.maximum(0, 1 - a * a)) * (1 - .55 * a)  # broad at the stalk, pointed at the tip
        half *= 1 + .10 * np.sin(a * 22)
        inside = step(half - np.abs(b), 0, .05)
        if not inside.any(): continue
        vein = step(.05 - np.abs(b), 0, .04) * .13 + step(np.sin((a - np.abs(b) * .9) * 26), .75, 1) * .05
        tone = (.30 + 1.0 * depth ** 1.3) * rng.uniform(.84, 1.16) * (1 + .22 * np.sign(b) * np.minimum(1, np.abs(b) * 9) * np.sin(angle + .6)) + vein * (.4 + depth)
        tone = tone * (.74 + .26 * step(half - np.abs(b), 0, .2))
        at = np.ix_(yy, xx)
        shade[at] = shade[at] * (1 - inside) + tone * inside
        height[at] = height[at] * (1 - inside) + (depth * 1.2 + .5 * (half - np.abs(b)) + .3 * a) * inside
        cover[at] = np.maximum(cover[at], inside)
    return shade, height, cover if cut else None

def fronds(seed, count=52, long=.135, slim=.19):
    """Hanging twigs with thin leaves on either side, as a willow has, from the dark inside out. They end at the right."""
    rng = np.random.default_rng(seed)
    shade, height, cover = np.full((N, N), .26), np.zeros((N, N)), np.zeros((N, N))
    rim = .70 + .08 * np.sin(2 * np.pi * (2 * np.linspace(0, 1, N) + .3)) + .05 * np.sin(2 * np.pi * (5 * np.linspace(0, 1, N) + .1))
    cover = step(rim[:, None] - .30 - X + .05 * np.sin(2 * np.pi * 9 * Y), -.004, .004)

    def lay(x, y, angle, size, thin, tone, high, spine):
        r = int(size * N * 1.1) + 2
        cy, cx = int(y * N), int(x * N)
        yy, xx = np.arange(cy - r, cy + r) % N, np.arange(cx - r, cx + r)
        keep = (xx >= 0) & (xx < N)
        if not keep.any(): return
        dy, dx = np.mgrid[-r:r, 0:keep.sum()].astype(float); dx += xx[keep][0] - cx; dy /= N * size; dx /= N * size
        a, b = dx * np.cos(angle) + dy * np.sin(angle), -dx * np.sin(angle) + dy * np.cos(angle)
        width = thin * np.sqrt(np.maximum(0, 1 - a * a)) * (1 - .35 * a)
        inside = step(width - np.abs(b), 0, .035)
        if not inside.any(): return
        light = tone * (.78 + .22 * step(width - np.abs(b), 0, .09)) + spine * step(.03 - np.abs(b), 0, .025) * tone + .10 * tone * np.sign(b) * np.sin(angle + .6)
        at = np.ix_(yy, xx[keep])
        shade[at] = shade[at] * (1 - inside) + light * inside
        height[at] = height[at] * (1 - inside) + (high + .8 * (width - np.abs(b))) * inside
        cover[at] = np.maximum(cover[at], inside)

    for i in range(count):
        depth = i / count
        x, y, angle = rng.uniform(-.25, .32), rng.random(), rng.normal(0, .30)
        bend, reach = rng.normal(0, .5), rng.uniform(.40, .72)
        reach = min(reach, rim[int(y * N) % N] + .22 - x)
        steps = max(4, int(reach / .032)); tone = (.34 + 1.0 * depth ** 1.2) * rng.uniform(.88, 1.12)
        for k in range(steps):
            t = k / steps; way = angle + bend * t
            x += np.cos(way) * reach / steps; y = (y + np.sin(way) * reach / steps) % 1
            size = long * .5 * rng.uniform(.8, 1.15) * (1 - .55 * t)
            for side in (-1, 1):
                lean = way + side * (rng.normal(.85, .10) - .35 * t)
                lay(x + np.cos(lean) * size * .95, y + np.sin(lean) * size * .95, lean, size, slim, tone * rng.uniform(.86, 1.14) * (.9 + .25 * t), depth * 1.2, .22)
            lay(x, y, way, reach / steps * 1.1, .16, tone * .75, depth * 1.2 + .1, 0)
    return shade, height, cover

def grass(seed, count=9000, long=.055, soft=1):
    """Tufts of blades, light at their tips, with darker ground between them."""
    rng = np.random.default_rng(seed)
    lush = cloud(seed + 1, 34) * .6 + cloud(seed + 2, 80) * .6
    shade, height = .62 + .05 * cloud(seed + 3, 3) + .05 * lush, np.zeros((N, N))
    tufts = rng.random((230, 2)); lean = rng.uniform(0, 2 * np.pi, 230)
    order = np.sort(rng.random(count))
    for depth in order:
        k = rng.integers(230)
        y, x = (tufts[k] + rng.normal(0, .020, 2)) % 1 if rng.random() < .72 else rng.random(2)
        angle = lean[k] + rng.normal(0, .8)
        n = int(long * N * rng.uniform(.5, 1.15)); t = np.arange(n) / n
        bend = rng.normal(0, .5)
        px = (x * N + np.cumsum(np.cos(angle + bend * t))) ; py = (y * N + np.cumsum(np.sin(angle + bend * t)))
        tone = (.58 + .42 * depth + .52 * t * (.4 + depth * .8)) * rng.uniform(.88, 1.14)
        across = (-np.sin(angle), np.cos(angle))
        for o in (-1.6, -.8, 0, .8, 1.6):
            m = np.abs(o) <= 2.2 * (1 - t) + .3
            iy, ix = (py[m] + across[1] * o).astype(int) % N, (px[m] + across[0] * o).astype(int) % N
            shade[iy, ix] = tone[m] * (1 - .10 * (o > 0)); height[iy, ix] = depth * .6 + t[m] * .8
    shade = shade * (1 + .07 * lush)
    return shade.mean() + (shade - shade.mean()) * soft, blur(height, 1)

def pebbles(seed, grain, count=420, vary=.16, largest=.024):
    """Trodden earth with pebbles of all sizes in it."""
    rng = np.random.default_rng(seed)
    shade = .93 + .06 * grain + .05 * cloud(seed + 1, 20)
    height = .05 * grain + .16 * cloud(seed + 1, 20)
    for i in range(count):
        size = N * (.004 + largest * rng.random() ** 3.2)
        cy, cx = rng.integers(0, N, 2); r = int(size * 1.6) + 4
        yy, xx = np.mgrid[-r:r, -r:r].astype(float)
        turned, flat_ = rng.uniform(0, np.pi), rng.uniform(.6, .95)
        a, b = (xx * np.cos(turned) + yy * np.sin(turned)) / size, (yy * np.cos(turned) - xx * np.sin(turned)) / size / flat_
        far = np.hypot(a, b) * (1 + .10 * np.sin(3 * np.arctan2(b, a) + i))
        inside, near = step(1 - far, 0, .22), step(1.45 - far, 0, .45)
        at = np.ix_((np.arange(-r, r) + cy) % N, (np.arange(-r, r) + cx) % N)
        tone = (1.10 + vary * rng.normal() + .08 * grain[at]) * (1 - .22 * (yy / size))
        shade[at] = shade[at] * (1 - .32 * near) * (1 - inside) + tone * inside
        height[at] = height[at] * (1 - inside) + (.3 + .8 * np.sqrt(np.maximum(0, 1 - far ** 2))) * inside
    return shade, height
