// The town map and the movement rules. The server and the browser both run
// this file, so they always agree on where the walls are.
export const TILE = 16;
export const W = 48;
export const H = 36;
export const SPEED = 80; // pixels per second
export const SPAWN = { x: 24 * TILE, y: 21 * TILE };

export const HOUSES = [
  { x: 14, y: 9, w: 6, h: 5, roof: '#b5483a' },
  { x: 28, y: 9, w: 6, h: 5, roof: '#3f6f9f' },
  { x: 13, y: 22, w: 5, h: 5, roof: '#7a5a9c' },
  { x: 30, y: 22, w: 6, h: 5, roof: '#b8862f' },
];
export const FOUNTAIN = { x: 23, y: 17, w: 2, h: 2 };

// Tiles: . grass  * flowers  , path  ~ water  = bridge  T tree  # building
const WALKABLE = new Set(['.', '*', ',', '=']);

// Same answer everywhere for the same tile, so no map file is needed.
export function noise(x, y) {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function buildMap() {
  const m = [];
  for (let y = 0; y < H; y++) {
    m.push([]);
    for (let x = 0; x < W; x++) {
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      const n = noise(x, y);
      m[y].push(edge < 2 || (edge < 6 && n < 0.3) ? 'T' : n > 0.93 ? '*' : '.');
    }
  }
  const fill = (x, y, w, h, t) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) m[j][i] = t;
  };
  for (let y = 0; y < H; y++) fill(39 + Math.round(Math.sin(y / 4) * 1.5), y, 3, 1, '~');
  fill(3, 17, 42, 2, ',');
  fill(23, 3, 2, 30, ',');
  fill(20, 14, 8, 8, ',');
  for (let x = 36; x < 45; x++) for (const y of [17, 18]) if (x > 36 && x < 43) m[y][x] = '=';
  for (const h of HOUSES) {
    fill(h.x, h.y, h.w, h.h, '#');
    const door = h.x + (h.w >> 1);
    if (h.y < 17) fill(door, h.y + h.h, 1, 17 - h.y - h.h, ',');
    else { // lower houses: a path from the door around to the main road
      const row = h.y + h.h;
      fill(Math.min(door, 23), row, Math.abs(door - 23) + 1, 1, ',');
    }
  }
  fill(FOUNTAIN.x, FOUNTAIN.y, FOUNTAIN.w, FOUNTAIN.h, '#');
  return m;
}
export const MAP = buildMap();

export const tileAt = (tx, ty) => MAP[ty]?.[tx] ?? 'T';

// x, y is where the feet are. The body above the feet may overlap walls.
export function blocked(x, y) {
  for (const px of [x - 5, x + 5]) for (const py of [y - 5, y]) {
    if (!WALKABLE.has(tileAt(Math.floor(px / TILE), Math.floor(py / TILE)))) return true;
  }
  return false;
}

// Moves p in place. Each axis is tried alone, so you slide along walls.
export function step(p, dx, dy, dt) {
  const len = Math.hypot(dx, dy);
  if (!len) return;
  const k = SPEED / Math.max(1, len);
  let left = Math.min(dt, 0.25);
  while (left > 1e-6) { // short steps, so a slow tick can't jump through a wall
    const s = Math.min(left, 0.05);
    left -= s;
    const nx = p.x + dx * k * s;
    if (!blocked(nx, p.y)) p.x = nx;
    const ny = p.y + dy * k * s;
    if (!blocked(p.x, ny)) p.y = ny;
  }
}

export function facing(dx, dy, old) {
  if (!dx && !dy) return old;
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'l' : 'r') : dy < 0 ? 'u' : 'd';
}
