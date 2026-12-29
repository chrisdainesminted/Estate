// The night around the Fallen throne: black high up and purple below, with stars all around. And the same sky during the Eclipse.
import { hsl, random } from "../home/shape.mjs";

const FAR = 8000, FULL = Math.PI * 2;
/** The colour at a height, from straight down (-1.6) to straight up. */
const NIGHT = [[-1.6, 0x0c0716], [-0.8, 0x1e0f2e], [-0.2, 0x3a1c4e], [0.02, 0x3c1d50], [0.22, 0x23122f], [0.5, 0x100a1a], [1.6, 0x050409]];
const DARK = [[-1.6, 0x020203], [-0.1, 0x0c0806], [0.1, 0x100a05], [0.6, 0x040305], [1.6, 0x010102]];

const parts = (colour) => [colour >> 16, (colour >> 8) & 255, colour & 255];
const mix = (a, b, t) => parts(a).reduce((sum, value, i) => (sum << 8) | Math.round(value * (1 - t) + parts(b)[i] * t), 0);
function toGame(colour) {
  const [r, g, b] = parts(colour).map((value) => value / 255), high = Math.max(r, g, b), low = Math.min(r, g, b), light = (high + low) / 2, range = high - low;
  if (!range) return hsl(0, 0, light * 127);
  const hue = high === r ? ((g - b) / range + 6) % 6 : high === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return hsl(Math.round((hue / 6) * 63), (range / (light < 0.5 ? high + low : 2 - high - low)) * 7, light * 127);
}
function colourAt(stops, up) {
  const i = stops.findIndex(([to], n) => n && up <= to);
  if (i < 0) return stops.at(-1)[1];
  const [from, a] = stops[i - 1], [to, b] = stops[i];
  return mix(a, b, (up - from) / (to - from));
}

/** `eclipse`: a black sun with a ring of gold light high in the north, and fewer stars. */
export function night(eclipse) {
  const points = [], faces = [], next = random(eclipse ? 19 : 17), stops = eclipse ? DARK : NIGHT;
  const point = (around, up, far = FAR) => points.push({ at: [Math.sin(around) * Math.cos(up) * far, -Math.sin(up) * far, Math.cos(around) * Math.cos(up) * far].map((value) => Math.round(value) || 0) }) - 1;
  const face = (a, b, c, colour) => faces.push({ corners: [a, b, c], colour: toGame(colour), shade: 1, clear: 0, order: 0, group: 0 });
  const sides = 40, bands = 36;
  const grid = Array.from({ length: bands + 1 }, (_, band) => Array.from({ length: sides }, (_, side) => point(((side + (band & 1) / 2) / sides) * FULL, -1.57 + (Math.PI / 2 + 1.57) * (band / bands))));
  for (let band = 0; band < bands; band++) for (let side = 0; side < sides; side++) {
    const other = (side + 1) % sides, [a, c, d, e] = [grid[band][side], grid[band][other], grid[band + 1][side], grid[band + 1][other]];
    const colour = () => colourAt(stops, -1.57 + (Math.PI / 2 + 1.57) * ((band + 0.5) / bands) + (next() - 0.5) * 0.04);
    if (band & 1) { face(a, c, e, colour()); face(a, e, d, colour()); } else { face(a, c, d, colour()); face(c, e, d, colour()); }
  }
  /** A flat shape in the sky, given as steps from its middle. */
  const patch = (around, up, corners, colour, far) => {
    const middle = point(around, up, far), ring = corners.map(([x, y]) => point(around + x / Math.max(0.25, Math.cos(up)), up + y, far));
    ring.forEach((at, i) => face(middle, at, ring[(i + 1) % ring.length], colour));
  };
  const round = (size, count, wobble = () => 1) => Array.from({ length: count }, (_, i) => { const t = (i / count) * FULL, r = size * wobble(i); return [Math.cos(t) * r, Math.sin(t) * r]; });
  for (let i = 0; i < (eclipse ? 120 : 700); i++) {
    const up = Math.asin(next() * 1.75 - 0.78), size = 0.0013 + next() ** 6 * 0.0034, colour = mix(0x8a80b0, next() < 0.15 ? 0xffe2a0 : 0xffffff, next());
    patch(next() * FULL, up, [[-size, 0], [0, size], [size, 0], [0, -size]], colour, FAR - 500);
  }
  if (eclipse) {
    const [around, up, size] = [0, 0.52, 0.13];
    [[2.6, 0.12], [2.1, 0.22], [1.7, 0.4], [1.35, 0.7], [1.12, 1]].forEach(([wide, bright], k) => patch(around, up, round(size * wide, 40, (i) => (k < 3 ? (i % 2 ? 1.12 : 0.86) : 1)), mix(colourAt(stops, up), k === 4 ? 0xfff0b0 : 0xf0a020, bright), FAR - 1000 - k * 60));
    patch(around, up, round(size, 40), 0x000000, FAR - 1400);
  }
  return { points, faces, groups: { points: false, faces: false } };
}
