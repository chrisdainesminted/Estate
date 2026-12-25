// The character: a simple low-polygon man in plain clothes, built here in code.
// Every shape is a stack of rings; each ring follows one or two bones.
import * as THREE from 'three';
import { Moves } from './moves.js';

const SHIRT = '#8f8140', SHIRT_LOW = '#574c20', GREEN = '#43854c', GREEN_LOW = '#27512e', BELT = '#6a1a14', BOOT = '#6b4719', BOOT_LOW = '#3d270c', SKIN = '#c98f68', SKIN_LOW = '#b47a55', BAND = '#6b5a45';
const mixed = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));

class Shape {
  constructor() { this.pos = []; this.col = []; this.uv = []; this.bone = []; this.wt = []; this.idx = []; }
  point([x, y, z], c, uv, w) {
    this.pos.push(x, y, z); this.col.push(c.r, c.g, c.b); this.uv.push(...uv);
    const e = Object.entries(w).slice(0, 4), sum = e.reduce((s, [, v]) => s + v, 0);
    for (let i = 0; i < 4; i++) { this.bone.push(e[i]?.[0] ?? 'root'); this.wt.push((e[i]?.[1] ?? 0) / sum); }
    return this.pos.length / 3 - 1;
  }
  // rings: { p: centre, u, v: the two directions across, r: [size along u, along v], w: bones, c: colour, box: 0 round to 1 square, push: (k) => extra [x, y, z] }
  loft(rings, seg, { uv = (k, j) => [(k / seg) * 2, j], cap = [false, false], turn = 0 } = {}) {
    const first = [], start = this.mark();
    rings.forEach((g, j) => {
      const { p, u = [1, 0, 0], v = [0, 0, 1], r, box = 0 } = g;
      first.push(this.pos.length / 3);
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * Math.PI * 2 + turn, c = Math.cos(a), s = Math.sin(a), e = 1 - box * 0.55;
        const C = Math.sign(c) * Math.abs(c) ** e * r[0], D = Math.sign(s) * Math.abs(s) ** e * r[1], x = g.push?.(k % seg) ?? [0, 0, 0];
        const at = [0, 1, 2].map((i) => p[i] + u[i] * C + v[i] * D + x[i]);
        this.point(at, new THREE.Color(g.c), uv(k, j, at), g.w);
      }
    });
    const tri = (a, b, c) => this.idx.push(a, b, c);
    for (let j = 1; j < rings.length; j++) for (let k = 0; k < seg; k++) {
      const a = first[j - 1] + k, b = first[j] + k;
      tri(a, b, a + 1); tri(a + 1, b, b + 1);
    }
    [0, rings.length - 1].forEach((j, end) => {
      if (!cap[end]) return;
      const g = rings[j], m = this.point(g.p, new THREE.Color(g.c), [0, 0], g.w);
      for (let k = 0; k < seg; k++) end ? tri(first[j] + k, m, first[j] + k + 1) : tri(first[j] + k, first[j] + k + 1, m);
    });
    this.outward(start.faces, rings.reduce((m, g) => m.map((v, i) => v + g.p[i] / rings.length), [0, 0, 0]));
    return first;
  }
  // Make sure faces look out from the middle, whichever way the rings were listed.
  outward(from, mid) {
    const P = (i) => new THREE.Vector3().fromArray(this.pos, i * 3).sub(new THREE.Vector3(...mid));
    let size = 0;
    for (let i = from; i < this.idx.length; i += 3) size += P(this.idx[i]).dot(P(this.idx[i + 1]).cross(P(this.idx[i + 2])));
    if (size < 0) for (let i = from; i < this.idx.length; i += 3) [this.idx[i + 1], this.idx[i + 2]] = [this.idx[i + 2], this.idx[i + 1]];
  }
  // Add the same thing for the right side.
  mirrored(from) {
    const n = this.pos.length / 3, start = from.points;
    for (let i = start; i < n; i++) {
      this.pos.push(-this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]);
      this.col.push(...this.col.slice(i * 3, i * 3 + 3)); this.uv.push(...this.uv.slice(i * 2, i * 2 + 2));
      this.bone.push(...this.bone.slice(i * 4, i * 4 + 4).map((b) => b.replace(/L$/, 'R'))); this.wt.push(...this.wt.slice(i * 4, i * 4 + 4));
    }
    for (let i = from.faces, end = this.idx.length; i < end; i += 3) this.idx.push(...[0, 2, 1].map((o) => this.idx[i + o] - start + n));
  }
  mark() { return { points: this.pos.length / 3, faces: this.idx.length }; }
  geometry(names) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.bone.map((b) => names.indexOf(b)), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.wt, 4));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    // Points that share a place share a normal, so seams don't show.
    const at = new Map(), n = g.attributes.normal, key = (i) => [0, 1, 2].map((o) => Math.round(this.pos[i * 3 + o] * 2e4)).join();
    for (let i = 0; i < n.count; i++) { const k = key(i), v = at.get(k) ?? at.set(k, new THREE.Vector3()).get(k); v.add(new THREE.Vector3().fromBufferAttribute(n, i)); }
    for (let i = 0; i < n.count; i++) n.setXYZ(i, ...at.get(key(i)).clone().normalize().toArray());
    return g;
  }
}

function clothes() {
  const s = new Shape(), y01 = (y, lo, hi) => (y - lo) / (hi - lo);
  // Shirt
  const shirt = (y) => mixed(SHIRT_LOW, SHIRT, y01(y, 0.98, 1.36));
  const ring = (y, rx, rz, z, w, more) => ({ p: [0, y, z], r: [rx, rz], w, c: shirt(y), box: 0.25, ...more });
  const neckline = (k) => { const d = Math.abs(k - 3); return d === 0 ? [0, -0.055, 0.012] : d === 1 ? [0, -0.022, 0.006] : [0, 0, 0]; };
  s.loft([
    ring(1.022, 0.150, 0.105, 0, { root: 1 }, { c: '#2b250f' }), ring(1.004, 0.187, 0.137, 0.002, { root: 0.8, spine: 0.2 }), ring(1.04, 0.174, 0.124, 0.002, { root: 0.6, spine: 0.4 }),
    ring(1.10, 0.166, 0.117, 0.002, { root: 0.2, spine: 0.8 }), ring(1.17, 0.174, 0.122, 0.002, { spine: 0.7, chest: 0.3 }), ring(1.25, 0.191, 0.134, 0.004, { spine: 0.2, chest: 0.8 }),
    ring(1.33, 0.205, 0.140, 0.003, { chest: 1 }), ring(1.40, 0.200, 0.126, -0.006, { chest: 1 }), ring(1.450, 0.166, 0.098, -0.014, { chest: 1 }),
    ring(1.488, 0.098, 0.076, -0.018, { chest: 0.85, neck: 0.15 }, { push: neckline }), ring(1.484, 0.082, 0.064, -0.018, { chest: 0.85, neck: 0.15 }, { push: neckline, c: '#4d431c' }),
  ], 12, { uv: (k, j, p) => [(k / 12) * 3, p[1] * 3] });
  // Puffed short sleeves
  const from = s.mark(), arm = (px, py, ax, ay, a, b, w, c) => ({ p: [px, py, -0.01], u: [-ay, ax, 0], v: [0, 0, 1], r: [a, b], w, c });
  s.loft([
    arm(0.095, 1.392, 1, 0, 0.050, 0.075, { chest: 1 }, SHIRT), arm(0.160, 1.392, 0.85, -0.52, 0.071, 0.090, { chest: 0.35, clavL: 0.4, armL: 0.25 }, SHIRT),
    arm(0.207, 1.363, 0.5, -0.866, 0.077, 0.090, { clavL: 0.3, armL: 0.7 }, SHIRT), arm(0.230, 1.310, 0.26, -0.966, 0.077, 0.088, { armL: 1 }, mixed(SHIRT, SHIRT_LOW, 0.3)),
    arm(0.246, 1.252, 0.26, -0.966, 0.074, 0.080, { armL: 1 }, mixed(SHIRT, SHIRT_LOW, 0.75)), arm(0.248, 1.246, 0.26, -0.966, 0.045, 0.05, { armL: 1 }, '#2b250f'),
  ], 10, { uv: (k, j) => [(k / 10) * 1.5, j * 0.2] });
  s.mirrored(from);
  // Trousers: the hips split into two legs without a seam
  const green = (y) => mixed(GREEN_LOW, GREEN, y01(y, 0.2, 0.85)), hips = [[1.0, 0.153, 0.108], [0.95, 0.168, 0.120], [0.885, 0.179, 0.129]];
  const rows = s.loft(hips.map(([y, a, b]) => ({ p: [0, y, -0.002], r: [a, b], box: 0.2, c: green(y), w: { root: 1 } })), 12, { uv: (k, j, p) => [(k / 12) * 3, p[1] * 3] });
  const legs = s.mark(), angle = [126, 90, 45, 0, -45, -90, -126, -155, 180, 155, 126];
  const top = [3, 2, 1, 0, 11, 10, 9].map((k) => s.pos.slice((rows[2] + k) * 3, (rows[2] + k) * 3 + 3)).concat([[0, 0.845, -0.045], [0, 0.842, 0], [0, 0.845, 0.045]]);
  let loop = angle.map((_, k) => s.point(top[k % 10], green(0.8), [(k / 10) * 2, top[k % 10][1] * 3], { root: 1 }));
  const leg = [[0.79, 0.099, 0.002, 0.086, 0.100], [0.70, 0.109, 0.005, 0.077, 0.090], [0.60, 0.117, 0.008, 0.069, 0.079], [0.535, 0.122, 0.011, 0.065, 0.073], [0.49, 0.125, 0.012, 0.063, 0.071], [0.43, 0.129, 0.006, 0.061, 0.071], [0.32, 0.136, -0.004, 0.060, 0.070], [0.225, 0.141, -0.012, 0.067, 0.077], [0.178, 0.143, -0.013, 0.077, 0.089], [0.182, 0.143, -0.013, 0.045, 0.050]];
  const moves = (y) => (y > 0.75 ? { root: 0.3, thighL: 0.7 } : y > 0.55 ? { thighL: 1 } : y > 0.51 ? { thighL: 0.75, shinL: 0.25 } : y > 0.47 ? { thighL: 0.4, shinL: 0.6 } : { shinL: 1 });
  leg.forEach(([y, x, z, a, b], j) => {
    const next = angle.map((d, k) => s.point([x + Math.cos((d * Math.PI) / 180) * a, y, z + Math.sin((d * Math.PI) / 180) * b], j === leg.length - 1 ? new THREE.Color('#10210f') : green(y), [(k / 10) * 2, y * 3], moves(y)));
    for (let k = 0; k < 10; k++) s.idx.push(loop[k], loop[k + 1], next[k], loop[k + 1], next[k + 1], next[k]);
    loop = next;
  });
  s.outward(legs.faces, [0.11, 0.55, 0]);
  s.mirrored(legs);
  return s;
}

function plain() {
  const s = new Shape();
  // Belt
  s.loft([[1.012, 0.150, 0.106], [1.008, 0.171, 0.124], [0.962, 0.177, 0.128], [0.958, 0.160, 0.112]].map(([y, a, b]) => ({ p: [0, y, 0], r: [a, b], box: 0.22, c: BELT, w: { root: 1 } })), 12);
  const from = s.mark(), skin = (t) => mixed(SKIN, SKIN_LOW, t);
  const along = (px, py, pz, a, b, w, c, d = [0.2, -0.98]) => ({ p: [px, py, pz], u: [-d[1], d[0], 0], v: [0, 0, 1], r: [a, b], w, c });
  // Arm and wristband
  s.loft([
    along(0.234, 1.30, -0.010, 0.048, 0.050, { armL: 1 }, skin(0.6)), along(0.247, 1.225, -0.010, 0.053, 0.056, { armL: 1 }, skin(0.2)), along(0.255, 1.18, -0.014, 0.046, 0.050, { armL: 0.85, foreL: 0.15 }, skin(0.2)),
    along(0.262, 1.145, -0.018, 0.041, 0.045, { armL: 0.45, foreL: 0.55 }, skin(0.4)), along(0.271, 1.10, -0.014, 0.046, 0.050, { foreL: 1 }, skin(0.2)), along(0.281, 1.05, -0.008, 0.044, 0.047, { foreL: 1 }, skin(0.2)),
    along(0.298, 0.97, 0.000, 0.032, 0.036, { foreL: 1 }, skin(0.5)), along(0.311, 0.905, 0.005, 0.024, 0.031, { foreL: 0.5, handL: 0.5 }, skin(0.6)),
  ], 9);
  s.loft([[0.966, 0.02, 0.026], [0.962, 0.036, 0.041], [0.914, 0.032, 0.038], [0.910, 0.018, 0.024]].map(([y, a, b]) => along(0.312 - (y - 0.905) * 0.21, y, 0.004, a, b, { foreL: 1 }, BAND)), 9);
  // Hand: a palm, fingers together, and a thumb
  s.loft([
    along(0.310, 0.912, 0.005, 0.022, 0.029, { handL: 1 }, skin(0.4)), along(0.317, 0.875, 0.008, 0.024, 0.040, { handL: 1 }, skin(0.2)), along(0.324, 0.835, 0.012, 0.022, 0.046, { handL: 1 }, skin(0.1)),
    along(0.327, 0.805, 0.013, 0.020, 0.045, { handL: 0.4, fingersL: 0.6 }, skin(0.2)), along(0.324, 0.772, 0.014, 0.018, 0.041, { fingersL: 1 }, skin(0.3)), along(0.314, 0.742, 0.014, 0.015, 0.034, { fingersL: 1 }, skin(0.5), [-0.3, -0.95]), along(0.304, 0.728, 0.013, 0.007, 0.020, { fingersL: 1 }, skin(0.6), [-0.5, -0.86]),
  ], 8, { cap: [false, true] });
  s.loft([
    along(0.316, 0.880, 0.030, 0.015, 0.018, { handL: 1 }, skin(0.2)), along(0.312, 0.850, 0.056, 0.015, 0.015, { handL: 1 }, skin(0.1)), along(0.305, 0.815, 0.066, 0.013, 0.013, { handL: 1 }, skin(0.2)), along(0.299, 0.790, 0.066, 0.008, 0.008, { handL: 1 }, skin(0.5)),
  ], 6, { cap: [false, true] });
  // Boots
  const boot = (y) => mixed(BOOT_LOW, BOOT, y / 0.13);
  s.loft([[0.25, 0.046, 0.052, -0.012], [0.16, 0.045, 0.053, -0.014], [0.105, 0.043, 0.056, -0.014], [0.06, 0.042, 0.058, -0.014]].map(([y, a, b, z]) => ({ p: [0.144, y, z], r: [a, b], c: boot(y), w: y > 0.12 ? { shinL: 0.8, footL: 0.2 } : { footL: 1 } })), 9);
  const foot = [[-0.092, 0.142, 0.026, 0.070], [-0.074, 0.142, 0.040, 0.105], [-0.02, 0.143, 0.045, 0.128], [0.03, 0.147, 0.048, 0.118], [0.075, 0.152, 0.052, 0.090], [0.115, 0.157, 0.054, 0.072], [0.155, 0.159, 0.049, 0.060], [0.182, 0.158, 0.034, 0.044], [0.192, 0.157, 0.018, 0.026]];
  const f0 = s.pos.length / 3;
  s.loft(foot.map(([z, x, a, h]) => ({ p: [x, h / 2, z], u: [1, 0, 0], v: [0, 1, 0], r: [a, h / 2], box: 0.6, c: BOOT, w: z < 0.06 ? { footL: 1 } : z < 0.1 ? { footL: 0.5, toeL: 0.5 } : { toeL: 1 } })), 10, { cap: [true, true] });
  for (let i = f0; i < s.pos.length / 3; i++) { const c = boot(s.pos[i * 3 + 1]); s.col.splice(i * 3, 3, c.r, c.g, c.b); }
  s.mirrored(from);
  return s;
}

// The head is drawn at one size, then made a little bigger and set on the neck.
const big = 1.12, at = (y) => 1.535 + (y - 1.565) * big;
function head() {
  const s = new Shape(), seg = 16;
  const back = -Math.PI / 2, uv = (k, j, p) => [k / seg, (p[1] - 1.38) / 0.46]; // start each ring at the back
  const skull = (y, half, front, back, nose = 0, w = { head: 1 }) => ({ y, half, front, back, nose, w });
  const neck = [
    skull(1.405, 0.130, 0.080, 0.085, 0, { chest: 1 }), skull(1.450, 0.092, 0.062, 0.080, 0, { chest: 0.8, neck: 0.2 }), skull(1.485, 0.069, 0.054, 0.076, 0, { neck: 1 }), skull(1.530, 0.062, 0.046, 0.075, 0, { neck: 0.6, head: 0.4 }),
    skull(1.575, 0.062, 0.044, 0.078, 0, { neck: 0.1, head: 0.9 }), skull(1.625, 0.055, 0.040, 0.076, 0, { head: 1 }),
  ];
  const rows = [
    skull(1.570, 0.016, 0.070, -0.040), skull(1.574, 0.033, 0.083, -0.018), skull(1.590, 0.045, 0.092, 0.004), skull(1.607, 0.055, 0.092, 0.026), skull(1.624, 0.061, 0.091, 0.050), skull(1.640, 0.065, 0.090, 0.071, 0.005), skull(1.651, 0.067, 0.089, 0.081, 0.021), skull(1.663, 0.069, 0.088, 0.088, 0.022),
    skull(1.682, 0.071, 0.085, 0.094, 0.012), skull(1.699, 0.0725, 0.083, 0.097, 0.005), skull(1.716, 0.074, 0.090, 0.099, 0.002), skull(1.740, 0.0745, 0.088, 0.098), skull(1.765, 0.071, 0.080, 0.092), skull(1.787, 0.062, 0.066, 0.079), skull(1.803, 0.047, 0.047, 0.060), skull(1.812, 0.027, 0.026, 0.036), skull(1.815, 0.008, 0.008, 0.012),
  ];
  // Half-circles of different depth, front and back, so there is a face and a back of the head.
  for (const [list, box] of [[neck, 0], [rows, 0.12]]) s.loft(list.map((r) => ({
    p: [0, box ? at(r.y) : r.y, -0.008], r: [r.half * big, 1], c: box || r.y < 1.5 ? '#ffffff' : r.y < 1.55 ? '#efe3dc' : '#d6c2b6', w: r.w, box, // the neck darkens under the jaw
   
    push: (k) => { const a = (k / seg) * Math.PI * 2 + back, d = Math.sin(a), e = 1 - box * 0.55, z = Math.sign(d) * Math.abs(d) ** e; return [0, 0, z * ((d > 0 ? r.front : r.back) * big - 1) + (k === seg / 2 ? r.nose * big : 0)]; },
  })), seg, { uv, turn: back, cap: [box > 0, box > 0] });
  const from = s.mark(), ear = [0.64, (at(1.66) - 1.38) / 0.46];
  s.loft([[-0.030, 0.004, 0.012], [-0.022, 0.012, 0.028], [-0.004, 0.013, 0.033], [0.008, 0.007, 0.020]].map(([z, a, b]) => ({ p: [0.080 + (z < -0.01 ? 0.005 : 0), at(1.688), z - 0.006], u: [1, 0, 0], v: [0, 1, 0], r: [a * 0.8, b * 0.9], c: '#ffffff', w: { head: 1 } })), 7, { uv: () => ear, cap: [true, true] });
  s.mirrored(from);
  return s;
}

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// Knitted-looking cloth: short soft strokes, lighter and darker.
const cloth = () => canvas(256, 256, (g) => {
  g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * 256, y = rnd() * 256, l = 8 + rnd() * 26, w = 2 + rnd() * 4;
    g.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${0.1 + rnd() * 0.16})` : `rgba(70,70,70,${0.08 + rnd() * 0.16})`;
    for (const dx of [0, -256]) for (const dy of [0, -256]) { g.beginPath(); g.ellipse(x + dx, y + dy, w / 2, l / 2, 0, 0, 7); g.fill(); }
  }
});

// The face, painted on a strip that wraps round the head: middle of the strip is the front.
const face = () => canvas(1024, 512, (g) => {
  const Y = (y) => 512 * (1 - (at(y) - 1.38) / 0.46), X = (deg) => 512 + (deg / 360) * 1024;
  const soft = (x, y, rx, ry, c, a) => { g.save(); g.translate(x, y); g.scale(rx, ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, c + a); r.addColorStop(1, c + '00'); g.fillStyle = r; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
  const path = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([d, y], i) => (i ? g.lineTo(X(d), Y(y)) : g.moveTo(X(d), Y(y)))); g.fill(); };
  g.fillStyle = SKIN; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 500; i++) soft(rnd() * 1024, rnd() * 512, 10 + rnd() * 26, 10 + rnd() * 20, rnd() < 0.5 ? '#e0a77e' : '#a96f4b', '1c');
  for (const s of [-1, 1]) { soft(X(s * 40), Y(1.655), 60, 40, '#b5694a', '50'); soft(X(s * 22), Y(1.700), 46, 26, '#7a452b', 'a0'); soft(X(s * 62), Y(1.63), 60, 50, '#8a5638', '50'); soft(X(s * 9.5), Y(1.654), 13, 11, '#6e3b26', 'b0'); soft(X(s * 9), Y(1.685), 10, 26, '#8a5638', '80'); }
  // A shaved head: just a little shadow where hair would grow
  const hair = '#33241a';
  for (let d = -180; d < 180; d += 12) soft(X(d + 6), Y(Math.abs(d + 6) < 60 ? 1.80 : 1.745), 60, Math.abs(d + 6) < 60 ? 34 : 74, '#7d5b45', '3a');
  for (const s of [-1, 1]) {
    // Eye, then brow
    path([[s * 13.5, 1.6975], [s * 18, 1.7035], [s * 24, 1.7045], [s * 30.5, 1.6985], [s * 25, 1.6935], [s * 18, 1.6930]], '#e9e2d4');
    g.fillStyle = '#4b6a78'; g.beginPath(); g.ellipse(X(s * 21.6), Y(1.6988), 9.5, 7.6, 0, 0, 7); g.fill();
    g.fillStyle = '#14100c'; g.beginPath(); g.ellipse(X(s * 21.6), Y(1.6988), 4.6, 4.6, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.fillRect(X(s * 21.6) + 1, Y(1.6988) - 5, 3, 3);
    path([[s * 12.5, 1.6975], [s * 18, 1.7060], [s * 24, 1.7072], [s * 32, 1.6985], [s * 24, 1.7040], [s * 18, 1.7028]], '#3a2114');
    path([[s * 8, 1.7105], [s * 8.5, 1.7195], [s * 21, 1.7235], [s * 33, 1.7195], [s * 36, 1.7120], [s * 22, 1.7150]], hair);
  }
  // Mouth, moustache and a short beard
  path([[-16, 1.6240], [-5, 1.6285], [0, 1.6272], [5, 1.6285], [16, 1.6240], [7, 1.6165], [-7, 1.6165]], '#a05c46');
  path([[-16.5, 1.6240], [0, 1.6240], [16.5, 1.6240], [0, 1.6220]], '#4a2218');
  path([[0, 1.6405], [10, 1.6400], [20, 1.6310], [26, 1.6090], [21, 1.6080], [16, 1.6265], [7, 1.6305], [0, 1.6290], [-7, 1.6305], [-16, 1.6265], [-21, 1.6080], [-26, 1.6090], [-20, 1.6310], [-10, 1.6400]], hair);
  path([[-8, 1.6110], [8, 1.6110], [24, 1.6085], [25, 1.5960], [19, 1.5800], [9, 1.5745], [-9, 1.5745], [-19, 1.5800], [-25, 1.5960], [-24, 1.6085]], hair);
  for (let i = 0; i < 160; i++) { const d = rnd() * 34 - 17, y = 1.582 + rnd() * 0.026; g.strokeStyle = rnd() < 0.6 ? 'rgba(92,64,38,.55)' : 'rgba(20,12,6,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(d), Y(y)); g.lineTo(X(d) + rnd() * 4 - 2, Y(y) + 9); g.stroke(); }
});

let made = null;
function make(motion) {
  if (made) return made;
  const names = motion.bones.map((b) => b[0]), mat = (map) => new THREE.MeshLambertMaterial({ vertexColors: true, map });
  return (made = { names, parts: [[clothes(), mat(cloth())], [plain(), mat(null)], [head(), mat(face())]].map(([s, m]) => [s.geometry(names), m]) });
}

export class Person {
  constructor(motion) {
    const { parts } = make(motion);
    this.moves = new Moves(motion);
    this.object = new THREE.Group();
    this.bones = this.moves.names.map((name, i) => { const b = new THREE.Bone(); b.name = name; b.position.copy(this.moves.offset[i]); return b; });
    this.bones.forEach((b, i) => { const up = this.moves.parent[i]; if (up >= 0) this.bones[up].add(b); });
    this.object.add(this.bones[0]);
    this.object.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(this.bones);
    for (const [g, m] of parts) {
      const mesh = new THREE.SkinnedMesh(g, m);
      mesh.bind(skeleton, new THREE.Matrix4());
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      this.object.add(mesh);
    }
  }

  update(dt, x, z, a, v) {
    this.moves.update(dt, x, z, a, v);
    this.object.position.set(x, 0, z);
    this.object.rotation.y = a;
    this.bones.forEach((b, i) => b.quaternion.copy(this.moves.local[i]));
    this.bones[0].position.copy(this.moves.offset[0]).add(this.moves.root);
  }
}
