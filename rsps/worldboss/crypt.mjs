/** What opens under Skarn once he is beaten: the staircase in the floor of his cave, and the chained crypt below with his skull casket. */
import { createRequire } from "node:module";
import { readTodays, writeModel } from "../cache/model.mjs";
import { addMap, addPieces } from "../completionist/cave.mjs";
import { smooth } from "../ground/smooth.mjs";
import { hsl, random, Shape, TILE } from "../home/shape.mjs";
import { blood, bone, brazier, chain, HOT, iron, puddle, skull, stone } from "./bones.mjs";
import { beams, CHEST, painted, partOf, plain, together } from "./vault.mjs";

const Den = createRequire(import.meta.url)("./server/Den.WorldBoss.js"), { SKARN: { casket: { name: CASKET } } } = createRequire(import.meta.url)("./server/Rules.WorldBoss.js"), { WINDOWS } = createRequire(import.meta.url)("./server/Casket.WorldBoss.js");
const { VAULT, MIDDLE, ROOM, STAIRS_AT, PILLARS, TORCHES, THINGS, LID, inVault } = Den;
const MODELS = 7, FIRST = { model: 1_714_501, object: 133_300 }, GROUND = 100, WIDE = 3, HALF = 1.5 * TILE, UP = [0, 900, 0];
/** How far the middle of a pillar is from the middle of the room. */
const FEET = PILLARS.map(([x, y]) => [(x - MIDDLE[0]) * TILE, (y - MIDDLE[1]) * TILE]);

/** A frame around the hole in the floor: bone, with a skull in each corner. */
function rim(shape, next) {
  for (const [x1, z1, x2, z2] of [[-1, -1, 1, -1], [-1, 1, 1, 1], [-1, -1, -1, 1], [1, -1, 1, 1]]) {
    const out = HALF + 4, wide = 15, low = (v, w) => (v === w ? v * out - (v < 0 ? 0 : wide) : Math.min(v, w) * out), high = (v, w) => (v === w ? v * out + (v < 0 ? wide : 0) : Math.max(v, w) * out);
    shape.box([low(x1, x2), -13, low(z1, z2)], [high(x1, x2), 2, high(z1, z2)], () => bone(0.1), bone(0.35 + next() * 0.15));
  }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) skull(shape, x * (HALF - 6), -24, z * (HALF - 6), 20, x * 0.6, next);
}
/** The slab that closes it while nobody has beaten him: dark stone with two chains over it. */
export function lid() {
  const next = random(401), shape = new Shape(), out = HALF + 3, parts = 3, size = (out * 2) / parts;
  for (let i = 0; i < parts; i++) for (let j = 0; j < parts; j++) { const [x, z] = [i, j].map((n) => n * size - out); shape.quad([[x, -4, z], [x + size, -4, z], [x + size, -4, z + size], [x, -4, z + size]], stone(next()), UP); }
  rim(shape, next);
  for (const s of [-1, 1]) chain(shape, [-HALF + 24, -10, -s * (HALF - 24)], [HALF - 24, -10, s * (HALF - 24)], next, { wide: 15 });
  return shape.model();
}
/** The same hole, open: stairs go down into red light. */
export function opening() {
  const next = random(403), shape = new Shape(), steps = 9, deep = 3.1 * TILE, run = (HALF * 2) / steps, [low, high] = [-HALF, HALF];
  rim(shape, next);
  for (let k = 0; k < 4; k++) {
    const [y1, y2] = [k, k + 1].map((n) => (n * deep) / 4);
    for (const [[x1, z1], [x2, z2]] of [[[low, low], [low, high]], [[high, low], [high, high]], [[low, high], [high, high]], [[low, low], [high, low]]])
      shape.quad([[x1, y1, z1], [x2, y1, z2], [x2, y2, z2], [x1, y2, z1]], y1 > deep * 0.6 ? hsl(0, 6, 18 + next() * 6) : stone(0.1 + (y1 / deep) * 0.5 + next() * 0.2), [(x1 + x2) * 1.5, (y1 + y2) / 2, (z1 + z2) * 1.5]);
  }
  for (let i = 0; i < steps; i++) {
    const y = ((i + 0.7) * deep) / steps, z = low + i * run, down = i / (steps - 1);
    shape.box([low + 6, y, z], [high - 6, deep, z + run + 1], () => (down > 0.3 ? hsl(0, 6, 5 + down * 20) : stone(0.1 - down)), down > 0.3 ? hsl(0, 6, 6 + down * 34) : stone(0.9 - down * 2.4));
  }
  return shape.model();
}

/** Four flat walls of large stones, which only show from inside, and three chains that hang on the one in the north. */
export function walls() {
  const next = random(405), shape = new Shape(), parts = 9, rows = 5, high = 1.2, r = ROOM;
  for (const [a, b] of [[[-r, -r], [-r, r]], [[-r, r], [r, r]], [[r, r], [r, -r]], [[r, -r], [-r, -r]]]) for (let row = 0; row < rows; row++) for (let i = 0; i < parts; i++) {
    const on = (n) => a.map((v, k) => (v + ((b[k] - v) * n) / parts) * TILE), [x1, z1] = on(i), [x2, z2] = on(i + 1), [y1, y2] = [-row * high * TILE, -(row + 1) * high * TILE];
    shape.quad([[x1, y1, z1], [x2, y1, z2], [x2, y2, z2], [x1, y2, z1]], stone((1 - row * 0.13) * (0.45 + next() * 0.45)), [x1 * 3, (y1 + y2) / 2, z1 * 3]);
  }
  for (const [x, long] of [[-4, 4], [-1.3, 3.2], [1.2, 3.4]]) chain(shape, [x * TILE, -5.7 * TILE, (r - 0.25) * TILE], [(x + 0.05) * TILE, (long - 5.7) * TILE, (r - 0.25) * TILE], next, { wide: 14 });
  return shape.model();
}
/** Blood in the floor: round the feet of the pillars, and from there to a square around the casket. */
export function channels() {
  const next = random(407), shape = new Shape(), up = 4, near = 1.95 * TILE, far = 2.25 * TILE;
  for (const [x1, z1, x2, z2] of [[-far, -far, far, -near], [-far, near, far, far], [-far, -near, -near, near], [near, -near, far, near]]) shape.quad([[x1, -up, z1], [x2, -up, z1], [x2, -up, z2], [x1, -up, z2]], blood(0.38), UP);
  for (const [px, pz] of FEET) {
    puddle(shape, px, pz, 1.05 * TILE, next, up);
    const long = Math.hypot(px, pz), side = [-pz / long, px / long], parts = 9, start = (near / Math.max(Math.abs(px), Math.abs(pz))) * 1.02;
    const line = Array.from({ length: parts + 1 }, (_, i) => { const t = start + ((0.92 - start) * i) / parts, off = i && i < parts ? (next() - 0.5) * 16 : 0, wide = 15 + next() * 7; return [-1, 1].map((s) => shape.point(px * t + side[0] * (off + s * wide), -up, pz * t + side[1] * (off + s * wide))); });
    for (let i = 0; i < parts; i++) shape.quad([line[i][0], line[i][1], line[i + 1][1], line[i + 1][0]], blood(0.3 + next() * 0.12), UP);
  }
  return shape.model();
}
/** Two square steps under the casket, the upper one of bone, and a chain from each pillar to it. */
export function dais() {
  const next = random(409), shape = new Shape();
  for (const [half, low, high, side, top] of [[1.75, 0, 0.15, () => stone(0.3 + next() * 0.3), stone(0.9)], [1.4, 0.15, 0.3, () => bone(0.2), bone(0.42)]]) shape.box([-half * TILE, -high * TILE, -half * TILE], [half * TILE, -low * TILE, half * TILE], side, top);
  for (const [x, z] of FEET) chain(shape, [x * 0.92, -4.4 * TILE, z * 0.92], [Math.sign(x) * 0.95 * TILE, -1.15 * TILE, Math.sign(z) * 0.42 * TILE], next, { sag: 100, wide: 17 });
  return shape.model();
}
/** Dark stone with bone at its foot and head, and a skull that looks to the south. */
export function pillar(seed) {
  const next = random(seed), shape = new Shape(), tall = 5.3 * TILE;
  shape.lathe(0, 0, [[-44, 0], [-34, 82], [0, 92]], 8, () => bone(0.12 + next() * 0.25));
  shape.lathe(0, 0, [0, 1, 2, 3, 4].map((i) => [-tall + (i * (tall - 34)) / 4, 56 + i * 2]), 8, () => stone(0.35 + next() * 0.5));
  shape.lathe(0, 0, [[-tall - 52, 0], [-tall - 48, 92], [-tall - 14, 84], [-tall, 58]], 8, () => bone(0.2 + next() * 0.25));
  skull(shape, 0, -2.5 * TILE, -70, 36, 0, next);
  return shape.model();
}
export function torch() { const shape = new Shape(); brazier(shape, 0, 0, random(411)); return shape.model(); }
/** The way back up, to the north. */
export function stairs() {
  const next = random(413), shape = new Shape(), count = 9, wide = 1.25 * TILE, run = (WIDE * TILE) / count, high = 42;
  for (let i = 0; i < count; i++) shape.box([-wide, -(i + 1) * high, -HALF + i * run], [wide, -i * high + 1, HALF], () => stone(0.3 + next() * 0.4), stone(0.8 + i * 0.04));
  for (const side of [-1, 1]) for (let i = 0; i < count; i++) shape.box([side * wide - 13, -(i + 1) * high - 30, -HALF + i * run], [side * wide + 13, 0, -HALF + (i + 1) * run], () => iron(0.6 + next() * 0.4), stone(0.7));
  // Dark, where they leave the room.
  shape.quad([[-wide, -count * high, HALF - 2], [wide, -count * high, HALF - 2], [wide, -count * high - 260, HALF - 2], [-wide, -count * high - 260, HALF - 2]], hsl(0, 1, 2), [0, -count * high - 100, 900]);
  return shape.model();
}

/** The game's own casket with a skull on it, by the number of its model: bone all over, and the skull and its edges blood red. */
export const SKULL = 34_265;
const lit = (value) => Math.max(0, Math.min(1.05, value));
export function bloody(colour) {
  const hue = colour >> 10, rich = (colour >> 7) & 7, light = colour & 127;
  if ((hue === 0 && rich >= 6 && light < 20) || hue === 42) return hsl(0, 7, 58);
  if ((hue === 0 && rich >= 6) || light >= 33) return blood(lit(hue === 0 && rich >= 6 ? 0.7 : 0.4 + light / 98));
  return bone(lit(0.1 + light / 34));
}
/** Without the floor it stands on in the game, and what is all but clear. */
const bare = (model) => ({ ...model, faces: model.faces.filter(({ corners, clear }) => !(clear >= 200) && !corners.every((n) => model.points[n].at[1] > -6)) });
/** The chest that players keep, as Solgrim's, but of bone with red ends on a dark foot. */
export function chested(colour) {
  const [part, value] = partOf(colour);
  return part === "metal" ? blood(lit(value)) : part === "foot" ? stone(lit(value)) : bone(lit(value));
}

/** It lies askew in its model: turned so that the skull looks south. In the window it looks at whoever opens it. */
const STANDS = { size: 1.3, up: 38, turn: Math.PI / 4 }, FACING = Math.PI / 2 - 0.25;
export const cryptPieces = (casket) => ({
  lid: lid(), opening: opening(), walls: walls(), channels: channels(), dais: dais(), torch: torch(), stairs: stairs(),
  ...Object.fromEntries(PILLARS.map((_, i) => [`pillar:${i}`, pillar(421 + i)])),
  casket: painted(bare(casket), STANDS.size, STANDS.up, STANDS.turn, bloody), opened: together(painted(bare(casket), STANDS.size, STANDS.up, STANDS.turn, bloody), beams([0, -210, 0], [0, -380, 0], HOT)),
});
const USABLE = { lid: [LID], opening: [THINGS.opening, WIDE, "Staircase", ["Climb-down"]], stairs: [THINGS.stairs, WIDE, "Stairs", ["Climb-up"]], casket: [THINGS.casket, WIDE, CASKET, ["Open"]], opened: [THINGS.opened, WIDE, CASKET, []] };
const LIGHT = { walls: [38, 30, false], torch: [64, 20], casket: [30, 24], opened: [44, 24], stairs: [32, 24], opening: [40, 30], channels: [44, 30, false], lid: [26, 30, false], dais: [28, 24], ...Object.fromEntries(PILLARS.map((_, i) => [`pillar:${i}`, [30, 24]])) };

export function makeCrypt(number) {
  const tiles = Array.from({ length: 4 * 4096 }, () => ({})), at = (x, y) => tiles[x * 64 + y], [mx, my] = MIDDLE;
  for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) {
    const tile = at(x, y);
    tile.height = GROUND;
    if (Math.max(Math.abs(x - mx), Math.abs(y - my)) < ROOM + 0.8) tile.ground = "dusk";
    if (!inVault(x, y)) tile.flags = 1;
  }
  smooth((x, y) => (x >= 0 && y >= 0 && x < 64 && y < 64 ? at(x, y) : undefined), 64);
  const corner = ([x, y]) => [x - 1, y - 1];
  const places = [["walls", mx, my], ["channels", mx, my], ["dais", mx, my], ...PILLARS.map(([x, y], i) => [`pillar:${i}`, x, y]), ...TORCHES.map(([x, y]) => ["torch", x, y]), ["stairs", ...corner(STAIRS_AT)], ["casket", ...corner(MIDDLE)]]
    .map(([name, x, y]) => [number(name), 0, x, y, 10, 0]);
  return { tiles, places };
}
/** Puts the crypt in the game's files, and both of his caskets by themselves. Answers the number of the lid, which lies in his cave. */
export function addCrypt(store) {
  const read = (id) => readTodays([...store.files(MODELS, id).values()][0]), casket = read(SKULL), numbers = addPieces(store, cryptPieces(casket), FIRST, USABLE, LIGHT);
  const keep = (id, model) => store.put(MODELS, id, new Map([[0, writeModel(model)]])), { vault, chest } = WINDOWS.skarn.models;
  keep(vault.shut, painted(bare(casket), 1, 0, FACING, bloody));
  // It has no other shape for an open one: light comes out of it.
  keep(vault.open, together(painted(bare(casket), 1, 0, FACING, bloody), beams([0, -150, 0], [0, -300, 0], HOT)));
  for (const which of ["shut", "open"]) keep(chest[which], painted(plain(read(CHEST[which])), 1, 0, 0, chested));
  addMap(store, VAULT, makeCrypt((name) => numbers.get(name)));
  return numbers.get("lid");
}
