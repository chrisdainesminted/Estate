/** What opens under Solgrim once he is beaten: the staircase in the floor of his island, and the sun vault below with his casket. */
import { createRequire } from "node:module";
import { readTodays, writeModel } from "../cache/model.mjs";
import { addMap, addPieces, veil } from "../completionist/cave.mjs";
import { smooth } from "../ground/smooth.mjs";
import { hsl, random, Shape, TILE } from "../home/shape.mjs";
import { column } from "./throne.mjs";

const Place = createRequire(import.meta.url)("./server/Place.WorldBoss.js");
const { VAULT, MIDDLE, ROOM, STAIRS_AT, TORCHES, THINGS, WIDE, LID, inVault, outward } = Place;
const { WINDOWS } = createRequire(import.meta.url)("./server/Casket.WorldBoss.js");
const MODELS = 7, FIRST = { model: 1_714_201, object: 133_100 }, GROUND = 100, FULL = Math.PI * 2;
const GOLD = (light) => hsl(7, 6, light), stone = (r, light = 16) => hsl(45, 1, light + r * 7), UP = [0, 900, 0];
/** Half of the hole in the floor. */
const HALF = (WIDE / 2) * TILE;

/** A sun of gold: rays of two lengths around a ring, `r` tiles to its ring. */
function sun(shape, y, r, long, short, count, next) {
  const at = (far, turn) => shape.point(Math.cos(turn * FULL) * far * TILE, y, Math.sin(turn * FULL) * far * TILE);
  for (let i = 0; i < count; i++) {
    const far = i % 2 ? short : long, tip = at(far, i / count), line = at(r, i / count), side = [-1, 1].map((s) => at(r, (i + s * 0.36) / count));
    // Each half of a ray has a light of its own, as if it were cut.
    side.forEach((edge, k) => shape.away(line, edge, tip, GOLD((k ? 40 : 58) + next() * 6), UP));
  }
}
function ring(shape, y, from, to, sides, colour) {
  const [a, b] = [from, to].map((r) => Array.from({ length: sides }, (_, i) => shape.point(Math.cos((i / sides) * FULL) * r * TILE, y, Math.sin((i / sides) * FULL) * r * TILE)));
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; shape.quad([a[i], a[j], b[j], b[i]], colour(i), UP); }
}
/** A flat frame of gold around the hole. */
function rim(shape, y, wide = 13) {
  for (const [x1, z1, x2, z2] of [[-1, -1, 1, -1], [-1, 1, 1, 1], [-1, -1, -1, 1], [1, -1, 1, 1]]) {
    const out = HALF + 4, low = (v, w) => (v === w ? v * out - (v < 0 ? 0 : wide) : Math.min(v, w) * out), high = (v, w) => (v === w ? v * out + (v < 0 ? wide : 0) : Math.max(v, w) * out);
    shape.box([low(x1, x2), y - 9, low(z1, z2)], [high(x1, x2), 2, high(z1, z2)], () => GOLD(34), GOLD(58));
  }
}
/** The stone that closes the hole while nobody has beaten him, with a sun in it. */
export function lid() {
  const next = random(201), shape = new Shape(), out = HALF + 3, parts = 4, size = (out * 2) / parts;
  for (let i = 0; i < parts; i++) for (let j = 0; j < parts; j++) {
    const [x, z] = [i, j].map((n) => n * size - out);
    shape.quad([[x, -3, z], [x + size, -3, z], [x + size, -3, z + size], [x, -3, z + size]], stone(next(), 17), UP);
  }
  rim(shape, -2);
  ring(shape, -6, 0.5, 0.62, 32, () => GOLD(60));
  sun(shape, -5, 0.6, 1.22, 0.92, 16, next);
  return shape.model();
}
/** The same hole, open: stairs go down into golden light. */
export function opening() {
  const next = random(203), shape = new Shape(), steps = 9, deep = 3.1 * TILE, run = (HALF * 2) / steps;
  rim(shape, -4, 16);
  const [low, high] = [-HALF, HALF], dark = (y) => (y > deep * 0.6 ? hsl(7, 4, 26 + next() * 6) : stone(next(), 9 + (y / deep) * 6));
  // Its sides look inward.
  for (let k = 0; k < 4; k++) {
    const [y1, y2] = [k, k + 1].map((n) => (n * deep) / 4);
    for (const side of [[[low, low], [low, high]], [[high, low], [high, high]], [[low, high], [high, high]], [[low, low], [high, low]]]) {
      const [[x1, z1], [x2, z2]] = side, mid = [(x1 + x2) * 1.5, (y1 + y2) / 2, (z1 + z2) * 1.5];
      shape.quad([[x1, y1, z1], [x2, y1, z2], [x2, y2, z2], [x1, y2, z1]], dark(y1), mid);
    }
  }
  for (let i = 0; i < steps; i++) {
    const y = ((i + 0.7) * deep) / steps, z = low + i * run, warm = i / steps;
    shape.box([low + 6, y, z], [high - 6, deep, z + run + 1], () => (warm > 0.5 ? hsl(7, 4, 18 + warm * 26) : stone(next(), 12)), warm > 0.45 ? hsl(7, 5, 14 + warm * 60) : stone(next(), 24));
    shape.box([low + 6, y - 4, z], [high - 6, y, z + 9], () => GOLD(38 + warm * 34));
  }
  return shape.model({});
}

/** Its eight corners, going round: the walls are flat to the north, east, south and west. */
const CORNERS = Array.from({ length: 8 }, (_, i) => { const turn = ((i + 0.5) / 8) * FULL, far = ROOM / Math.cos(Math.PI / 8); return [Math.cos(turn) * far, Math.sin(turn) * far]; });
/** The walls, which only show from inside, with gold along them and a dark way out over the stairs. */
export function walls() {
  const next = random(205), shape = new Shape(), rows = [[0, 0.5, () => stone(next(), 8)], [0.5, 0.68, () => GOLD(44 + next() * 8)], [0.68, 2.1, () => stone(next(), 17)], [2.1, 3.5, () => stone(next(), 14)], [3.5, 4.7, () => stone(next(), 11)], [4.7, 4.9, () => GOLD(40 + next() * 8)], [4.9, 6, () => stone(next(), 5)]];
  CORNERS.forEach(([ax, az], i) => {
    const [bx, bz] = CORNERS[(i + 1) % 8], parts = 4, on = (t) => [(ax + (bx - ax) * t) * TILE, (az + (bz - az) * t) * TILE];
    for (const [low, high, colour] of rows) for (let k = 0; k < parts; k++) {
      const [[x1, z1], [x2, z2]] = [on(k / parts), on((k + 1) / parts)];
      shape.quad([[x1, -low * TILE, z1], [x2, -low * TILE, z2], [x2, -high * TILE, z2], [x1, -high * TILE, z1]], colour(), [x1 * 3, -((low + high) / 2) * TILE, z1 * 3]);
    }
  });
  // The way out: a dark arch in the east wall, in a gold frame.
  const x = ROOM * TILE - 6, wide = 1.42 * TILE, from = -2.9 * TILE, top = -5 * TILE, flat = (a, b, near, colour) => shape.quad([[near, a[0], a[1]], [near, a[0], b[1]], [near, b[0], b[1]], [near, b[0], a[1]]], colour, [near + 900, 0, 0]);
  flat([from + 90, -wide], [top, wide], x, hsl(45, 1, 2));
  for (const side of [-1, 1]) flat([from + 90, side * wide - 12], [top, side * wide + 12], x - 5, GOLD(54));
  flat([top - 14, -wide - 12], [top + 10, wide + 12], x - 5, GOLD(60));
  return shape.model();
}
/** The sun in the floor, with a ring around it. */
export function floorSun() {
  const next = random(207), shape = new Shape();
  ring(shape, -5, 1.95, 2.2, 64, (i) => GOLD((i % 8 < 4 ? 50 : 42) + next() * 5));
  sun(shape, -4, 2.2, 5, 3.7, 24, next);
  ring(shape, -4, 6.7, 6.95, 96, (i) => GOLD((i % 8 < 4 ? 46 : 40) + next() * 5));
  return shape.model();
}
/** Two low steps under the casket. */
export function dais() {
  const next = random(209), shape = new Shape();
  shape.lathe(0, 0, [[-16, 0], [-16, 206], [-12, 212], [0, 212]], 8, (r) => (r === 1 ? GOLD(56) : stone(next(), r ? 13 : 24)), { turn: 0.5 });
  shape.lathe(0, 0, [[-34, 0], [-34, 172], [-29, 178], [-15, 178]], 8, (r) => (r === 1 ? GOLD(62) : stone(next(), r ? 15 : 28)), { turn: 0.5 });
  return shape.model();
}
/** A bowl of fire on a black foot. */
export function torch() {
  const next = random(211), shape = new Shape();
  shape.lathe(0, 0, [[-26, 26], [-18, 40], [0, 44]], 8, (r) => (r ? GOLD(40 + next() * 8) : stone(next(), 14)));
  shape.lathe(0, 0, [[-150, 17], [-24, 22]], 8, () => stone(next(), 15));
  shape.lathe(0, 0, [[-196, 40], [-196, 54], [-184, 56], [-146, 18]], 8, (r) => (r === 0 ? hsl(6, 7, 60) : GOLD(48 + next() * 12)));
  for (let i = 0; i < 6; i++) {
    const turn = (i / 5) * FULL, off = i < 5 ? 22 : 0, x = Math.cos(turn) * off, z = Math.sin(turn) * off, tall = i < 5 ? 80 + next() * 50 : 190;
    shape.lathe(x, z, [[-192 - tall, 0], [-192 - tall * 0.5, 15], [-188, i < 5 ? 17 : 26]], 5, (r) => (i < 5 ? hsl(6, 7, 62 + r * 12 + next() * 8) : hsl(8, 7, 88 + r * 10)), { turn: next() });
  }
  return shape.model();
}
/** The way back up, to the east. */
export function stairs() {
  const next = random(213), shape = new Shape(), count = 9, wide = 1.3 * TILE, run = (WIDE * TILE - 8) / count, high = 42;
  for (let i = 0; i < count; i++) {
    const x = -HALF + i * run;
    shape.box([x, -(i + 1) * high, -wide], [HALF, -i * high + 1, wide], () => stone(next(), 14), stone(next(), 26 + i));
    shape.box([x - 1, -(i + 1) * high - 2, -wide], [x + 8, -(i + 1) * high + 5, wide], () => GOLD(48));
  }
  for (const side of [-1, 1]) for (let i = 0; i < count; i++) shape.box([-HALF + i * run, -(i + 1) * high - 34, side * wide - 14], [-HALF + (i + 1) * run, 0, side * wide + 14], () => stone(next(), 11), GOLD(44 + (i % 2) * 6));
  return shape.model();
}

/** The game's own dragon's head, shut and with its jaws open, by the numbers of their models. */
export const HEAD = { shut: 54_844, open: 54_845 };
/** Its grey stone black, what stands out of it gold, and light in its throat. */
export function gilded(colour) {
  const hue = colour >> 10, light = colour & 127, part = (value) => Math.max(0, Math.min(1.05, value));
  if (hue === 40) return hsl(8, 7, 56 + part(0.25 + light / 120) * 46);
  if (light >= 68) return hsl(8, 6, 20 + part((light - 50) / 28) * 46);
  return hsl(45, 1, 6 + part(light / 62) * 22);
}
export const painted = (model, size = 1, up = 0, turn = 0, paint = gilded) => ({
  ...model, faces: model.faces.map((face) => ({ ...face, colour: paint(face.colour) })),
  points: model.points.map(({ at: [x, y, z] }) => ({ group: 0, at: [Math.cos(turn) * x + Math.sin(turn) * z, y, Math.cos(turn) * z - Math.sin(turn) * x].map((n, i) => Math.round(n * size) - (i === 1 ? up : 0)) })),
});
/** The casket players keep: the game's own monumental chest, black with gold. `shut` still has its first owner's sign on the front. */
export const CHEST = { shut: 35_425, open: 42_281 };
const SIGN = 55_219, SIGN_HALF = 0.3;
/** Which part of it a colour is: its metal, the wood or its foot, and how bright from 0 to 1. */
export function partOf(colour) {
  const hue = colour >> 10, rich = (colour >> 7) & 7, light = colour & 127;
  if (colour === SIGN) return ["metal", 0.62];
  if (colour === 7_260) return ["metal", 1];
  if ([6, 7, 10].includes(hue) && (rich >= 5 || colour === 10_270 || colour === 10_283)) return ["metal", light / 78];
  return hue === 5 ? ["foot", light / 80] : ["wood", light / 40];
}
export function chested(colour) {
  const [part, value] = partOf(colour), bright = Math.min(1.05, value);
  return part === "metal" ? hsl(8, 6, 20 + bright * 46) : part === "foot" ? hsl(45, 1, 11 + bright * 25) : hsl(45, 1, 6 + bright * 22);
}
/** Without that sign, and without what is all but clear. */
export function plain(model) {
  const across = model.points.map(({ at: [x] }) => x), low = Math.min(...across), high = Math.max(...across), near = (n) => Math.abs(across[n] - (low + high) / 2) < (high - low) * SIGN_HALF;
  return { ...model, faces: model.faces.filter(({ colour, corners, clear }) => !(clear >= 200) && !(colour === SIGN && corners.every(near))) };
}
/** Light out of its throat. */
export function beams(from, to, colour = hsl(8, 7, 96)) {
  const shape = new Shape(), next = random(215), all = 9;
  for (let i = 0; i < all; i++) {
    const t = i / (all - 1) - 0.5, wide = 0.075, end = (turn) => [to[0] + Math.sin(turn * 2.6) * 330, to[1] - Math.cos(turn * 2.6) * 210, to[2] - 60 * next()];
    shape.both(shape.point(from[0] + t * 60, from[1], from[2]), shape.point(...end(t - wide / 2)), shape.point(...end(t + wide / 2)), colour, { clear: 165 + (i % 2) * 34 });
  }
  veil(shape, [[26, -10], [74, -110], [120, -240]].map(([r, y]) => Array.from({ length: 10 }, (_, i) => shape.point(from[0] + Math.cos((i / 10) * FULL) * r, from[1] + y, from[2] + Math.sin((i / 10) * FULL) * r))), colour, (k) => [188, 224][k]);
  return shape.model();
}
export const together = (a, b) => ({ ...a, points: [...a.points, ...b.points], faces: [...a.faces, ...b.faces.map((face) => ({ ...face, corners: face.corners.map((n) => n + a.points.length) }))] });

/** How large the casket stands in the vault, on the two steps, and which way it looks. */
const STANDS = { size: 1.3, up: 34, turn: 0 };
/** `shut` and `open`: the game's own two models. */
export const vaultPieces = ({ shut, open }) => ({
  lid: lid(), opening: opening(), walls: walls(), sun: floorSun(), dais: dais(), torch: torch(), stairs: stairs(),
  ...Object.fromEntries(CORNERS.map((_, i) => [`column:${i}`, column({ tall: 4.8, gold: true }, 221 + i)])),
  casket: painted(shut, STANDS.size, STANDS.up, STANDS.turn), opened: together(painted(open, STANDS.size, STANDS.up, STANDS.turn), beams([0, -190, -70], [0, -330, -170])),
});
const USABLE = { lid: [LID], opening: [THINGS.opening, WIDE, "Staircase", ["Climb-down"]], stairs: [THINGS.stairs, WIDE, "Stairs", ["Climb-up"]], casket: [THINGS.casket, WIDE, "Solgrim's casket", ["Open"]], opened: [THINGS.opened, WIDE, "Solgrim's casket", []] };
const LIGHT = { walls: [34, 30, false], torch: [70, 20], casket: [34, 24], opened: [44, 24], stairs: [30, 24], opening: [40, 30], sun: [30, 30, false], lid: [20, 30, false], dais: [30, 24] };

/** How far the chest is turned from the way the jaws look. */
const CHEST_TURN = 0;

/** The room itself. */
export function makeVault(number) {
  const tiles = Array.from({ length: 4 * 4096 }, () => ({})), at = (x, y) => tiles[x * 64 + y], [mx, my] = MIDDLE;
  for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) {
    const tile = at(x, y);
    tile.height = GROUND;
    if (outward(x, y) < ROOM + 0.8) tile.ground = "dusk";
    if (!inVault(x, y)) tile.flags = 1;
  }
  smooth((x, y) => (x >= 0 && y >= 0 && x < 64 && y < 64 ? at(x, y) : undefined), 64);
  const corner = ([x, y]) => [x - 1, y - 1];
  const places = [["walls", mx, my], ["sun", mx, my], ["dais", mx, my], ...CORNERS.map(([x, y], i) => [`column:${i}`, mx + Math.round(x * 0.96), my + Math.round(y * 0.96)]), ...TORCHES.map(([x, y]) => ["torch", x, y]),
    ["stairs", ...corner(STAIRS_AT)], ["casket", ...corner(MIDDLE)]].map(([name, x, y]) => [number(name), 0, x, y, 10, 0]);
  return { tiles, places };
}

/** Puts the vault in the game's files. Answers the number of the lid, which lies on the island. */
export function addVault(store) {
  const read = (id) => readTodays([...store.files(MODELS, id).values()][0]), head = { shut: read(HEAD.shut), open: read(HEAD.open) };
  const numbers = addPieces(store, vaultPieces(head), FIRST, USABLE, LIGHT);
  // By themselves, for the pack and their window.
  const keep = (id, model) => store.put(MODELS, id, new Map([[0, writeModel(model)]])), { vault, chest } = WINDOWS.solgrim.models;
  for (const [which, id] of Object.entries(vault)) keep(id, painted(head[which]));
  // In the same window the chest looks a little to the left.
  for (const [which, id] of Object.entries(chest)) keep(id, painted(plain(read(CHEST[which])), 1, 0, CHEST_TURN, chested));
  addMap(store, VAULT, makeVault((name) => numbers.get(name)));
  return numbers.get("lid");
}
