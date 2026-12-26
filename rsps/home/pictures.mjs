// Pictures of our own for the ground and the waterfalls. They repeat without a seam, and use few colours, as the game stores them.
import { random } from "./shape.mjs";

function paint(size, colourAt) {
  const data = Buffer.alloc(size * size * 4, 255);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) colourAt(x, y).forEach((value, i) => { data[(y * size + x) * 4 + i] = Math.max(4, Math.min(255, Math.round(value / 6) * 6)); });
  return { width: size, height: size, data };
}
const mix = (a, b, t) => a.map((value, i) => value * (1 - t) + b[i] * t);

/** Soft patches: numbers from 0 to 1 on a grid of `across` by `down`, blended in between. */
function patches(size, seed, across, down = across) {
  const next = random(seed), grid = Array.from({ length: across * down }, next);
  return (x, y) => {
    const u = (x * across) / size, v = (y * down) / size, i = Math.floor(u), j = Math.floor(v);
    const at = (a, b) => grid[(((b % down) + down) % down) * across + (((a % across) + across) % across)];
    const row = (b) => at(i, b) * (1 - u + i) + at(i + 1, b) * (u - i);
    return row(j) * (1 - v + j) + row(j + 1) * (v - j);
  };
}

/** Big and small slabs with moss between them: [x, y, width, height] in a picture of 256. */
const SLABS = [[0, 0, 120, 84], [120, 0, 80, 56], [200, 0, 56, 84], [120, 56, 80, 70], [0, 84, 64, 92], [64, 84, 56, 60], [200, 84, 56, 70], [120, 126, 80, 58], [64, 144, 56, 112], [0, 176, 64, 80], [200, 154, 56, 102], [120, 184, 80, 72]];
export function slabs() {
  const size = 256, moss = patches(size, 4, 4), grain = patches(size, 8, 32), bend = patches(size, 21, 8), next = random(12), tint = SLABS.map(next);
  const turn = (value) => (value + size) % size;
  return paint(size, (x0, y0) => {
    const x = turn(x0 + Math.round((bend(x0, y0) - 0.5) * 8)), y = turn(y0 + Math.round((bend(y0, x0) - 0.5) * 8));
    const i = SLABS.findIndex(([a, b, c, d]) => x >= a && x < a + c && y >= b && y < b + d), [a, b, c, d] = SLABS[i];
    const edge = Math.min(x - a, a + c - 1 - x, y - b, b + d - 1 - y);
    if (edge < 3) return mix([146, 132, 98], [108, 134, 66], moss(x0, y0) > 0.55 ? 1 : 0.15);
    const shade = (edge < 6 ? -12 : 0) + (grain(x0, y0) - 0.5) * 11 + (moss(x0, y0) - 0.5) * 10;
    return mix([198, 182, 146], [228, 212, 174], tint[i]).map((value) => value + shade);
  });
}

/** Falling water, in long streaks. */
export function water() {
  const size = 128, broad = patches(size, 3, 8, 2), thin = patches(size, 6, 32, 4), foam = patches(size, 9, 16, 5);
  return paint(size, (x, y) => {
    const light = broad(x, y) * 0.5 + thin(x, y) * 0.5, base = mix([96, 146, 178], [186, 222, 234], light);
    return foam(x, y) > 0.72 || light > 0.72 ? mix(base, [246, 250, 250], 0.75) : base;
  });
}

/** A quarter of a picture, for one tile of the two by two that it covers. */
export function quarter({ width, data }, right, down) {
  const size = width / 2, out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) { const from = ((down * size + y) * width + right * size) * 4; data.copy(out, y * size * 4, from, from + size * 4); }
  return { width: size, height: size, data: out };
}
