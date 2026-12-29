/** Skarn's cave: round and dark, with ribs of something large along its wall, bones and red fire. And its mouth, which stands somewhere in the Wilderness. */
import { createRequire } from "node:module";
import { addMap, addPieces } from "../completionist/cave.mjs";
import { smooth } from "../ground/smooth.mjs";
import { hsl, random, Shape, TILE } from "../home/shape.mjs";
import { blood, bone, brazier, chain, HOT, puddle, shaft, skull, stone, tube } from "./bones.mjs";

const Den = createRequire(import.meta.url)("./server/Den.WorldBoss.js");
const { SQUARE, MIDDLE, EDGE, OUT_AT, FIRES, HEAPS, MOUTH, OUT, walkable, far } = Den;
const FIRST = { model: 1_714_401, object: 133_200 }, GROUND = 100, FULL = Math.PI * 2, WIDE = 3;
const rock = (r) => hsl(r > 0.6 ? 1 : 0, 1, 14 + r * 13);

/** Its wall as places in tiles from its middle, around from one side of the tunnel to the other and along it. */
const TUNNEL = 2.1, END = OUT_AT[1] - MIDDLE[1] - 1.5;
const round = (angle) => EDGE + 1.35 + 0.4 * Math.sin(angle * 3 + 1) + 0.25 * Math.sin(angle * 7 + 2);
const WALL = (() => {
  const gap = TUNNEL / EDGE, out = [], parts = 58, deep = 4;
  for (let i = 0; i <= parts; i++) { const angle = -Math.PI / 2 + gap + ((FULL - 2 * gap) * i) / parts, r = round(angle); out.push([Math.cos(angle) * r, Math.sin(angle) * r]); }
  const [, from] = out.at(-1);
  for (let i = 1; i <= deep; i++) out.push([-TUNNEL, from + ((END - from) * i) / deep]);
  for (let i = 1; i < 4; i++) out.push([-TUNNEL + (TUNNEL * 2 * i) / 4, END]);
  for (let i = deep; i >= 1; i--) out.push([TUNNEL, out[0][1] + ((END - out[0][1]) * i) / deep]);
  return out;
})();

/** Which way is out of the cave, at each place of its wall. */
const AWAY = WALL.map((_, i) => { const count = WALL.length, [ax, ay] = WALL[(i + count - 1) % count], [bx, by] = WALL[(i + 1) % count], long = Math.hypot(bx - ax, by - ay); return [(by - ay) / long, -(bx - ax) / long]; });

/** The rock all around. Its faces only look inward, so from outside one sees through it into the cave. */
export function walls() {
  const next = random(301), shape = new Shape(), rows = [[0, -0.35], [0.8, 0.1], [1.9, 0.4], [3, 0.2], [4.1, 0.7], [5, 1.7]], count = WALL.length;
  const made = rows.map(([up, out], row) => WALL.map(([x, y], i) => { const off = out + (next() - 0.5) * (row ? 0.7 : 0.25); return shape.point((x + AWAY[i][0] * off) * TILE, -(up + (row ? (next() - 0.5) * 0.5 : 0)) * TILE, (y + AWAY[i][1] * off) * TILE); }));
  for (let row = 0; row + 1 < rows.length; row++) for (let i = 0; i < count; i++) {
    const j = (i + 1) % count, [a, b, c, d] = [made[row][i], made[row][j], made[row + 1][j], made[row + 1][i]], paint = () => rock(next() * (1 - row * 0.12));
    if (next() < 0.5) { shape.face(a, c, b, paint()); shape.face(a, d, c, paint()); } else { shape.face(a, d, b, paint()); shape.face(b, d, c, paint()); }
  }
  return shape.model();
}
/** The floor goes on in whole tiles behind the rock. Black over it, so that it ends where the rock does. */
export function dark() {
  const shape = new Shape(), count = WALL.length, rim = [-0.1, 14].map((out) => WALL.map(([x, y], i) => shape.point((x + AWAY[i][0] * out) * TILE, -4, (y + AWAY[i][1] * out) * TILE)));
  for (let i = 0; i < count; i++) { const j = (i + 1) % count; for (const corners of [[rim[0][i], rim[0][j], rim[1][j]], [rim[0][i], rim[1][j], rim[1][i]]]) shape.away(...corners, hsl(0, 0, 2), [0, 900, 0]); }
  return shape.model();
}
/** Ribs that lean in from the wall, with chains between some of them, and spikes of rock at their feet. */
export function ribs() {
  const next = random(303), shape = new Shape(), count = 11, tips = [];
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + ((i + 0.75) / (count + 0.5)) * FULL, r = round(angle) - 0.25, at = (out, up, side = 0) => [(Math.cos(angle) * out - Math.sin(angle) * side) * TILE, -up * TILE, (Math.sin(angle) * out + Math.cos(angle) * side) * TILE], tall = 4.1 + next() * 0.9, lean = (next() - 0.5) * 0.8;
    const line = [[0, 0, 0.36], [0.05, 0.28, 0.33], [-0.2, 0.55, 0.28], [-0.85, 0.8, 0.2], [-1.75, 0.96, 0.12], [-2.6, 1, 0.02]].map(([out, up, thick], k) => [at(r + out, up * tall, (lean * k) / 5), thick * TILE]), shade = 0.25 + next() * 0.2;
    tube(shape, line.map(([place]) => place), line.map(([, thick]) => thick), 7, () => bone(shade + next() * 0.16));
    tips.push(line[2][0]);
  }
  for (const i of [0, 3, 6, 8]) chain(shape, tips[i], tips[i + 1], next, { sag: 150, wide: 17 });
  for (let i = 0; i < 24; i++) {
    const angle = -Math.PI / 2 + ((i + 0.9) / 24.8) * FULL, r = round(angle) + 0.1, size = 0.5 + next() * 0.7;
    shape.lathe(Math.cos(angle) * r * TILE, Math.sin(angle) * r * TILE, [[-150 * size, 0], [-70 * size, 26 * size], [4, 52 * size]], 6, () => rock(next()), { turn: next(), wobble: () => 0.8 + next() * 0.4 });
  }
  return shape.model();
}
/** Old blood on the floor, and single bones. */
export function floor() {
  const next = random(305), shape = new Shape();
  for (const [x, y, r] of [[-6.5, -7, 1.5], [7.6, 4.8, 1.8], [-8.6, 6, 1.2], [2.8, 9.8, 1.4], [9.8, -5.4, 1], [-3.2, -10.6, 0.9], [-11.6, -1.4, 1]]) {
    puddle(shape, x * TILE, y * TILE, r * TILE, next);
    for (let i = 0; i < 3; i++) { const a = next() * FULL, d = r + 0.3 + next() * 0.7; puddle(shape, (x + Math.cos(a) * d) * TILE, (y + Math.sin(a) * d) * TILE, (0.12 + next() * 0.2) * TILE, next); }
  }
  for (let i = 0; i < 34; i++) { const a = next() * FULL, r = 6 + next() * 8; if (Math.abs(a - Math.PI * 1.5) > 0.2) shaft(shape, Math.cos(a) * r * TILE, Math.sin(a) * r * TILE, next() * FULL, 50 + next() * 50, 5 + next() * 3, next); }
  return shape.model();
}
/** A heap of bones with a skull or two on it. */
export function heap(seed) {
  const next = random(seed), shape = new Shape();
  for (let i = 0; i < 13; i++) { const a = next() * FULL, r = next() * 52; shaft(shape, Math.cos(a) * r, Math.sin(a) * r, next() * FULL, 70 + next() * 60, 7 + next() * 4, next, Math.max(0, 34 - r * 0.6)); }
  for (let i = 0; i < 3; i++) { const a = i * 2.2 + next(), r = i ? 40 : 6; skull(shape, Math.cos(a) * r, i ? -24 : -62, Math.sin(a) * r, 24 + next() * 7, (next() - 0.5) * 2, next); }
  return shape.model();
}
export function fire() { const shape = new Shape(); brazier(shape, 0, 0, random(307)); return shape.model(); }

/** A dark way through rock, with something red far behind it. `south`: on its south side, or else on its north. */
function arch(shape, z, wide, tall, south, next) {
  const s = south ? -1 : 1, line = (grow, back) => Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (i / 8); return [-Math.cos(a) * wide * grow, -Math.max(0, Math.sin(a) ** 0.7) * tall * grow, z + s * back]; });
  const fill = (points, colour, off) => { const middle = shape.point(0, -tall * 0.45, z + s * off); for (let i = 0; i + 1 < points.length; i++) shape.away(middle, shape.point(...points[i]), shape.point(...points[i + 1]), colour, [0, -tall / 2, z - s * 900]); };
  fill(line(1, 2), hsl(0, 1, 3), 2);
  fill(line(0.6, 4), hsl(0, 6, 9), 4);
  fill(line(0.32, 6), hsl(0, 7, 20), 6);
  // Stones around it.
  for (let i = 0; i <= 8; i++) { const a = Math.PI * (i / 8), x = -Math.cos(a) * wide * 1.12, y = -(Math.max(0, Math.sin(a)) ** 0.7) * tall * 1.1; shape.lathe(x, z + s * 6, [[y - 40, 0], [y - 30, 30], [y + 6, 38], [y + 34, 26], [y + 40, 0]], 6, () => rock(0.3 + next() * 0.6), { turn: next(), wobble: () => 0.8 + next() * 0.4 }); }
}
/** The way out, at the end of the tunnel. */
export function out() {
  const next = random(309), shape = new Shape();
  arch(shape, -1.35 * TILE, 1.25 * TILE, 2.5 * TILE, false, next);
  return shape.model();
}
/** The mouth in the Wilderness: a mound of black rock, open to the south, with two horns over it and a skull. */
export function mouth() {
  const next = random(311), shape = new Shape(), front = -1.02 * TILE;
  shape.lathe(0, 24, [[-3.1 * TILE, 0], [-2.95 * TILE, 0.55 * TILE], [-2.3 * TILE, 1.1 * TILE], [-1.2 * TILE, 1.42 * TILE], [6, 1.6 * TILE]], 11, () => rock(next() * 0.9), { wobble: (ring) => (ring ? 0.9 + next() * 0.18 : 1) });
  // Its front is flat, so that the way in shows.
  const wide = 1.02 * TILE, tall = 1.95 * TILE, line = Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (i / 10); return [-Math.cos(a) * wide * 1.35, -(Math.max(0, Math.sin(a)) ** 0.65) * tall * 1.22, front - 26]; });
  for (let i = 0; i + 1 < line.length; i++) shape.quad([line[i], line[i + 1], [line[i + 1][0], line[i + 1][1], 0], [line[i][0], line[i][1], 0]], rock(next()), [0, -tall / 2, 0]);
  const middle = shape.point(0, -tall * 0.5, front - 26); for (let i = 0; i + 1 < line.length; i++) shape.away(middle, shape.point(...line[i]), shape.point(...line[i + 1]), rock(0.2 + next() * 0.5), [0, -tall / 2, 900]);
  arch(shape, front - 30, wide, tall, true, next);
  for (const s of [-1, 1]) tube(shape, [[s * 0.78, 2.05, -0.95], [s * 1.35, 2.35, -1.25], [s * 1.62, 2.95, -1.5], [s * 1.36, 3.6, -1.62]].map(([x, up, z]) => [x * TILE, -up * TILE, z * TILE]), [34, 27, 17, 2], 7, () => bone(0.3 + next() * 0.25));
  skull(shape, 0, -2.42 * TILE, front - 42, 40, 0, next, HOT);
  for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (next() - 0.5) * 3, r = 1.25 + next() * 0.3; shaft(shape, Math.cos(a) * r * TILE, Math.sin(a) * r * TILE * 0.96, next() * FULL, 40 + next() * 34, 6, next); }
  puddle(shape, 0.3 * TILE, -1.32 * TILE, 26, next, 3);
  return shape.model();
}

export const denPieces = () => ({ walls: walls(), dark: dark(), ribs: ribs(), floor: floor(), fire: fire(), out: out(), mouth: mouth(), ...Object.fromEntries(HEAPS.map((_, i) => [`heap:${i}`, heap(321 + i)])) });
const USABLE = { out: [OUT, WIDE, "Way out", ["Leave"]], mouth: [MOUTH, WIDE, "Strange cave", ["Enter"]] };
const LIGHT = { walls: [36, 30, false], dark: [-64, 0, false], ribs: [26, 24, false], floor: [34, 20, false], fire: [64, 20], out: [34, 24, false], mouth: [18, 24], ...Object.fromEntries(HEAPS.map((_, i) => [`heap:${i}`, [24, 24]])) };

/** The same as on the Fallen throne (throne.mjs): what is as large as the whole cave stands beside the nine tiles of the stairs, and its shape is moved back. */
const BESIDE = { walls: 2, ribs: 3, floor: 4, dark: 5 };
const moved = (model, dx) => ({ ...model, points: model.points.map(({ at: [x, y, z], ...more }) => ({ ...more, at: [x + dx, y, z] })) });

/** `lid`: the number of what closes the staircase in the middle of it (crypt.mjs). */
export function makeDen(number, lid) {
  const tiles = Array.from({ length: 4 * 4096 }, () => ({})), at = (x, y) => tiles[x * 64 + y], [mx, my] = MIDDLE;
  for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) {
    const tile = at(x, y), inTunnel = Math.abs(x - mx) <= 2 && y < my && y >= my + END, hole = Math.max(Math.abs(x - mx), Math.abs(y - my)) <= 1;
    tile.height = GROUND;
    if ((far(x, y) < EDGE + 2.6 || inTunnel) && !hole) tile.ground = far(x, y) < 5.4 + Math.sin(Math.atan2(y - my, x - mx) * 5) * 0.8 ? "dusk" : "ash";
    if (!walkable(x, y)) tile.flags = 1;
  }
  smooth((x, y) => (x >= 0 && y >= 0 && x < 64 && y < 64 ? at(x, y) : undefined), 64);
  const places = [...Object.entries(BESIDE).map(([name, east]) => [name, mx + east, my]), ...FIRES.map(([x, y]) => ["fire", x, y]), ...HEAPS.map(([x, y], i) => [`heap:${i}`, x, y]), ["out", OUT_AT[0] - 1, OUT_AT[1] - 1]]
    .map(([name, x, y]) => [number(name), 0, x, y, 10, 0]).concat([[lid, 0, mx, my, 10, 0]]);
  return { tiles, places };
}
export function addDen(store, lid) {
  const numbers = addPieces(store, Object.fromEntries(Object.entries(denPieces()).map(([name, model]) => [name, BESIDE[name] ? moved(model, -BESIDE[name] * TILE) : model])), FIRST, USABLE, LIGHT);
  addMap(store, SQUARE, makeDen((name) => numbers.get(name), lid));
}
