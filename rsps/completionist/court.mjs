/** The sun court under the desert, where the Keeper of Light lies: mirrors, crystals, beams of light and the tomb. And the lights that fly in the quest. All of it is made here. */
import { createRequire } from "node:module";
import { writeEffect } from "../cache/convert.mjs";
import { writeModel } from "../cache/model.mjs";
import { hsl, random, Shape, TILE } from "../home/shape.mjs";
import { crystal, move, spin, step } from "../home/stations.mjs";
import { addFloors, addMap, addPieces, soul, stair, veil } from "./cave.mjs";

const Place = createRequire(import.meta.url)("./server/Place.Completionist.js");
const { COURT, STEPS, STEPS_SIZE, TOMB_SIZE, inCourt } = Place;
const SETTINGS = 2, MODELS = 7, EFFECT = 13;
const FIRST = { model: 1_712_101, object: 132_050 }, WISP_MODEL = 1_712_151, GROUND = 100;
const SAND = [[904, 0xb8975a], [905, 0xc9a96b], [906, 0xa7864c]];
const FULL = Math.PI * 2, [WEST, SOUTH, EAST, NORTH] = COURT.wall, [MX, MY] = COURT.middle;
/** How high the light runs. */
const HIGH = 150;

const sandstone = (r, dark = 0) => hsl(7, 3, 66 - dark + r * 16), bronze = (r) => hsl(5, 4, 44 + r * 18), GOLD = hsl(8, 6, 78), GLOW = hsl(9, 6, 112);

/** Walls of big blocks, each as high as time has left it, with a band of gold, and what is left of the columns along them. */
function walls() {
  const next = random(131), shape = new Shape(), low = 1.1, at = (x, y) => [(x - MX) * TILE, (y - MY) * TILE];
  const block = (x, y, wide, deep, tall) => {
    const [a, b] = at(x, y), [c, d] = at(x + wide, y + deep), top = -tall * TILE;
    shape.box([a, top, b], [c, 0, d], () => sandstone(next()), sandstone(next(), -12));
    if (tall > 2.2) shape.box([a - 4, -1.75 * TILE, b - 4], [c + 4, -1.6 * TILE, d + 4], () => GOLD);
  };
  const tall = (i, count) => low + 2.3 * Math.abs(Math.sin(i * 1.7 + count)) + next() * 0.5;
  for (let x = WEST - 0.5, i = 0; x < EAST + 0.5; x += 2, i++) {
    // The steps come down through a gap in the south wall.
    if (Math.abs(x + 0.5 - COURT.stepsAt[0]) > 2) block(x, SOUTH - 1, 1.96, 1, tall(i, 1));
    block(x, NORTH, 1.96, 1, tall(i, 2));
  }
  for (let y = SOUTH - 0.5, i = 0; y < NORTH; y += 2, i++) { block(WEST - 1, y, 1, 1.96, tall(i, 3)); block(EAST, y, 1, 1.96, tall(i, 4)); }
  for (const [x, y, height] of [[18, 40, 3.4], [44, 40, 1.4], [44, 20, 3.2], [18, 20, 0.9], [29, 40.4, 2.6], [36, 40.4, 3.4]]) {
    const [a, b] = at(x, y);
    shape.box([a - 62, -24, b - 62], [a + 62, 0, b + 62], () => sandstone(next(), 6));
    shape.lathe(a, b, [[-height * TILE, 40], [-24, 48]], 8, () => sandstone(next()));
    if (height > 3) shape.box([a - 60, -height * TILE - 30, b - 60], [a + 60, -height * TILE, b + 60], () => sandstone(next()), GOLD);
  }
  return shape.model();
}
/** Slabs with sand between them, and a line of gold from each mirror's place to the next. */
function floor() {
  const next = random(133), shape = new Shape();
  // Long slabs of one colour, laid like bricks.
  for (let y = SOUTH + 1, row = 0; y < NORTH - 0.6; y += 1.5, row++) for (let x = WEST + 0.6 - (row % 2) * 1.5; x < EAST - 0.6; x += 3) {
    const a = (Math.max(x, WEST + 0.6) - MX) * TILE, b = (y - MY) * TILE, end = (Math.min(x + 3, EAST - 0.6) - MX) * TILE - 8, long = 1.5 * TILE - 8, sunk = -2;
    const [p, q, r, s] = [[a, b], [end, b], [end, b + long], [a, b + long]].map(([px, pz]) => shape.point(px, sunk, pz)), colour = sandstone(0.5 + next() * 0.08, 6);
    shape.away(p, q, r, colour, [a, 500, b]);
    shape.away(p, r, s, colour, [a, 500, b]);
  }
  return shape.model();
}

/** A tall mirror on a foot of bronze: / or, turned, \. */
function mirror(turned) {
  const next = random(135), shape = new Shape(), sides = 12, plate = [];
  shape.lathe(0, 0, [[-18, 44], [0, 52]], 8, () => sandstone(next()));
  shape.lathe(0, 0, [[-70, 9], [-18, 20]], 6, () => bronze(next()));
  const from = shape.points.length, ring = (r, z) => Array.from({ length: sides }, (_, i) => shape.point(Math.cos((i / sides) * FULL) * r * 0.86, -HIGH + Math.sin((i / sides) * FULL) * r, z));
  for (const side of [-1, 1]) {
    const inner = ring(58, side * 8), outer = ring(74, side * 5), middle = shape.point(0, -HIGH, side * 8);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      shape.both(middle, inner[i], inner[j], hsl(33, 2, 84 + (i % 4) * 9));
      for (const [a, b, c] of [[inner[i], outer[i], outer[j]], [inner[i], outer[j], inner[j]]]) shape.both(a, b, c, i % 3 ? GOLD : bronze(0.9));
    }
    plate.push(outer);
  }
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; shape.both(plate[0][i], plate[1][i], plate[1][j], bronze(0.4)); shape.both(plate[0][i], plate[1][j], plate[0][j], bronze(0.4)); }
  // The plate lies from west to east; an eighth of a turn makes it lean.
  spin(shape, from, turned ? -FULL / 8 : FULL / 8);
  return shape.model();
}
/** A crystal on a post, dark or full of light. */
function lamp(lit) {
  const next = random(137), shape = new Shape();
  shape.lathe(0, 0, [[-16, 40], [0, 48]], 6, () => sandstone(next()));
  shape.lathe(0, 0, [[-96, 26], [-88, 12], [-16, 18]], 6, () => bronze(next()));
  if (lit) crystal(shape, 0, -HIGH + 58, 0, 34, 116, 8, next, 6);
  else shape.lathe(0, 0, [[-HIGH - 58, 0], [-HIGH - 20, 34], [-HIGH + 24, 31], [-HIGH + 58, 0]], 6, () => hsl(40, 1, 34 + next() * 16));
  if (lit) veil(shape, [[30, HIGH - 40], [70, HIGH + 60], [96, HIGH + 190]].map(([r, up]) => Array.from({ length: 8 }, (_, i) => shape.point(Math.cos((i / 8) * FULL) * r, -up, Math.sin((i / 8) * FULL) * r))), GLOW, (k) => [190, 226][k]);
  return shape.model();
}
/** Light between two places of the puzzle. It stands on the first tile after one, and runs from the middle of that one to the middle of the next. */
function beam(north) {
  const shape = new Shape(), from = -TILE, to = (COURT.apart - 1) * TILE;
  for (const [r, clear] of [[7, 0], [15, 150], [26, 205]]) {
    veil(shape, [from, to].map((along) => Array.from({ length: 6 }, (_, i) => { const across = Math.cos((i / 6) * FULL) * r, up = -HIGH + Math.sin((i / 6) * FULL) * r; return north ? shape.point(across, up, along) : shape.point(along, up, across); })), clear ? GLOW : hsl(9, 4, 124), () => clear);
  }
  return shape.model();
}
/** Where the sun falls in: a dish of gold on a post, in a shaft of light from above. */
function sun() {
  const next = random(139), shape = new Shape();
  shape.lathe(0, 0, [[-20, 46], [0, 56]], 8, () => sandstone(next()));
  shape.lathe(0, 0, [[-110, 16], [-20, 24]], 6, () => bronze(next()));
  shape.lathe(0, 0, [[-190, 66], [-160, 54], [-128, 24], [-110, 0]], 10, (ring) => (ring ? bronze(next()) : GOLD));
  shape.ball(0, -HIGH - 20, 0, 34, 1, () => GLOW, 8, next);
  veil(shape, [[44, 170], [60, 420], [84, 900]].map(([r, up]) => Array.from({ length: 10 }, (_, i) => shape.point(Math.cos((i / 10) * FULL) * r + up * 0.28, -up, Math.sin((i / 10) * FULL) * r))), GLOW, (k) => [176, 216][k]);
  return shape.model();
}
/** The tomb: a chest of stone with a gold lid, and three seals before it that burn out one by one. With the last the lid slides off. */
function tomb(broken) {
  const next = random(141), shape = new Shape(), open = broken === 3, half = TOMB_SIZE * 64;
  step(shape, 0, half * 1.02, 16, 8, () => sandstone(next(), -10), () => sandstone(next()));
  shape.box([-74, -104, -150], [74, -16, 150], () => sandstone(next()), open ? hsl(8, 2, 14) : undefined);
  for (const z of [-154, 138]) shape.box([-80, -108, z], [80, -16, z + 16], () => bronze(next()), GOLD);
  const from = shape.points.length;
  shape.box([-86, -132, -160], [86, -106, 160], () => hsl(8, 5, 62 + next() * 14), GOLD);
  shape.box([-52, -156, -120], [52, -132, 120], () => hsl(8, 5, 70 + next() * 12), hsl(8, 6, 88));
  shape.ball(0, -166, -86, 30, 0.7, () => hsl(8, 6, 84), 8, next);
  if (open) move(shape, from, ([x, y, z]) => [x * 0.85 + 128 + (y + 104) * 0.4, y * 0.5 - 20 + (x + 86) * 0.24, z]);
  // The seals look west, where the light comes from.
  [-104, 0, 104].forEach((z, i) => {
    const burnt = i < broken;
    shape.lathe(-124, z, [[-120, 0], [-94, 22], [-44, 26], [-16, 34]], 6, (ring) => (ring === 2 ? sandstone(next()) : burnt ? hsl(9, 6, 104 + ring * 6) : hsl(0, 5, 30 + ring * 8)));
  });
  if (open) veil(shape, [[96, 104], [120, 420], [150, 900]].map(([r, up]) => Array.from({ length: 10 }, (_, i) => shape.point(Math.cos((i / 10) * FULL) * r * 0.6, -up, Math.sin((i / 10) * FULL) * r))), GLOW, (k) => [186, 224][k]);
  return shape.model();
}

export const courtPieces = () => ({
  walls: walls(), floor: floor(), stair: stair(), mirror: mirror(false), turned: mirror(true), dark: lamp(false), bright: lamp(true), beam: beam(false), "beam:north": beam(true), sun: sun(),
  ...Object.fromEntries([0, 1, 2, 3].map((broken) => [`tomb:${broken}`, tomb(broken)])),
});
const USABLE = {
  // The cave's own steps are the same thing.
  stair: [STEPS, STEPS_SIZE, "Steps", ["Climb-up"]], mirror: [Place.MIRROR, 1, "Sun mirror", ["Turn"]], turned: [Place.TURNED, 1, "Sun mirror", ["Turn"]], dark: [Place.DARK, 1, "Dark crystal", []], bright: [Place.BRIGHT, 1, "Bright crystal", []],
  sun: [Place.SUN, 1, "Sun dish", []], ...Object.fromEntries([0, 1, 2, 3].map((broken) => [`tomb:${broken}`, [Place.tomb(broken), TOMB_SIZE, "Tomb of the Keeper", ["Look-at"]]])),
};
/** Light has a number the game can send, but nobody uses it. */
const PLAIN = { beam: Place.BEAM, "beam:north": Place.BEAM_NORTH };
const LIGHT = { walls: [10, 20], floor: [10, 20], stair: [20, 20], mirror: [30, 30], turned: [30, 30], beam: [120, 0], "beam:north": [120, 0], bright: [40, 10], sun: [40, 10] };

/** The court's floor, the dunes it sank into, and what the map itself has in it. */
export function makeCourt(number) {
  const next = random(143), tiles = Array.from({ length: 4 * 4096 }, () => ({})), inside = (x, y) => x > WEST && x < EAST - 1 && y >= SOUTH && y < NORTH - 1;
  const pillars = [[18, 40], [44, 40], [44, 20], [18, 20], [29, 40], [36, 40]], walkable = (x, y) => inside(x, y) && !pillars.some(([a, b]) => a === x && b === y);
  for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) {
    const tile = tiles[x * 64 + y], out = Math.max(WEST - 1 - x, x - EAST, SOUTH - 1 - y, y - NORTH, 0), wave = Math.sin(x * 0.45 + y * 0.2) * 5 + Math.sin(y * 0.6 - x * 0.15) * 4;
    tile.height = GROUND + (out > 1 ? Math.round(Math.min(46, out * 9) + wave) : 0);
    tile.underlay = SAND[out > 1 ? Math.floor(next() * 2) : 2][0] + 1;
    if (!walkable(x, y)) tile.flags = 1;
  }
  const places = [["walls", MX, MY], ["floor", MX, MY], ["stair", COURT.stepsAt[0] - 1, COURT.stepsAt[1] - 1]].map(([name, x, y]) => [number(name), 0, x, y, 10, 0]);
  return { tiles, places, walkable };
}

/** A light that flies, as a soul with its tail behind it. */
export function wisp([hue, strong, light]) {
  const shape = new Shape(), next = random(145);
  soul(shape, 0, 0, 0, 24, hsl(hue, strong, light), next);
  const from = shape.points.length;
  shape.ball(0, 0, 0, 13, 1, () => hsl(hue, Math.max(1, strong - 3), 122), 6, next);
  move(shape, from, ([x, y, z]) => [x, y - 6, z]);
  return shape.model();
}
const LIGHTS = [[Place.GREEN_WISP, [20, 7, 84]], [Place.RED_WISP, [0, 7, 66]], [Place.GOLD_WISP, [8, 7, 92]], [Place.SOUL, [33, 2, 114]]];

/** Puts the court and the flying lights in the game's files. */
export function addCourt(store) {
  addFloors(store, SAND);
  const numbers = addPieces(store, courtPieces(), FIRST, { ...USABLE, ...Object.fromEntries(Object.entries(PLAIN).map(([name, id]) => [name, [id]])) }, LIGHT);
  addMap(store, COURT.square, makeCourt((name) => numbers.get(name)));
  const effects = store.files(SETTINGS, EFFECT);
  LIGHTS.forEach(([id, colour], i) => {
    store.put(MODELS, WISP_MODEL + i, new Map([[0, writeModel(wisp(colour))]]));
    effects.set(id, writeEffect({ model: WISP_MODEL + i, ambient: 60 }, { model: (one) => one }));
  });
  store.put(SETTINGS, EFFECT, effects);
}
export { inCourt };
