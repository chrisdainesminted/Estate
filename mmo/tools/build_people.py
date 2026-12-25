"""Builds the game's people (public/assets/person0-3.glb) from MakeHuman data.

  npm pack ara3d-data && tar xzf ara3d-data-*.tgz
  python3 tools/build_people.py package/assets public/assets

The data is CC0 (public domain): base body, body shapes, skins, hair, clothes.
Needs numpy and pillow. Every bone is written with no rest rotation, so the game
can pose people with plain world-axis rotations (see public/people.js).
"""
import gzip, io, json, re, struct, sys
import numpy as np
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
PEOPLE = [ # tunic colours are earthy dyes; height is in metres
    dict(sex='male', race='caucasian', skin='young_caucasian_male', hair='short04', eyes='brown', brows='001', height=1.82, tunic=(178, 138, 34)),
    dict(sex='female', race='caucasian', skin='young_caucasian_female2', hair='ponytail01', eyes='green', brows='006', height=1.71, tunic=(150, 142, 48)),
    dict(sex='male', race='african', skin='young_african_male', hair='short01', eyes='darkbrown', brows='002', height=1.86, tunic=(168, 96, 40)),
    dict(sex='female', race='asian', skin='young_asian_female', hair='braid01', eyes='blackbrown', brows='004', height=1.67, tunic=(110, 126, 62)),
]

def load(name):
    d = gzip.decompress(open(f'{SRC}/{name}.pack', 'rb').read())
    n = struct.unpack('<I', d[4:8])[0]
    head, body, out = json.loads(d[8:8 + n]), d[8 + n:], {}
    for a in head['arrays']:
        t = np.dtype(a['type'].replace('Array', '').lower())
        out[a['name']] = np.frombuffer(body, t, a['length'], a['offset'])
    return head['meta'], out

base_meta, base = load('base')
target_meta, tg = load('targets')

def target(name):
    s, n, k = target_meta['targets'][name]
    d = np.zeros((base_meta['vertexCount'], 3), np.float32)
    at = np.cumsum(tg['idx'][s:s + n].astype(np.int64)) # stored as steps from one vertex to the next
    assert n == 0 or at[-1] < len(d), name
    for i, c in enumerate('xyz'):
        v = tg[c + 'lo'][s:s + n].astype(np.uint16) | (tg[c + 'hi'][s:s + n].astype(np.uint16) << 8)
        d[at, i] = np.cumsum(v, dtype=np.uint16).astype(np.int16) * k
    return d

# ---- Skeleton: fold the face and toes into single bones, keep the hands ----
bones = {b['name']: b for b in base_meta['bones']}
def kept(n):
    while re.search(r'^(toe|breast|orbic|oculi|levator|oris|temporal|risor|special|tongue|jaw|eye)', n):
        n = bones[n]['parent']
    return n
order = []
def visit(n):
    if n in order: return
    if bones[n]['parent']: visit(bones[n]['parent'])
    order.append(n)
for n in bones:
    if kept(n) == n: visit(n)
slot = np.array([order.index(kept(b['name'])) for b in base_meta['bones']])

W = np.zeros((base_meta['vertexCount'], len(order)), np.float32)
for v in range(base_meta['vertexCount']):
    for i in range(base['wOff'][v], base['wOff'][v + 1]): W[v, slot[base['wBone'][i]]] += base['wVal'][i]

def mesh(pos, weights, sizes, verts, uvidx, uvs, keep):
    """Quads to triangles, one vertex per position+uv, with smooth normals and tangents left to the shader."""
    q = verts.reshape(-1, 4); t = uvidx.reshape(-1, 4)
    tri, tuv = [], []
    for f in np.nonzero(keep)[0]:
        tri.append(q[f, [0, 1, 2]]); tuv.append(t[f, [0, 1, 2]])
        if sizes[f] == 4 and q[f, 3] != q[f, 0]: tri.append(q[f, [0, 2, 3]]); tuv.append(t[f, [0, 2, 3]])
    tri, tuv = np.array(tri), np.array(tuv)
    n = np.zeros_like(pos)
    fn = np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]])
    for i in range(3): np.add.at(n, tri[:, i], fn)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    pairs, idx = np.unique(np.stack([tri.ravel(), tuv.ravel()], 1), axis=0, return_inverse=True)
    uv = uvs.reshape(-1, 2)[pairs[:, 1]].copy(); uv[:, 1] = 1 - uv[:, 1]
    w = weights[pairs[:, 0]]
    top = np.argsort(-w, axis=1)[:, :4]
    wt = np.take_along_axis(w, top, 1); wt /= np.maximum(wt.sum(1, keepdims=True), 1e-9)
    return dict(pos=pos[pairs[:, 0]], nor=n[pairs[:, 0]], uv=uv, joints=top.astype(np.uint8), weights=wt, idx=idx.ravel())

def fit(name, v):
    m, a = load(f'proxies/{name}')
    refs, w = a['refs'].reshape(-1, 3), a['weights'].reshape(-1, 3)
    k = [1, 1, 1]
    if m.get('scale'): k = [abs(v[p, i] - v[q, i]) / r for i, (p, q, r) in enumerate(m['scale'])]
    pos = (v[refs] * w[..., None]).sum(1) + a['offsets'].reshape(-1, 3) * np.array(k)
    ww = np.clip((W[refs] * w[..., None]).sum(1), 0, None)
    return a, pos.astype(np.float32), ww / np.maximum(ww.sum(1, keepdims=True), 1e-9)

def picture(file, size, alpha=False, tint=None):
    im = Image.open(f'{SRC}/textures/{file}')
    im = im.convert('RGBA' if alpha else 'RGB').resize((size, size), Image.LANCZOS)
    if tint: # dye a T-shirt and jeans into a linen tunic, leather belt and dark green trousers
        a = np.asarray(im).astype(np.float32)
        y, x = np.mgrid[0:1:size * 1j, 0:1:size * 1j]
        man = '_male_' in file
        sleeve = (x > 0.755) if man else (x > 0.718) & (y > 0.5)
        shirt = (y < (0.415 if man else 0.435)) | sleeve
        belt = shirt & ~sleeve & ((y > 0.37) if man else (x < 0.075) | ((x > 0.5) & (x < 0.575)))
        lum = a @ [0.3, 0.59, 0.11]
        plain = a[..., 2] - a[..., 0] > 45 # skip the printed logo and piping
        weave = 1 + 0.05 * np.sin(x * size * 1.9) * np.sin(y * size * 1.9) + 0.07 * np.sin(x * 31 + np.sin(y * 23)) * np.sin(y * 27)
        cloth = (np.where(plain, np.clip(lum / 82, 0.72, 1.15), 0.95) * weave)[..., None] * np.array(tint)
        a = np.where(shirt[..., None], cloth, np.clip(lum / 95, 0.45, 1.5)[..., None] * np.array([44, 58, 30]))
        a = np.where(belt[..., None], weave[..., None] * np.array([82, 50, 28]), a)
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    if 'shoes' in file: # the grey inner sock pokes through trousers: make it dark
        a = np.asarray(im).astype(np.float32); im = Image.fromarray(np.where(a.min(2, keepdims=True) > 105, a * 0.22, a * [0.5, 0.56, 0.6]).astype(np.uint8))
    b = io.BytesIO()
    if alpha:
        im.save(b, 'PNG', optimize=True); return b.getvalue(), 'image/png'
    im.save(b, 'JPEG', quality=86); return b.getvalue(), 'image/jpeg'

def build(i, p):
    s = p['sex']
    v = base['positions'].reshape(-1, 3).copy()
    # Mostly young, partly older, for faces in their thirties; a little taller than average.
    for name, k in [(f"macrodetails/{p['race']}-{s}-young", 0.78), (f"macrodetails/{p['race']}-{s}-old", 0.22),
                    (f'macrodetails/height/{s}-young-averagemuscle-averageweight-maxheight', 0.3 if s == 'male' else 0.12),
                    (f'macrodetails/universal-{s}-young-averagemuscle-averageweight', 0.6),
                    (f'macrodetails/universal-{s}-young-maxmuscle-averageweight', 0.4),
                    (f'macrodetails/proportions/{s}-young-averagemuscle-averageweight-idealproportions', 0.6)]:
        v += target(name) * k
    joint = lambda j: v[base_meta['joints'][j]].mean(0)

    parts, hidden = [], np.zeros(len(v), bool)
    catalog = json.load(open(f'{SRC}/catalog.json'))
    look = lambda kind, id: next(o['material'] for o in catalog[kind] if o['id'] == id)
    def wear(file, name, tex, rough, alpha=False, size=1024, normal=None, tint=None, hide=True):
        a, pos, w = fit(file, v)
        if hide and len(a['deleteVerts']): hidden[a['deleteVerts']] = True
        m = mesh(pos, w, a['faceSizes'], a['faceVerts'], a['faceUVs'], a['uvs'], np.ones(len(a['faceSizes']), bool))
        parts.append((name, m, picture(tex, size, alpha, tint), picture(normal, size) if normal else None, rough, alpha))
    outfit = 'male_casualsuit02' if s == 'male' else 'female_casualsuit01'
    o = look('outfits', outfit)
    wear(f'outfit_{outfit}', 'clothes', o['diffuse'], 0.9, normal=o.get('normal'), tint=p['tunic'], size=1024)
    wear('shoes_shoes01', 'shoes', look('shoes', 'shoes01')['diffuse'], 0.6, size=512)
    wear('eyes_high-poly', 'eyes', f"eyes_{p['eyes']}.png", 0.08, True, 512, hide=False)
    wear(f"eyebrows_eyebrow{p['brows']}", 'brows', f"eyebrows_eyebrow{p['brows']}.png", 0.8, True, 256)
    wear('eyelashes_eyelashes01', 'lashes', 'eyelashes_eyelashes01.png', 0.8, True, 256)
    wear(f"hair_{p['hair']}", 'hair', look('hair', p['hair'])['diffuse'], 0.6, True, 1024)
    q = base['faceVerts'].reshape(-1, 4)
    body = mesh(v, W, np.full(len(q), 4), base['faceVerts'], base['faceUVs'], base['uvs'], ~hidden[q].any(1))
    parts.insert(0, ('skin', body, picture(f"skin_{p['skin']}.jpg", 1024), None, 0.52, False))

    floor = min(m['pos'][:, 1].min() for _, m, *_ in parts)
    unit = p['height'] / (body['pos'][:, 1].max() - floor)
    to_m = lambda a: (a - [0, floor, 0]) * unit # metres, feet on the ground

    blob, views, accs = bytearray(), [], []
    def view(b):
        while len(blob) % 4: blob.append(0)
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(b))); blob.extend(b); return len(views) - 1
    def acc(a, comp, kind, **kw):
        a = np.ascontiguousarray(a)
        accs.append(dict(bufferView=view(a.tobytes()), componentType=comp, count=len(a), type=kind, **kw)); return len(accs) - 1

    heads = np.array([to_m(joint(bones[n]['head'])) for n in order])
    nodes, images, textures, materials, meshes = [], [], [], [], []
    for n in order:
        par = bones[n]['parent']
        at = heads[order.index(n)] - (heads[order.index(par)] if par else 0)
        nodes.append(dict(name=n.replace('.', '_'), translation=[round(float(x), 6) for x in at]))
        if par: nodes[order.index(par)].setdefault('children', []).append(order.index(n))
    inv = np.tile(np.eye(4, dtype=np.float32), (len(order), 1, 1)); inv[:, 3, :3] = -heads
    skin = dict(joints=list(range(len(order))), skeleton=0, inverseBindMatrices=acc(inv.astype(np.float32), 5126, 'MAT4'))
    def tex(pic):
        images.append(dict(bufferView=view(pic[0]), mimeType=pic[1])); textures.append(dict(source=len(images) - 1)); return dict(index=len(textures) - 1)
    for name, m, pic, nor, rough, alpha in parts:
        pos = to_m(m['pos']).astype(np.float32)
        mat = dict(name=name, pbrMetallicRoughness=dict(baseColorTexture=tex(pic), metallicFactor=0, roughnessFactor=rough))
        if nor: mat['normalTexture'] = tex(nor)
        if alpha: mat.update(alphaMode='MASK', alphaCutoff=0.35, doubleSided=True)
        materials.append(mat)
        meshes.append(dict(name=name, primitives=[dict(material=len(materials) - 1,
            indices=acc(m['idx'].astype(np.uint16 if len(pos) < 65536 else np.uint32), 5123 if len(pos) < 65536 else 5125, 'SCALAR'),
            attributes=dict(POSITION=acc(pos, 5126, 'VEC3', min=pos.min(0).tolist(), max=pos.max(0).tolist()),
                NORMAL=acc(m['nor'].astype(np.float32), 5126, 'VEC3'), TEXCOORD_0=acc(m['uv'].astype(np.float32), 5126, 'VEC2'),
                JOINTS_0=acc(m['joints'], 5121, 'VEC4'), WEIGHTS_0=acc(m['weights'].astype(np.float32), 5126, 'VEC4')))]))
        nodes.append(dict(name=name, mesh=len(meshes) - 1, skin=0))
    g = dict(asset=dict(version='2.0', generator='mmo/tools/build_people.py'), scene=0,
             scenes=[dict(nodes=[order.index('root')] + list(range(len(order), len(nodes))))], nodes=nodes, skins=[skin], meshes=meshes,
             materials=materials, textures=textures, images=images, accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(blob))])
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); blob += b'\0' * (-len(blob) % 4); g = None
    f = f'{OUT}/person{i}.glb'
    with open(f, 'wb') as h:
        h.write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(blob)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(blob), 0x4E4942) + blob)
    print(f, f'{(28 + len(j) + len(blob)) / 1e6:.1f} MB', f"{sum(len(m['idx']) for _, m, *_ in parts) // 3} triangles", f'{heads[order.index("head"), 1]:.2f} m to the jaw', len(order), 'bones')

for i, p in enumerate(PEOPLE): build(i, p)
