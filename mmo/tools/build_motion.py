"""Turns motion-capture recordings into the loops the game plays (public/motion.json).

  curl -O https://storage.googleapis.com/dm_control/cmu_2020_dfe3e9e0.h5
  pip install h5py mujoco numpy
  pip download --no-deps dm_control   # humanoid_CMU_V2019.xml is inside the .whl
  python3 tools/build_motion.py cmu_2020_dfe3e9e0.h5 humanoid_CMU_V2019.xml public/motion.json

The recordings are from the Carnegie Mellon motion capture database
(mocap.cs.cmu.edu), free to copy, change and share, in the copy DeepMind hosts.
"""
import json, sys
import h5py, mujoco, numpy as np

SRC, XML, OUT = sys.argv[1:4]
FRAMES = 32

# ---- Our character's skeleton: parent and place, standing, in metres. Left is +x, forward is +z ----
SKELETON = {
    'root': (None, (0, .955, 0)), 'spine': ('root', (0, 1.07, 0)), 'chest': ('spine', (0, 1.23, -.01)), 'neck': ('chest', (0, 1.47, -.015)), 'head': ('neck', (0, 1.535, 0)),
    'clav': ('chest', (.035, 1.43, -.005)), 'arm': ('clav', (.19, 1.42, -.01)), 'fore': ('arm', (.262, 1.15, -.02)), 'hand': ('fore', (.312, .905, .005)), 'fingers': ('hand', (.328, .82, .02)),
    'thigh': ('root', (.09, .92, 0)), 'shin': ('thigh', (.125, .5, .01)), 'foot': ('shin', (.145, .09, -.015)), 'toe': ('foot', (.158, .03, .105)),
}
names, parent, place = [], {}, {}
for n, (p, at) in SKELETON.items():
    for s in ('',) if at[0] == 0 else ('L', 'R'):
        k = n + s; names.append(k); place[k] = np.array(at, float) * ([-1, 1, 1] if s == 'R' else 1)
        parent[k] = None if p is None else (p if SKELETON[p][1][0] == 0 else p + s)
BONE = dict(root='lhipjoint', spine='upperback', chest='thorax', neck='upperneck', head='head', clavL='lclavicle', armL='lhumerus', foreL='lradius', handL='lhand',
            thighL='lfemur', shinL='ltibia', footL='lfoot', toeL='ltoes', clavR='rclavicle', armR='rhumerus', foreR='rradius', handR='rhand', thighR='rfemur', shinR='rtibia', footR='rfoot', toeR='rtoes')
AIM = dict(arm=('fore', 'lradius'), fore=('hand', 'lwrist'), thigh=('shin', 'ltibia'), shin=('foot', 'lfoot')) # which way each limb points

# ---- Small quaternion kit, w first ----
def mul(a, b):
    a, b = np.broadcast_arrays(a, b); w, x, y, z = np.moveaxis(a, -1, 0); W, X, Y, Z = np.moveaxis(b, -1, 0)
    return np.stack([w*W - x*X - y*Y - z*Z, w*X + x*W + y*Z - z*Y, w*Y - x*Z + y*W + z*X, w*Z + x*Y - y*X + z*W], -1)
inv = lambda q: q * [1, -1, -1, -1]
def turn(q, v): u = q[..., 1:]; t = np.cross(u, v) * 2; return v + q[..., :1] * t + np.cross(u, t)
unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
def between(a, b): a, b = unit(np.asarray(a, float)), unit(np.asarray(b, float)); return unit(np.append(1 + a @ b, np.cross(a, b)))
def about(axis, a): a = np.asarray(a, float); return np.concatenate([np.cos(a / 2)[..., None], np.sin(a / 2)[..., None] * np.asarray(axis, float)], -1)
def same(q): # keep each frame on the same side as the one before, so blending is smooth
    q = q.copy()
    for i in range(1, len(q)):
        if q[i] @ q[i - 1] < 0: q[i] *= -1
    return q
heading = lambda q: unit(q * [1, 0, 1, 0])

# ---- Source skeleton ----
model = mujoco.MjModel.from_xml_path(XML); data = mujoco.MjData(model); mujoco.mj_kinematics(model, data)
ids = {model.body(i).name: i for i in range(1, model.nbody)}
rows = [model.body(i).name for i in range(2, model.nbody)]; rows.insert(rows.index('head') + 1, None) # the file has one unnamed body here
rest = {n: data.xquat[i].copy() for n, i in ids.items()}
fix = {}
for k, (child, src) in AIM.items():
    for s in 'LR':
        c = src if s == 'L' else 'r' + src[1:]
        fix[k + s] = between(place[child + s] - place[k + s], data.xpos[ids[c]] - data.xpos[model.body(c).parentid[0]])
file = h5py.File(SRC, 'r')
UP = about([1, 0, 0], np.array(-np.pi / 2)) # their z is up, ours is y

def read(clip):
    w = file[clip + '/walkers/walker_0']; n = w['position'].shape[1]
    Q = np.array(w['body_quaternions']).reshape(-1, 4, n).transpose(0, 2, 1); P = np.array(w['body_positions']).reshape(-1, 3, n).transpose(0, 2, 1)
    for c, p in (('ltibia', 'lfemur'), ('lwrist', 'lradius'), ('rhand', 'rwrist')): # would catch a wrong bone order
        v = P[rows.index(c)] - P[rows.index(p)]; assert (unit(v) * turn(Q[rows.index(p)], unit(model.body(c).pos))).sum(-1).min() > .99, c
    world = {k: mul(mul(UP, mul(Q[rows.index(b)], inv(rest[b]))), fix.get(k, np.array([1., 0, 0, 0]))) for k, b in BONE.items()}
    return world, turn(UP, np.array(w['position']).T), {b: turn(UP, P[rows.index(b)]) for b in ('lfoot', 'rfoot', 'ltoes', 'rtoes')}, float(file[clip].attrs['dt'])

def stand(world, root): # joint places for a list of poses
    at = {'root': root}
    for n in names[1:]: at[n] = at[parent[n]] + turn(world[parent[n]], place[n] - place[parent[n]])
    return at
SOLE = [('foot', (0, -.09, -.075)), ('toe', (0, -.03, 0)), ('toe', (0, -.03, .085))]
def soles(world, at, s): return np.stack([at[b + s] + turn(world[b + s], np.array(v)) for b, v in SOLE], 1)

def resample(x, t):
    i = np.clip(np.floor(t).astype(int), 0, len(x) - 2); f = (t - i)[:, None]; return x[i] * (1 - f) + x[i + 1] * f
mirror = {n: n[:-1] + ('R' if n[-1] == 'L' else 'L') if place[n][0] else n for n in names}

def bend(world): # how far each leg bone leans forward, in degrees, seen from the side
    h = inv(heading(world['root'])); out = {}
    for b, c in (('thigh', 'shin'), ('shin', 'foot')):
        v = [turn(mul(h, world[b + s]), place[c + s] - place[b + s]) for s in 'LR']; out[b] = np.degrees(np.mean([np.arctan2(x[:, 2], -x[:, 1]).mean() for x in v]))
    return out
def straighten(world, still, much): # the recordings read knees as bent even when standing: measure that, and take it out
    lean = bend(still)
    world = {k: mul(q, about([1, 0, 0], np.radians(much * (lean[k[:-1]] - dict(thigh=3.5, shin=-4)[k[:-1]])))) if k[:-1] in lean else q for k, q in world.items()}
    for s in 'LR': # and no knee ever bends the wrong way
        knee = same(mul(inv(world['thigh' + s]), world['shin' + s])); flex = np.degrees(2 * np.arctan2(knee[:, 1] * np.sign(knee[:, 0]), np.abs(knee[:, 0])))
        world['shin' + s] = mul(world['shin' + s], about([1, 0, 0], np.radians(np.logaddexp(0, (6 - flex) / 2) * 2)))
    return world

def clip(name, take, gait=True, span=None, level=0., lean=0.):
    world, root, feet, dt = read(take)
    still = {k: q[:29] for k, q in read('CMU_016_32')[0].items()} if gait else {k: q[span[0]:span[1]] for k, q in world.items()} # the same actor, standing
    world = straighten(world, still, .5 if gait else 1)
    n = len(root)
    if gait: # face straight down the line of travel
        d = root[-1] - root[0]; face = about([0, 1, 0], np.array(-np.arctan2(d[0], d[2])))
    else: face = inv(heading(unit(same(world['root'][span[0]:span[1]]).mean(0))))
    world = {k: same(mul(face, q)) for k, q in world.items()}; root = turn(face, root); feet = {k: turn(face, v) for k, v in feet.items()}
    if gait: # one whole stride: the two moments, a stride apart, whose poses match best
        both = np.concatenate([same(world[k]) for k in world], 1); both = np.concatenate([both, np.gradient(both, axis=0) * 4], 1)
        opts = [(a, b) for a in np.arange(1, n - 2, .5) for b in np.arange(a + .55 / dt, min(n - 2, a + 1.2 / dt), .25)]
        end = lambda o: resample(both, np.array(o)); a, b = min(opts, key=lambda o: np.abs(np.subtract(*end(o))).sum())
        N = FRAMES
    else: a, b = span; N = round((b - a) * dt * 10)
    t = a + (np.arange(N) / N) * (b - a); u = (np.arange(N) / N)[:, None]
    loop = lambda x: resample(x, t) - u * (resample(x, np.array([b]))[0] - resample(x, np.array([a]))[0]) # spread the join over the whole loop
    W = {}
    for k, q in world.items():
        e, s0 = resample(q, np.array([b]))[0], resample(q, np.array([a]))[0]
        W[k] = unit(resample(q, t) - u * ((e if e @ s0 > 0 else -e) - s0))
    R = loop(root); R[:, [0, 2]] -= R[:, [0, 2]].mean(0)
    if gait:
        shift = int(loop(feet['lfoot'] - root)[:, 2].argmax()) # start as the left foot reaches furthest forward
        W = {k: np.roll(q, -shift, 0) for k, q in W.items()}; R = np.roll(R, -shift, 0)
        # Average with its own mirror image half a stride later, so neither leg limps.
        M = {k: np.roll(W[mirror[k]] * [1, 1, -1, -1], -N // 2, 0) for k in W}
        W = {k: same(unit(W[k] + M[k] * np.sign((W[k] * M[k]).sum(-1, keepdims=True)))) for k in W}
        R = (R + np.roll(R * [-1, 1, 1], -N // 2, 0)) / 2
    # Which frames each foot is down, from the recording itself, then make those frames flat.
    low = {}
    for s, c in (('L', 'l'), ('R', 'r')):
        h = np.interp(t, np.arange(n), feet[c + 'toes'][:, 1]) + np.interp(t, np.arange(n), feet[c + 'foot'][:, 1])
        if gait: h = np.roll(h, -shift)
        low[s] = h
    if gait: low['L'] = low['R'] = (low['L'] + np.roll(low['R'], -N // 2)) / 2; low['R'] = np.roll(low['L'], -N // 2)
    for s in 'LR':
        flat = np.argsort(low[s])[:max(2, N // 9)] if gait else np.arange(N)
        for part in ('foot' + s, 'toe' + s):
            m = unit(same(W[part][np.sort(flat)]).sum(0)); W[part] = mul(W[part], mul(inv(m), heading(m)))
    m = unit(W['head'].sum(0) * np.sign(W['head'].sum(0)[0])); W['head'] = mul(W['head'], mul(inv(m), about([1, 0, 0], np.array(level)))) # look ahead
    if not gait: # stand the way we choose; keep only the small sway and breathing of the recording
        side = lambda deg, s: about([0, 0, 1], np.radians(deg if s == 'L' else -deg)); ahead = lambda deg: about([1, 0, 0], np.radians(-deg)); out_ = lambda deg, s: about([0, 1, 0], np.radians(deg if s == 'L' else -deg))
        pose = {k: np.array([1., 0, 0, 0]) for k in W}
        for s in 'LR':
            pose['thigh' + s] = mul(side(5, s), ahead(3)); pose['shin' + s] = mul(side(3, s), ahead(-3)); pose['foot' + s] = pose['toe' + s] = out_(9, s)
            pose['arm' + s] = mul(side(1, s), ahead(-4)); pose['fore' + s] = mul(side(-5, s), ahead(13)); pose['hand' + s] = mul(side(-6, s), ahead(10))
        for k in W:
            q = same(W[k]); m = unit(q.sum(0)); d = mul(q, inv(m)); d *= np.sign(d[:, :1])
            W[k] = mul(unit(d * [1, .5, .5, .5]), pose[k]) if k[:-1] not in ('foot', 'toe') else np.tile(pose[k], (N, 1))
        R = (R - R.mean(0)) * .5 + [0, R[:, 1].mean(), 0]
    else: # hold the back at a natural lean for the speed; the recordings tip it backward a little
        tilt = lambda k: np.degrees(np.arctan2(*turn(unit(W[k] * np.sign(W[k][:, :1])).mean(0), np.array([0., 1, 0]))[[2, 1]]))
        print('  ', name, 'back tilts', *(f'{k} {tilt(k):.0f}' for k in ('root', 'spine', 'chest', 'neck', 'head')))
        for k, deg in dict(spine=lean * .8, chest=lean, neck=lean + 2).items(): W[k] = mul(about([1, 0, 0], np.radians(deg - tilt(k))), W[k])
    for s in 'LR': # hands are noisy in the recording: mostly follow the forearm
        W['hand' + s] = unit(W['fore' + s] * .75 + W['hand' + s] * .25 * np.sign((W['fore' + s] * W['hand' + s]).sum(-1, keepdims=True))); W['fingers' + s] = W['hand' + s]
    # Height: scale the hips to our legs, then settle so the feet meet the ground.
    R = R * (.83 / .985); at = stand(W, R); ground = np.minimum(soles(W, at, 'L')[:, :, 1].min(1), soles(W, at, 'R')[:, :, 1].min(1))
    if name in ('idle', 'walk'): R[:, 1] -= ground
    else: R[:, 1] -= np.sort(ground)[:N // 5].mean()
    at = stand(W, R); T = (b - a) * dt
    out = dict(time=round(T, 4), root=(R - [0, place['root'][1], 0]).round(4).tolist())
    if gait:
        P = {s: soles(W, at, s) for s in 'LR'}; down = {}; speeds = []
        for s in 'LR':
            y = P[s][:, :, 1]; v = (np.roll(P[s], -1, 0) - np.roll(P[s], 1, 0)) / (2 * T / N)
            on = (y.min(1) < .035) & (v[np.arange(N), y.argmin(1), 2] < 0)
            for gap in range(3): on |= (np.roll(on, 1) & (np.roll(on, -1) | np.roll(on, -2) | np.roll(on, -3))) # one landing, one lift
            down[s] = on
            speeds += [-v[i, y[i].argmin(), 2] for i in range(N) if on[i] and on[(i + 1) % N] and on[i - 1]]
        out['speed'] = round(float(np.median(speeds)), 3)
        for s in 'LR':
            i = [i for i in range(N) if down[s][i] and not down[s][i - 1]]; k = [i for i in range(N) if down[s][i - 1] and not down[s][i]]
            out['down' + s] = [i[0] / N, k[0] / N]; print('  ', name, s, 'down', ''.join('#' if x else '.' for x in down[s]))
        print('  ', name, take, f'{T:.2f}s stride, {out["speed"]:.2f} m/s, foot speed spread {np.std(speeds):.2f}, hips {R[:,1].min():.3f}-{R[:,1].max():.3f}, lowest sole {min(P[s][:,:,1].min() for s in "LR"):.3f}')
    local = {n: same(W[n] if parent[n] is None else mul(inv(W[parent[n]]), W[n])) for n in names}
    out['turn'] = {n: local[n].round(4).tolist() for n in names if not n.startswith('fingers')}
    return out, W, at

if __name__ == '__main__':
    clips = {}; shots = {}
    for args in (dict(name='idle', take='CMU_082_08', gait=False, span=(100, 233), level=.03), dict(name='walk', take='CMU_016_21', level=.02, lean=3), dict(name='jog', take='CMU_016_35', level=.04, lean=8), dict(name='run', take='CMU_016_45', level=.06, lean=11)):
        clips[args['name']], W, at = clip(**args); shots[args['name']] = at
    json.dump(dict(bones=[[n, parent[n], place[n].round(4).tolist()] for n in names], clips=clips), open(OUT, 'w'), separators=(',', ':'))
    if len(sys.argv) > 4: # draw the poses as stick figures, to check them by eye
        from PIL import Image, ImageDraw
        im = Image.new('RGB', (1440, 4 * 330), 'white'); d = ImageDraw.Draw(im)
        for r, (c, at) in enumerate(shots.items()):
            N = len(at['root'])
            for i in range(8):
                f = i * N // 8
                for view, ox in ((2, 90), (0, 90)) if i == 0 else ((2, 90),) if i < 7 else ((0, 90),):
                    if i == 0 and view == 0: continue
                    for n in names[1:]:
                        p, q = at[parent[n]][f], at[n][f]; g = lambda v: (i * 180 + ox + (v[view] if view == 2 else v[0]) * 150, r * 330 + 300 - v[1] * 150)
                        d.line([g(p), g(q)], fill=(200, 60, 40) if n[-1] == 'L' else (40, 80, 200) if n[-1] == 'R' else (0, 0, 0), width=4)
                    d.line([(i * 180, r * 330 + 300), (i * 180 + 170, r * 330 + 300)], fill=(180, 180, 180))
            d.text((4, r * 330 + 4), c, fill='black')
        im.save(sys.argv[4])
