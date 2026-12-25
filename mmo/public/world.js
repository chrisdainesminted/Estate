// The shape of the land and the movement rules, in metres. The server and the
// browser both run this file, so they always agree on where things are.
export const WALK = 1.8, RUN = 5.2;
export const EDGE = 62; // how far from the middle you can walk
export const LAND = 240; // how much land is drawn
const BODY = 0.32; // how much room a person takes

// Same answer everywhere for the same spot, so no map file is needed.
export function noise(x, y) {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const ease = (t) => t * t * (3 - 2 * t);
export function smooth(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j);
  const a = noise(i, j), b = noise(i + 1, j), c = noise(i, j + 1), d = noise(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const pathX = (z) => Math.sin(z / 19) * 8 + Math.sin(z / 43 + 1) * 5 - 4;
export const pathGap = (x, z) => Math.abs(x - pathX(z)) * 0.9; // metres from the middle of the trail
export const SPAWN = { x: pathX(8), z: 8 };
// The homestead. HOUSE and every BOX is x, z (its middle), w, d (its size).
export const HOUSE = { x: 7.6, z: -4.2, w: 7, d: 5.2 };
export const OVEN = { x: -4.4, z: -1.6, r: 1.25 };
export const LOGS = { x: 13.6, z: 1.4, w: 5.4, d: 1.7 }, BENCH = { x: -3.3, z: 1.5, w: 1.7, d: 0.85 }, BEAMS = { x: -6.4, z: 1.7, w: 1.1, d: 3.2 };
export const STAIRS = { x: 5.9, z: -0.95, w: 1.7, d: 1.3 };
export const BARRELS = [{ x: 9.2, z: -1.05, r: 0.4 }, { x: 10.1, z: -1.2, r: 0.4 }, { x: -6.2, z: -0.7, r: 0.38 }];
export const FENCE = [[9.4, 8.2], [10.2, 5.6], [12.6, 3.9], [17, 3.1], [22, 3.6], [27, 5.6]];
export const WALLS = [[[-24, -5], [-16, -6.6], [-10, -6], [-6.2, -5.2]], [[13.5, -8.6], [19, -9.6], [26, -8.2]]];
export const STALL = { x: -5.6, z: 6.2, w: 2.8, d: 1.3 };
export const LAMPS = [{ x: 2.4, z: 0.2, r: 0.13 }, { x: -2.2, z: 9.6, r: 0.13 }];
export const CASTLE = { x: -1, z: -92 }; // scenery, beyond where you can walk
const BOXES = [HOUSE, LOGS, BENCH, BEAMS, STAIRS, STALL];

// Points every `gap` metres along a line of corners, with the way it runs there.
export function along(line, gap) {
  const out = [];
  let carry = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], len = Math.hypot(bx - ax, bz - az);
    for (; carry <= len; carry += gap) out.push({ x: ax + ((bx - ax) * carry) / len, z: az + ((bz - az) * carry) / len, turn: Math.atan2(-(bz - az), bx - ax) });
    carry -= len;
  }
  return out;
}

const rolling = (x, z) => smooth(x / 34 + 9, z / 34 + 4) * 5.4 + smooth(x / 11, z / 11) * 0.7 + smooth(x / 3.1, z / 3.1) * 0.1;
const yardY = rolling(HOUSE.x, HOUSE.z);
export function height(x, z) {
  let h = rolling(x, z) - 0.16 * Math.max(0, 1 - pathGap(x, z) / 1.6);
  const yard = Math.hypot((x - 4) / 1.5, z);
  if (yard < 16) h += (yardY + (h - yardY) * 0.22 - h) * ease(Math.min(1, (16 - yard) / 7)); // nearly level around the homestead
  const out = Math.hypot(x, z) - EDGE + 6;
  if (out > 0) h += Math.pow(out / 14, 1.6) * 3; // hills close the valley in
  const c = Math.hypot(x - CASTLE.x, z - CASTLE.z);
  return c < 30 ? h + (15 - h) * ease(Math.min(1, (30 - c) / 12)) : h; // a level top for the castle
}

const open = (x, z) => pathGap(x, z) < 3.4 || Math.hypot((x - 5) / 1.35, z - 1) < 17;
const grove = (x, z) => smooth(x / 17 + 40, z / 17 + 7); // trees gather in groves, with meadow between
export const TREES = [], ROCKS = [];
for (let i = -21; i <= 21; i++) for (let j = -21; j <= 21; j++) {
  const x = (i + (noise(i, j) - 0.5) * 0.85) * 5, z = (j + (noise(j + 99, i) - 0.5) * 0.85) * 5, r = Math.hypot(x, z);
  if (r > 106 || Math.hypot(x - CASTLE.x, z - CASTLE.z) < 21 || open(x, z) || noise(i * 7, j * 3) > (r > EDGE + 6 ? 0.5 : grove(x, z) > 0.52 ? 0.5 : 0.07)) continue;
  const s = 0.75 + noise(i + 50, j - 50) * 0.55;
  TREES.push({ x, z, s, r: 0.34 * s, turn: noise(j, i) * 6.28, kind: Math.floor(noise(i + 5, j) * 3) });
}
for (let i = 0; i < 60; i++) {
  const a = noise(i, 71) * 6.283, d = 5 + Math.sqrt(noise(i, 72)) * 62, x = Math.cos(a) * d, z = Math.sin(a) * d;
  const s = 0.3 + noise(i, 73) ** 4 * 2;
  if (pathGap(x, z) < 1.4 + s || Math.hypot((x - 5) / 1.5, z - 1) < 13) continue;
  if (TREES.some((t) => Math.hypot(t.x - x, t.z - z) < s + t.r)) continue;
  ROCKS.push({ x, z, s, r: s * 0.72, turn: noise(i, 74) * 6.28, solid: s > 0.6 });
}

// Solid things, filed by 6 m squares so each step checks only its neighbours.
const CELL = 6, cells = new Map();
const posts = [FENCE, ...WALLS].flatMap((line, i) => along(line, 0.3).map((p) => ({ ...p, r: i ? 0.3 : 0.14 })));
for (const o of [...TREES, ...ROCKS.filter((r) => r.solid), OVEN, ...BARRELS, ...LAMPS, ...posts]) {
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const k = `${Math.floor(o.x / CELL) + i},${Math.floor(o.z / CELL) + j}`;
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(o);
  }
}
const near = (x, z) => cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? [];

export function blocked(x, z) {
  if (Math.hypot(x, z) > EDGE + 0.01) return true;
  if (BOXES.some((b) => Math.abs(x - b.x) < b.w / 2 + BODY - 0.01 && Math.abs(z - b.z) < b.d / 2 + BODY - 0.01)) return true;
  return near(x, z).some((o) => Math.hypot(x - o.x, z - o.z) < o.r + BODY - 0.01);
}

// Moves p in place, sliding around whatever is in the way.
export function step(p, dx, dz, run, dt) {
  const len = Math.hypot(dx, dz);
  if (!len) return;
  const v = (run ? RUN : WALK) / Math.max(1, len);
  let left = Math.min(dt, 0.25);
  while (left > 1e-6) {
    const s = Math.min(left, 0.03);
    left -= s;
    let x = p.x + dx * v * s, z = p.z + dz * v * s;
    for (const o of near(x, z)) {
      const ox = x - o.x, oz = z - o.z, d = Math.hypot(ox, oz) || 1e-6, r = o.r + BODY;
      if (d < r) { x = o.x + (ox / d) * r; z = o.z + (oz / d) * r; }
    }
    for (const b of BOXES) {
      const bx = x - b.x, bz = z - b.z, hw = b.w / 2 + BODY, hd = b.d / 2 + BODY;
      if (Math.abs(bx) >= hw || Math.abs(bz) >= hd) continue;
      if (hw - Math.abs(bx) < hd - Math.abs(bz)) x = b.x + Math.sign(bx) * hw; else z = b.z + Math.sign(bz) * hd;
    }
    const d = Math.hypot(x, z);
    if (d > EDGE) { x *= EDGE / d; z *= EDGE / d; }
    if (!blocked(x, z)) { p.x = x; p.z = z; }
  }
}
