// Pictures of our own for every kind of ground, and for the waterfalls. They repeat without a seam, and use few colours, as the game stores them.
import { random } from "../home/shape.mjs";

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
const SUNLIT = { joint: [146, 132, 98], moss: [108, 134, 66], dark: [198, 182, 146], light: [228, 212, 174] };
/** The same slabs in the dark stone of the Fallen throne, with dust in place of moss. */
export const dusk = () => slabs({ joint: [30, 27, 40], moss: [52, 46, 62], dark: [70, 64, 88], light: [98, 91, 118] });
export function slabs(colours = SUNLIT) {
  const size = 256, moss = patches(size, 4, 4), grain = patches(size, 8, 32), bend = patches(size, 21, 8), next = random(12), tint = SLABS.map(next);
  const turn = (value) => (value + size) % size;
  return paint(size, (x0, y0) => {
    const x = turn(x0 + Math.round((bend(x0, y0) - 0.5) * 8)), y = turn(y0 + Math.round((bend(y0, x0) - 0.5) * 8));
    const i = SLABS.findIndex(([a, b, c, d]) => x >= a && x < a + c && y >= b && y < b + d), [a, b, c, d] = SLABS[i];
    const edge = Math.min(x - a, a + c - 1 - x, y - b, b + d - 1 - y);
    if (edge < 3) return mix(colours.joint, colours.moss, moss(x0, y0) > 0.55 ? 1 : 0.15);
    const shade = (edge < 6 ? -12 : 0) + (grain(x0, y0) - 0.5) * 11 + (moss(x0, y0) - 0.5) * 10;
    return mix(colours.dark, colours.light, tint[i]).map((value) => value + shade);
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

/** Draws `count` short strokes on a picture that repeats: each a line of dots from a place along a way. */
function strokes(size, seed, count, stroke) {
  const next = random(seed), over = new Map();
  for (let i = 0; i < count; i++) {
    const { long, slope, value } = stroke(next), x = next() * size, y = next() * size;
    for (let t = 0; t < long; t++) {
      const px = (Math.floor(x + slope * t) + size * 2) % size, py = (Math.floor(y - t) + size * 2) % size;
      over.set(py * size + px, value * (0.35 + (0.65 * t) / long));
    }
  }
  return (x, y) => over.get(y * size + x) ?? 0;
}

/** Grass: soft light and dark patches, with blades in it that are dark at the foot and light at the tip. */
export function grass() {
  const size = 512, wide = patches(size, 31, 4), small = patches(size, 32, 14), fine = patches(size, 33, 64);
  const blades = strokes(size, 34, 15000, (next) => ({ long: 5 + Math.floor(next() * 8), slope: (next() - 0.5) * 1.1, value: next() < 0.45 ? -1 : 0.4 + next() * 0.6 }));
  return paint(size, (x, y) => {
    const light = 0.5 + (wide(x, y) - 0.5) * 0.45 + (small(x, y) - 0.5) * 0.35 + (fine(x, y) - 0.5) * 0.22, blade = blades(x, y);
    const base = mix([46, 80, 28], [88, 124, 50], light);
    return blade < 0 ? mix(base, [30, 56, 20], -blade * 0.5) : mix(base, [124, 156, 74], blade * 0.45);
  });
}

/** Bare rock: lumps that catch the light on one side, and chips. */
const EARTH = { dark: [50, 43, 36], light: [106, 93, 76], crack: [30, 25, 21], chip: [132, 117, 96] };
/** The same rock, burnt grey. */
export const ash = () => rock({ dark: [36, 38, 36], light: [80, 84, 78], crack: [20, 21, 21], chip: [104, 108, 100] });
export function rock(colours = EARTH) {
  const size = 256, wide = patches(size, 41, 4), lump = patches(size, 42, 11), small = patches(size, 45, 27), fine = patches(size, 43, 64);
  const chips = strokes(size, 44, 420, (next) => ({ long: 4 + Math.floor(next() * 9), slope: (next() - 0.5) * 3, value: next() < 0.6 ? -1 : 0.8 }));
  const high = (x, y) => lump(x, y) * 0.62 + small(x, y) * 0.38;
  return paint(size, (x, y) => {
    const slope = (high(x, y) - high((x + 3) % size, (y + 4) % size)) * 1.5, chip = chips(x, y);
    const base = mix(colours.dark, colours.light, Math.max(0, Math.min(1, 0.46 + (wide(x, y) - 0.5) * 0.4 + slope + (fine(x, y) - 0.5) * 0.25)));
    return chip < 0 ? mix(base, colours.crack, -chip * 0.5) : mix(base, colours.chip, chip * 0.35);
  });
}

/** Sand: long ripples of the wind, and grains. */
export function sand() {
  const size = 256, wide = patches(size, 51, 4), bend = patches(size, 52, 6), fine = patches(size, 53, 128);
  return paint(size, (x, y) => {
    const ripple = Math.sin(((y + bend(x, y) * 40) / size) * Math.PI * 2 * 12) * 0.5 + 0.5;
    return mix([176, 142, 88], [222, 192, 130], 0.18 + ripple * 0.3 + wide(x, y) * 0.32 + (fine(x, y) - 0.5) * 0.3);
  });
}

/** A picture cut in squares of one tile each, row by row from its top. */
export function cut({ width, data }, across) {
  const size = width / across;
  return Array.from({ length: across * across }, (_, i) => {
    const right = i % across, down = Math.floor(i / across), out = Buffer.alloc(size * size * 4);
    for (let y = 0; y < size; y++) { const from = ((down * size + y) * width + right * size) * 4; data.copy(out, y * size * 4, from, from + size * 4); }
    return { width: size, height: size, data: out };
  });
}
/** The colour of a picture as a whole, for the map. */
export function average({ data }) {
  const sum = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) for (const c of [0, 1, 2]) sum[c] += data[i + c];
  return sum.map((value) => Math.round(value / (data.length / 4))).reduce((all, value) => all * 256 + value);
}
