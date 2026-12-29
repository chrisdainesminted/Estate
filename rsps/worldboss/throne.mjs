/** The Fallen throne: the island in the night where Solgrim fights, with everything on it. All of it is made here. */
import { createRequire } from "node:module";
import { addMap, addPieces } from "../completionist/cave.mjs";
import { smooth } from "../ground/smooth.mjs";
import { cornersOn, underside } from "../home/pieces.mjs";
import { hsl, random, Shape, TILE } from "../home/shape.mjs";
import { writeModel } from "../cache/model.mjs";
import { night } from "./sky.mjs";

const Place = createRequire(import.meta.url)("./server/Place.WorldBoss.js");
const { SQUARE, MIDDLE, ISLAND, RINGS, RING_WIDE, FLOOR, PILLARS, SKY, ECLIPSE, walkable, far } = Place;
const MODELS = 7, FIRST = { model: 1_714_001, object: 133_000 }, GROUND = 160, FULL = Math.PI * 2;

const GOLD = (light) => hsl(7, 6, light), stone = (r) => hsl(45, 1, 40 + r * 14), ashen = (r, deep) => (deep < 1.4 ? hsl(45, 1, 26 + r * 8) : hsl(r > 0.7 ? 45 : 47, 1, 20 + r * 14));
const root = (r) => hsl(46, 1, 14 + r * 12);

/** The gold in the floor, a little above it: two rings with a bright line on each side, and pairs of spokes from the inner to the outer one. */
export function inlay() {
  const next = random(33), shape = new Shape(), up = -4, sides = 96;
  const band = (from, to, y, colour) => {
    const ring = (r) => Array.from({ length: sides }, (_, i) => shape.point(Math.cos((i / sides) * FULL) * r * TILE, y, Math.sin((i / sides) * FULL) * r * TILE));
    const [a, b] = [ring(from), ring(to)];
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; shape.quad([a[i], a[j], b[j], b[i]], colour(i), [0, 900, 0]); }
  };
  for (const r of RINGS) {
    const half = RING_WIDE / 2;
    band(r - half, r - half * 0.68, up - 2, () => GOLD(66 + next() * 6));
    band(r - half * 0.68, r + half * 0.68, up, (i) => GOLD((i % 8 < 4 ? 48 : 42) + next() * 5));
    band(r + half * 0.68, r + half, up - 2, () => GOLD(66 + next() * 6));
  }
  // Six pairs, each running to a point halfway.
  const [near, out] = [RINGS[0] + RING_WIDE / 2, RINGS[1] - RING_WIDE / 2], half = (near + out) / 2;
  for (let i = 0; i < 6; i++) for (const side of [-1, 1]) for (const [from, to] of [[near, half - 0.25], [out, half + 0.25]]) {
    const angle = (i / 6) * FULL + side * 0.055, at = (r, across) => [(Math.cos(angle) * r - Math.sin(angle) * across) * TILE, up, (Math.sin(angle) * r + Math.cos(angle) * across) * TILE];
    const a = shape.point(...at(from, -0.2)), b = shape.point(...at(from, 0.2)), c = shape.point(...at(to, 0));
    shape.away(a, b, c, GOLD(54 + next() * 8), [0, 900, 0]);
  }
  return shape.model();
}

/** A pillar of the ruin: broken off at its height, or whole, with gold at its foot and head. */
export function column({ tall, gold }, seed) {
  const next = random(seed), shape = new Shape(), high = tall * TILE, paint = () => stone(next()), trim = () => (gold ? GOLD(46 + next() * 10) : stone(next() * 0.6));
  shape.lathe(0, 0, [[-60, 0], [-46, 92], [0, 100]], 8, trim);
  const rows = Math.max(2, Math.round(tall / 1.6)), rings = Array.from({ length: rows + 1 }, (_, i) => [-46 - ((high - 46) * (rows - i)) / rows, 58 + (i / rows) * 10]);
  if (gold) {
    shape.lathe(0, 0, rings, 8, paint);
    shape.lathe(0, 0, [[-high - 70, 0], [-high - 58, 98], [-high - 16, 88], [-high, 60]], 8, trim);
  } else {
    // The break: one side stands higher than the other.
    const top = Array.from({ length: 8 }, (_, i) => shape.point(Math.cos((i / 8) * FULL) * 58, -high - 70 * Math.cos((i / 8) * FULL + seed) - next() * 34, Math.sin((i / 8) * FULL) * 58));
    const under = Array.from({ length: 8 }, (_, i) => shape.point(Math.cos((i / 8) * FULL) * 60, -high + 105, Math.sin((i / 8) * FULL) * 60));
    const crown = shape.point(0, -high + 12, 0);
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; shape.quad([top[i], top[j], under[j], under[i]], paint(), [0, -high + 60, 0]); shape.away(crown, top[i], top[j], stone(0.1 + next() * 0.3), [0, -high + 400, 0]); }
    shape.lathe(0, 0, [[-high + 105, 60], [-46, 68]], 8, paint);
  }
  return shape.model();
}

/** What has fallen: blocks and drums of the pillars on the rock outside, and thin black spires on the coast. */
export function ruins() {
  const next = random(37), shape = new Shape();
  for (const { at, gold } of PILLARS) {
    if (gold) continue;
    const angle = Math.atan2(at[1] - MIDDLE[1], at[0] - MIDDLE[0]);
    for (let i = 0; i < 3; i++) {
      const a = angle + (next() - 0.5) * 0.3, r = 13.7 + next() * 1.6, size = 20 + next() * 34, [x, z] = [Math.cos(a) * r * TILE, Math.sin(a) * r * TILE];
      shape.lathe(x, z, [[-size * 1.1, 0], [-size, size * 0.9], [4, size]], 5, () => stone(next() * 0.8), { turn: next(), wobble: () => 0.8 + next() * 0.4 });
    }
  }
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * FULL + next() * 0.12, r = 15.3 + next() * 0.5, high = (0.5 + next() ** 2 * 2.3) * TILE, wide = 22 + high * 0.13;
    if (Math.abs(angle - Math.PI * 1.5) < 0.45) continue;
    shape.lathe(Math.cos(angle) * r * TILE, Math.sin(angle) * r * TILE, [[-high, 0], [-high * 0.45, wide * 0.6], [6, wide]], 5, () => ashen(next(), 2), { turn: next(), wobble: () => 0.85 + next() * 0.3 });
  }
  return shape.model();
}
/** A rock adrift in the night. */
export function shard(size, seed) {
  const next = random(seed), shape = new Shape();
  return shape.lathe(0, 0, [[-size * 60, 0], [-size * 46, size * 70], [0, size * 88], [size * 90, size * 52], [size * 170, size * 20], [size * 215, 0]], 7, (ring) => ashen(next(), ring), { wobble: () => 0.78 + next() * 0.4 }).model();
}
/** Where they drift: [which one, east, north, how far up]. */
const SHARDS = [[2.6, 8, 52, 1], [1.6, 55, 55, -3], [3.2, 58, 14, 2], [1.4, 6, 12, -1], [2, 32, 60, 3]];

const moved = (model, [dx, dy, dz]) => ({ ...model, points: model.points.map(({ at: [x, y, z] }) => ({ at: [x + dx, y + dy, z + dz] })) });

/**
 * The game shows no more than five things on one tile, and the stairs have to fit over the nine in the middle (vault.mjs). So
 * what lies under the whole island stands beside those, each piece as many tiles further east as its shape is moved west. None of it
 * darkens the floor it stands on.
 */
const BESIDE = { "under:0": 2, "under:1": 3, "under:2": 4, "under:3": 5, inlay: 6, ruins: 7 };
export const thronePieces = () => ({
  ...Object.fromEntries(Object.entries({ ...Object.fromEntries(underside(ISLAND, { rock: ashen, vine: root, top: 14 }).map((model, i) => [`under:${i}`, model])), inlay: inlay(), ruins: ruins() })
    .map(([name, model]) => [name, moved(model, [-BESIDE[name] * TILE, 0, 0])])),
  ...Object.fromEntries(PILLARS.map((pillar, i) => [`pillar:${i}`, column(pillar, i + 41)])),
  ...Object.fromEntries(SHARDS.map(([size, , , up], i) => [`shard:${i}`, moved(shard(size, i + 57), [0, -up * TILE, 0])])),
});

/** `lid`: the number of what closes the staircase in the middle of it (vault.mjs). */
export function makeThrone(number, lid) {
  const tiles = Array.from({ length: 4 * 4096 }, () => ({})), at = (x, y) => tiles[x * 64 + y], [mx, my] = MIDDLE;
  for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) {
    const tile = at(x, y), on = cornersOn(ISLAND, x, y), count = on.filter(Boolean).length;
    tile.height = GROUND;
    // Under the lid there is a hole.
    const hole = Math.max(Math.abs(x - mx), Math.abs(y - my)) <= 1;
    if (count >= 3 && !hole) tile.ground = far(x, y) < FLOOR ? "dusk" : "ash";
    if (count === 3) tile.cut = on.indexOf(false);
    if (!walkable(x, y)) tile.flags = 1;
  }
  smooth((x, y) => (x >= 0 && y >= 0 && x < 64 && y < 64 ? at(x, y) : undefined), 64);
  const places = [...Object.entries(BESIDE).map(([name, east]) => [name, mx + east, my]), ...PILLARS.map(({ at: [x, y] }, i) => [`pillar:${i}`, x, y]), ...SHARDS.map(([, x, y], i) => [`shard:${i}`, x, y])]
    .map(([name, x, y]) => [number(name), 0, x, y, 10, 0]).concat([[lid, 0, mx, my, 10, 0]]);
  return { tiles, places };
}

/** Puts the island and its two skies in the game's files. */
export function addThrone(store, lid) {
  const numbers = addPieces(store, thronePieces(), FIRST, {}, Object.fromEntries(Object.keys(BESIDE).map((name) => [name, [...(name === "ruins" ? [20, 20] : [0, 0]), false]])));
  addMap(store, SQUARE, makeThrone((name) => numbers.get(name), lid));
  for (const [id, eclipse] of [[SKY, false], [ECLIPSE, true]]) store.put(MODELS, id, new Map([[0, writeModel(night(eclipse))]]));
}
