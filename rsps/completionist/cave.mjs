/** The hidden cave under the temple, with the Golden spring asleep and awake. All of it is made here. */
import { createRequire } from "node:module";
import { writeGround, writeMonster, writePlacements } from "../cache/convert.mjs";
import { writeModel } from "../cache/model.mjs";
import { Writer } from "../cache/store.mjs";
import { FLOORS } from "../home/land.mjs";
import { BRIGHT, GOLD, pillar, rubble, stone } from "../home/pieces.mjs";
import { hsl, random, Shape, TILE } from "../home/shape.mjs";
import { crystal, move, spin, step } from "../home/stations.mjs";
import { CAPE_MODELS } from "./cape.mjs";

const require = createRequire(import.meta.url), Place = require("./server/Place.Completionist.js"), { RUNES } = require("./server/Rules.Completionist.js");
const { SQUARE, MIDDLE, SPRING_SIZE, STEPS_SIZE, STEPS_AT, HOLDERS } = Place;
const SETTINGS = 2, MAPS = 5, MODELS = 7, UNDERLAY = 1, OBJECT = 6, MONSTER = 9;
const FIRST = { model: 1_712_001, object: 132_000 }, GROUND = 100;
/** The cave's own floors: dark rock in two shades. */
const ROCK = [[902, 0x3a332b], [903, 0x463d31]];
const FULL = Math.PI * 2;

/** The cave's edge as places in tiles from its middle, around from one side of the way in to the other and along it. */
const TUNNEL = 3.1, END = STEPS_AT[1] - MIDDLE[1] - 1.7;
const round = (angle) => 13 + 1.1 * Math.sin(angle * 3 + 1) + 0.7 * Math.sin(angle * 5 + 2) + 0.3 * Math.sin(angle * 11);
export const EDGE = (() => {
  const gap = 0.26, out = [], parts = 62;
  for (let i = 0; i <= parts; i++) { const angle = -Math.PI / 2 + gap + ((FULL - 2 * gap) * i) / parts, r = round(angle); out.push([Math.cos(angle) * r, Math.sin(angle) * r]); }
  const [, from] = out.at(-1), deep = 6;
  for (let i = 1; i <= deep; i++) out.push([-TUNNEL - 0.25 * Math.sin(i * 2.1), from + ((END - from) * i) / deep]);
  for (let i = 1; i < 4; i++) out.push([-TUNNEL + (TUNNEL * 2 * i) / 4, END - 0.15]);
  for (let i = deep; i >= 1; i--) out.push([TUNNEL + 0.25 * Math.sin(i * 1.7), out[0][1] + ((END - out[0][1]) * i) / deep]);
  return out;
})();
/** How far inside the cave's edge a place is; below 0 it is in the rock. */
export function depth(x, y) {
  let inside = false, near = Infinity;
  EDGE.forEach(([ax, ay], i) => {
    const [bx, by] = EDGE[(i + 1) % EDGE.length];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const long = (bx - ax) ** 2 + (by - ay) ** 2, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long));
    near = Math.min(near, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
  });
  return inside ? near : -near;
}

/** Stone spikes from the floor, crystals of gold and what is left of the temple's own hall: [what, x, y, size]. */
const SPIKES = [[-10, 5, 1], [-9.2, 6.6, 0.6], [10.4, 3.4, 1], [9.5, 5, 0.55], [-10.8, -4, 0.8], [8.8, -7.4, 0.9], [-7.2, -9, 0.7], [4.8, 11, 0.8], [-5.4, 10.6, 1]];
const CRYSTALS = [[-11.3, 1, 1], [11.6, -2, 1.15], [8, 9, 0.9], [-8.4, 8.6, 1.1], [-9.6, -7.2, 0.8], [6.6, -9.6, 1]];
const COLUMNS = [[-7, 5, false], [7, 5, true], [-7, -5, true], [7, -5, false]], STONES = [[-6, -8, 0], [8, 1, 1], [-3, 9, 2]];

/** Something round that follows a line of places [x, y, z, how thick]. */
function tube(shape, line, sides, colour) {
  const rings = line.map(([x, y, z, r]) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * FULL; return shape.point(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55, z + Math.sin(a) * r * 0.85); }));
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides, middle = [0, 1, 2].map((n) => (line[k][n] + line[k + 1][n]) / 2);
    shape.quad([rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]], colour(), middle);
  }
}

/** The rock all around. Its faces only look inward, so from outside one sees through it into the cave. */
function walls() {
  const next = random(91), shape = new Shape(), rows = [[0, -0.55], [0.7, 0.05], [1.6, 0.35], [2.5, 0.15], [3.3, 0.8], [3.9, 1.7]];
  const count = EDGE.length, away = EDGE.map(([x, y], i) => {
    const [ax, ay] = EDGE[(i + count - 1) % count], [bx, by] = EDGE[(i + 1) % count], long = Math.hypot(bx - ax, by - ay);
    return [(by - ay) / long, -(bx - ax) / long];
  });
  const made = rows.map(([up, out], row) => EDGE.map(([x, y], i) => {
    const far = out + (next() - 0.5) * (row ? 0.75 : 0.35), [ox, oy] = away[i];
    return shape.point((x + ox * far) * TILE, -(up + (row ? (next() - 0.5) * 0.45 : 0)) * TILE, (y + oy * far) * TILE);
  }));
  const paint = (row) => { const r = next(); return r > 0.975 ? hsl(7, 3, 50) : hsl(r > 0.6 ? 6 : 7, 1 + (r > 0.72), 30 + row * 1.5 + next() * 15); };
  for (let row = 0; row + 1 < rows.length; row++) for (let i = 0; i < count; i++) {
    const j = (i + 1) % count, [a, b, c, d] = [made[row][i], made[row][j], made[row + 1][j], made[row + 1][i]];
    // The edge goes round against the clock as seen from above, which settles which way in is.
    if (next() < 0.5) { shape.face(a, c, b, paint(row)); shape.face(a, d, c, paint(row)); } else { shape.face(a, d, b, paint(row)); shape.face(b, d, c, paint(row)); }
  }
  return shape.model();
}
/** What stands about in it, and the roots of the great tree above, which came through the north side. */
function growths() {
  const next = random(93), shape = new Shape(), dark = () => hsl(6, 1, 32 + next() * 16), bark = () => hsl(5, 3, 30 + next() * 12);
  for (const [x, y, size] of SPIKES) shape.lathe(x * TILE, y * TILE, [[-250 * size, 0], [-150 * size, 20 * size], [-50 * size, 44 * size], [0, 66 * size]], 7, dark, { turn: next(), wobble: () => 0.85 + next() * 0.3 });
  for (const [x, y, size] of CRYSTALS) for (let i = 0; i < 5; i++) {
    const angle = i * 1.35 + next(), far = i ? 34 * size : 0;
    crystal(shape, x * TILE + Math.cos(angle) * far, 0, y * TILE + Math.sin(angle) * far, (i ? 13 : 21) * size, (i ? 74 + next() * 40 : 158) * size, 8, next);
  }
  for (const [from, to, thick] of [[2.05, 1.75, 34], [1.72, 1.4, 44], [1.45, 1.62, 26], [1.15, 1.0, 36], [2.3, 2.4, 24], [0.75, 0.62, 24]]) {
    const line = Array.from({ length: 8 }, (_, i) => {
      const t = i / 7, angle = from + (to - from) * t + Math.sin(i * 1.9 + thick) * 0.03, down = Math.min(1, t * 1.5), r = round(angle) + 1.1 - down * 0.95 - Math.max(0, t - 0.66) * 7;
      return [Math.cos(angle) * r * TILE, -(1 - down) * 4.1 * TILE - thick * 0.4, Math.sin(angle) * r * TILE, Math.max(3, thick * (1 - t * 0.85))];
    });
    tube(shape, line, 6, bark);
  }
  return shape.model();
}

/** Something wet with arms of light that wind outward, `wide` from its middle. */
function pool(shape, y, wide, light, heart, arms = 3, sides = 36, rings = 9) {
  const made = Array.from({ length: rings + 1 }, (_, ring) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * FULL, r = (wide * ring) / rings; return shape.point(Math.cos(a) * r, y + 6 * (1 - ring / rings), Math.sin(a) * r); }));
  for (let ring = 0; ring < rings; ring++) for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides, colour = ring ? light[Math.floor((((i / sides) * arms + (ring / rings) * 1.6) % 1) * light.length)] : heart;
    if (ring) shape.both(made[ring][i], made[ring][j], made[ring + 1][j], colour);
    shape.both(made[ring][i], made[ring + 1][j], made[ring + 1][i], colour);
  }
}
/** Rings joined with see-through sides that show from both. */
export function veil(shape, rings, colour, clear) {
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < rings[k].length; i++) {
    const j = (i + 1) % rings[k].length, more = { clear: clear(k) };
    shape.both(rings[k][i], rings[k][j], rings[k + 1][j], colour, more);
    shape.both(rings[k][i], rings[k + 1][j], rings[k + 1][i], colour, more);
  }
}
/** A soul on its way up: a small head with a tail that sways below it. */
export function soul(shape, x, y, z, size, colour, next) {
  const from = shape.points.length, turn = next() * FULL, rows = [[-1.5, 0], [-1.2, 0.55], [-0.5, 0.8], [0.2, 0.55], [1.2, 0.35], [2.4, 0.18], [3.8, 0]];
  veil(shape, rows.map(([h, r], k) => Array.from({ length: 6 }, (_, i) => shape.point(Math.cos((i / 6) * FULL) * r * size + Math.sin(k * 1.1) * k * size * 0.16, h * size, Math.sin((i / 6) * FULL) * r * size))), colour, (k) => 40 + k * 24);
  spin(shape, from, turn);
  move(shape, from, ([a, b, c]) => [a + x, b + y, c + z]);
}
/** The spring: white marble in tiers. Awake it is full of gold and light; asleep there is still, dark water in it. */
export function spring(awake) {
  const next = random(75), shape = new Shape(), dim = awake ? 0 : 14, marble = () => hsl(8, 1, 96 - dim + next() * 12), lid = (light) => () => hsl(8, 1, light - dim + next() * 8), gold = awake ? GOLD : hsl(8, 2, 44);
  step(shape, 0, 380, 18, 8, lid(84), marble);
  step(shape, -18, 330, 18, 8, lid(92), () => gold);
  step(shape, -36, 285, 18, 8, lid(100), marble);
  shape.lathe(0, 0, [[-104, 206], [-104, 240], [-90, 252], [-54, 236]], 24, (ring) => (ring === 1 ? gold : marble()));
  if (awake) pool(shape, -92, 206, [hsl(9, 6, 108), hsl(7, 7, 84), hsl(5, 7, 60), hsl(6, 7, 72)], hsl(9, 2, 126));
  else pool(shape, -78, 206, [hsl(38, 1, 26), hsl(38, 1, 22), hsl(38, 2, 18), hsl(38, 1, 20)], hsl(38, 1, 30));
  for (let i = 0; i < 4; i++) {
    const from = shape.points.length;
    shape.box([292, -62, -32], [356, -18, 32], marble, gold);
    shape.lathe(324, 0, [[-300, 10], [-62, 26]], 4, marble, { turn: 0.5 });
    shape.lathe(324, 0, [[-306, 26], [-296, 26]], 6, gold);
    if (awake) crystal(shape, 324, -312, 0, 24, 90, 8, next); else shape.lathe(324, 0, [[-402, 0], [-373, 24], [-339, 22], [-312, 0]], 5, () => hsl(40, 1, 36 + next() * 14));
    spin(shape, from, Math.PI / 4 + (i * Math.PI) / 2);
  }
  if (!awake) return shape.model();
  const beam = [[150, 0], [129, 0.35], [114, 0.7], [105, 1]];
  veil(shape, beam.map(([r, up]) => Array.from({ length: 16 }, (_, i) => shape.point(Math.cos((i / 16) * FULL) * r, -92 - up * 560, Math.sin((i / 16) * FULL) * r))), hsl(8, 7, 100), (k) => [190, 212, 232][k]);
  for (let i = 0; i < 10; i++) { const a = i * 2.2, r = 40 + ((i * 41) % 130); soul(shape, Math.cos(a) * r, -150 - i * 36, Math.sin(a) * r, 19 - i * 0.8, hsl(9, 4, 118), next); }
  return shape.model();
}

/** Each rune's light: life, blood and light. */
const LIGHTS = [[20, 7, 70], [0, 7, 54], [7, 7, 74]];
/** The sign on each rune, as on the one in the pack: flat pieces, each a brightness and its corners (aside, up). */
const SIGNS = [
  [[12, [[0, 34], [13, 20], [17, 4], [9, -12], [0, -18], [-9, -12], [-17, 4], [-13, 20]]], [12, [[-3, -14], [3, -14], [3, -34], [-3, -34]]], [36, [[-2, 28], [2, 28], [2, -20], [-2, -20]]]],
  [[12, [[0, 32], [15, 0], [15, -12], [8, -23], [-8, -23], [-15, -12], [-15, 0]]], [36, [[0, 10], [6, -4], [0, -15], [-6, -4]]]],
  [[12, Array.from({ length: 8 }, (_, i) => [Math.sin((i / 8) * FULL) * 13, Math.cos((i / 8) * FULL) * 13])], ...Array.from({ length: 8 }, (_, i) => {
    const at = (turn, far) => [Math.sin((i / 8) * FULL + turn) * far, Math.cos((i / 8) * FULL + turn) * far];
    return [32, [at(-0.2, 17), at(0, 27), at(0.2, 17)]];
  })],
];
/** A low column for a rune, empty or with the rune floating over it. */
export function holder(which, lit) {
  const next = random(95), shape = new Shape(), marble = () => hsl(8, 1, 80 + next() * 14);
  shape.box([-46, -16, -46], [46, 0, 46], marble, BRIGHT);
  shape.lathe(0, 0, [[-104, 24], [-16, 34]], 8, marble);
  shape.lathe(0, 0, [[-124, 30], [-124, 46], [-114, 50], [-102, 30]], 8, (ring) => (ring === 1 ? (lit ? GOLD : hsl(8, 2, 44)) : marble()));
  shape.lathe(0, 0, [[-121, 0], [-121, 31]], 8, hsl(LIGHTS[which][0], LIGHTS[which][1] - (lit ? 0 : 3), LIGHTS[which][2] - (lit ? 0 : 38)));
  if (!lit) return shape.model();
  const [hue, strong, light] = LIGHTS[which], from = shape.points.length;
  shape.box([-30, -218, -8], [30, -140, 8], () => hsl(hue, 1, 30 + next() * 10));
  for (const front of [-1, 1]) SIGNS[which].forEach(([bright, corners]) => {
    const at = corners.map(([x, y]) => shape.point(x * front, -178 - y, front * (9 + bright / 4)));
    for (let i = 1; i + 1 < at.length; i++) shape.both(at[0], at[i], at[i + 1], hsl(hue, strong, Math.min(120, light + bright)));
  });
  spin(shape, from, which * 0.5 - 0.5);
  veil(shape, [[34, -122], [44, -200], [50, -290]].map(([r, y]) => Array.from({ length: 8 }, (_, i) => shape.point(Math.cos((i / 8) * FULL) * r, y, Math.sin((i / 8) * FULL) * r))), hsl(hue, strong, light + 20), (k) => [186, 224][k]);
  return shape.model();
}

/** The way back up, to the south. */
export function stair() {
  const next = random(97), shape = new Shape(), count = 9, wide = 1.45 * TILE;
  for (let i = 0; i < count; i++) shape.box([-wide, -(i + 1) * 42, (1.4 - (i + 1) * 0.32) * TILE], [wide, -i * 42 + 1, (1.4 - i * 0.32) * TILE + 6], () => stone(next() * 0.7), hsl(8, 1, 74 + i * 4));
  for (const side of [-1, 1]) for (let i = 0; i < count; i += 2) shape.box([side * wide - 18, -(i + 2) * 42 - 14, (1.4 - (i + 2) * 0.32) * TILE], [side * wide + 18, 0, (1.4 - i * 0.32) * TILE], () => hsl(8, 1, 78 + next() * 10), i === 0 ? GOLD : BRIGHT);
  return shape.model();
}

/** Every piece by name. */
export const cavePieces = () => ({
  walls: walls(), growths: growths(), ...Object.fromEntries(COLUMNS.map(([, , broken], i) => [`column:${i}`, pillar(broken, i + 61)])), ...Object.fromEntries(STONES.map(([, , i]) => [`stones:${i}`, rubble(i + 71)])),
  stair: stair(), sleeping: spring(false), spring: spring(true), ...Object.fromEntries(HOLDERS.flatMap((_, i) => [[`holder:${i}`, holder(i, false)], [`lit:${i}`, holder(i, true)]])),
});
/** What a player can use, and what the server puts down itself: [number, how wide, name, options]. */
const USABLE = {
  stair: [Place.STEPS, STEPS_SIZE, "Steps", ["Climb-up"]], sleeping: [Place.SLEEPING, SPRING_SIZE, "Golden spring", ["Touch"]], spring: [Place.SPRING, SPRING_SIZE, "Golden spring", ["Touch"]],
  ...Object.fromEntries(RUNES.flatMap(({ pedestal }, i) => [[`holder:${i}`, [Place.holder(i), 1, pedestal, ["Cast"]]], [`lit:${i}`, [Place.lit(i), 1, pedestal, []]]])),
};
/** More light, and less between sun and shade, as the sun doesn't get here: [light, contrast]. */
const LIGHT = { walls: [26, 30], growths: [22, 20], stair: [30, 20] };

/** The cave's floor and what the map itself has in it. `number` gives a piece's own. */
export function makeCave(number) {
  const next = random(99), tiles = Array.from({ length: 4 * 4096 }, () => ({})), at = (x, y) => tiles[x * 64 + y], [mx, my] = MIDDLE;
  const blocked = [...SPIKES, ...CRYSTALS].map(([x, y]) => [Math.round(mx + x), Math.round(my + y)]).concat([...COLUMNS, ...STONES].map(([x, y]) => [mx + x, my + y]));
  const walkable = (x, y) => depth(x - mx, y - my) > 0.75 && !blocked.some(([a, b]) => a === x && b === y);
  for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) {
    const tile = at(x, y), far = Math.hypot(x - mx, y - my);
    tile.height = GROUND;
    if (depth(x - mx, y - my) > -0.5) tile.underlay = ROCK[next() < 0.4 ? 1 : 0][0] + 1;
    const path = Math.abs(x - mx) <= 2 && y < my && y > STEPS_AT[1], edge = far > 6.2 || (path && Math.abs(x - mx) === 2);
    if (tile.underlay && (far < 7.6 || path) && !(edge && next() < 0.13)) Object.assign(tile, { overlay: FLOORS.slabs[(x & 1) + 2 * (1 - (y & 1))] + 1, shape: 0, underlay: undefined });
    if (!walkable(x, y)) tile.flags = 1;
  }
  const places = [["walls", mx, my], ["growths", mx, my], ...COLUMNS.map(([x, y], i) => [`column:${i}`, mx + x, my + y]), ...STONES.map(([x, y, i]) => [`stones:${i}`, mx + x, my + y]), ["stair", STEPS_AT[0] - 1, STEPS_AT[1] - 1]]
    .map(([name, x, y]) => [number(name), 0, x, y, 10, 0]);
  return { tiles, places, walkable };
}

const same = (id) => id;
/** Puts pieces in the game's files as things of a map. Answers each one's number. `first`: the numbers to go on from; `usable` as USABLE above, `lights` as LIGHT. */
export function addPieces(store, pieces, first, usable, lights) {
  const objects = store.files(SETTINGS, OBJECT), numbers = new Map();
  let { model, object } = first;
  for (const [name, piece] of Object.entries(pieces)) {
    store.put(MODELS, model, new Map([[0, writeModel(piece)]]));
    const [id, size, words, options] = usable[name] ?? [object++], w = new Writer().u8(7, 1).s32(model++), light = lights[name];
    if (words) { w.u8(2).text(words).u8(14, size, 15, size); options.forEach((option, i) => w.u8(30 + i).text(option)); } else w.u8(17);
    if (light) w.u8(29, light[0], 39, light[1]);
    objects.set(id, w.u8(0).done());
    numbers.set(name, id);
  }
  store.put(SETTINGS, OBJECT, objects);
  return numbers;
}
/** Floors of one colour each: [number, colour]. */
export function addFloors(store, floors) {
  const under = store.files(SETTINGS, UNDERLAY);
  for (const [id, colour] of floors) under.set(id, new Writer().u8(1).u24(colour).u8(0).done());
  store.put(SETTINGS, UNDERLAY, under);
}
export const addMap = (store, { x, y }, { tiles, places }) => store.put(MAPS, (x << 8) | y, new Map([[0, writeGround(tiles, { underlay: same, overlay: same })], [1, writePlacements(places)]]));

/** Puts the cave, everything for it and the shadow in the game's files. */
export function addCave(store) {
  addFloors(store, ROCK);
  const numbers = addPieces(store, cavePieces(), FIRST, USABLE, LIGHT), monsters = store.files(SETTINGS, MONSTER);
  const shadow = (name, options, level) => writeMonster({ models: [CAPE_MODELS[1].id], name, size: 1, options, level, drawnFirst: true }, { stand: 808, walk: 819 }, { model: same, animation: same });
  monsters.set(Place.SHADOW, shadow("Shadow", [null, "Attack"], 126));
  monsters.set(Place.FIGURE, shadow("Dark figure", [], 0));
  store.put(SETTINGS, MONSTER, monsters);
  addMap(store, SQUARE, makeCave((name) => numbers.get(name)));
}
