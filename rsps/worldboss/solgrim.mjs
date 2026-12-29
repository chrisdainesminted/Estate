/** Solgrim himself: Galvek's shape, twice as large, black with gold on it. And the lights and movements of his fight. */
import { createRequire } from "node:module";
import { writeAnimation, writeEffect, writeMonster } from "../cache/convert.mjs";
import { writeModel } from "../cache/model.mjs";
import { Reader } from "../cache/store.mjs";
import { hsl, random, Shape } from "../home/shape.mjs";

const Place = createRequire(import.meta.url)("./server/Place.WorldBoss.js");
const { NPC, SIZE, EFFECTS, FLIGHT } = Place;
const { SOLGRIM: { name: NAME, pet: PET } } = createRequire(import.meta.url)("./server/Rules.WorldBoss.js");
const SETTINGS = 2, MODELS = 7, MONSTER = 9, SEQUENCE = 12, EFFECT = 13;
const same = (one) => one;
export const IDS = { model: same, animation: same, frames: same };

const GALVEK = { model: 35_014, stand: 7902, scale: 227 }, LITTLE = 26, GOLD = (light) => hsl(7, 6, light);
/** His red becomes black, his black gold, and what glows in him a brighter gold. */
export const COLOURS = [[673, hsl(45, 1, 8)], [679, hsl(45, 1, 10)], [685, hsl(45, 1, 12)], [693, hsl(45, 1, 15)], [701, hsl(45, 1, 18)], [8, GOLD(42)], [16, GOLD(54)], [20, GOLD(58)], [24, GOLD(62)], [5056, hsl(8, 7, 78)], [7110, hsl(8, 7, 92)]];

/** A dark round on the floor where a star will fall, with a gold rim. */
function shadow() {
  const next = random(61), shape = new Shape(), sides = 24, full = Math.PI * 2;
  const ring = (r, y) => Array.from({ length: sides }, (_, i) => shape.point(Math.cos((i / sides) * full) * r, y, Math.sin((i / sides) * full) * r));
  const middle = shape.point(0, -10, 0), dark = ring(150, -10), rim = ring(170, -12), glow = ring(186, -10);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    shape.away(middle, dark[i], dark[j], hsl(45, 1, 3 + next() * 3), [0, 900, 0]);
    shape.quad([dark[i], dark[j], rim[j], rim[i]], GOLD(74 + (i % 2) * 14), [0, 900, 0]);
    shape.quad([rim[i], rim[j], glow[j], glow[i]], GOLD(38), [0, 900, 0]);
  }
  return shape.model();
}
/** Light that gathers on a tile of the floor before it burns, or while it is safe. */
function glint(light) {
  const shape = new Shape(), at = (r, turn) => [Math.cos(turn) * r, Math.sin(turn) * r], middle = shape.point(0, -14, 0);
  const star = Array.from({ length: 8 }, (_, i) => { const [x, z] = at(i % 2 ? 15 : 46, (i / 8) * Math.PI * 2); return shape.point(x, -12, z); });
  star.forEach((point, i) => shape.away(middle, point, star[(i + 1) % 8], GOLD(light + (i % 2) * 12), [0, 900, 0]));
  return shape.model();
}

/** A star with points all around, and the fire it leaves behind. What is thrown flies against its own z. */
function star() {
  const shape = new Shape(), next = random(73), t = (1 + Math.sqrt(5)) / 2, round = Math.hypot(1, t), CORE = 62, TIP = 150;
  const ball = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((at) => at.map((n) => n / round));
  const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const points = ball.map((at) => shape.point(...at.map((n) => n * CORE)));
  for (const face of faces) {
    const out = [0, 1, 2].map((i) => face.reduce((sum, corner) => sum + ball[corner][i], 0)), long = Math.hypot(...out), far = TIP * (0.72 + next() * 0.4), tip = shape.point(...out.map((n) => (n / long) * far));
    face.forEach((corner, i) => shape.away(points[corner], points[face[(i + 1) % 3]], tip, GOLD(66 + i * 14 + next() * 8), [0, 0, 0]));
  }
  for (let i = 0; i < 7; i++) {
    const turn = (i / 7) * Math.PI * 2, wide = 26 + next() * 10, off = i ? 40 : 0, x = Math.cos(turn) * off, y = Math.sin(turn) * off, end = shape.point(x * 0.3, y * 0.3, (420 + next() * 420) * (i ? 0.7 : 1.2));
    const base = [0, 1, 2, 3].map((n) => shape.point(x + Math.cos((n / 4) * Math.PI * 2) * wide, y + Math.sin((n / 4) * Math.PI * 2) * wide, 20));
    base.forEach((point, n) => shape.away(point, base[(n + 1) % 4], end, i ? GOLD(48 + n * 7) : hsl(8, 7, 88 + n * 4), [x, y, 200]));
  }
  return shape.model();
}

/** The first and last numbers of the models that are ours. */
const FIRST = 1_714_101;
/** Still ones last as long as the movement they are given, which has no hold on them. */
export const STILL = 7880;
const FIRE = [[960, GOLD(84)], [6080, hsl(8, 7, 98)], [7104, hsl(7, 7, 60)]];
const LIGHTS = {
  burst: { model: 3116, animation: 693, recolours: FIRE, ambient: 60 },
  blaze: { model: 3116, animation: 693, recolours: FIRE, ambient: 60, width: 300, height: 260 },
  flame: { model: 34_617, animation: 7857, recolours: FIRE, ambient: 60 },
  star: { own: star, animation: STILL, ambient: 70 },
  bolt: { model: 35_034, animation: 7884, recolours: [[957, GOLD(56)], [8125, hsl(8, 7, 96)], [5056, GOLD(80)]], ambient: 70, width: 130, height: 130 },
  shadow: { own: shadow, animation: STILL, ambient: 40 },
  glint: { own: () => glint(74), animation: STILL, ambient: 70 },
};

/** A movement's poses and how long each is, as the game has them. */
export function posesOf(data) {
  const r = new Reader(data);
  // How it gives way to others comes first.
  if (data[0] === 5) r.at = 2;
  if (r.u8() !== 1) throw new Error("This movement doesn't start with its poses.");
  const count = r.u16(), read = () => Array.from({ length: count }, () => r.u16()), lengths = read(), files = read(), groups = read();
  return files.map((file, i) => ({ pose: [groups[i], file], length: lengths[i] }));
}
/** The Eclipse: he rises into the dark, waits there, and comes down on the hall. */
export function flight(up, down, wait) {
  const poses = [...up.slice(0, -1), { ...up.at(-1), length: wait }, ...down];
  return { frames: poses.map(({ pose }) => pose), lengths: poses.map(({ length }) => length), priority: 10, loops: 1, whileMoving: 0, stops: 0 };
}

/** Puts the lights of a fight in the game's files: `numbers` are their own, and the shapes made here are kept from `first` on. */
export function addLights(store, lights, numbers, first) {
  const effects = store.files(SETTINGS, EFFECT);
  Object.entries(lights).forEach(([name, { own, ...light }], i) => {
    if (own) store.put(MODELS, first + i, new Map([[0, writeModel(own())]]));
    effects.set(numbers[name], writeEffect({ ...light, ...(own && { model: first + i }) }, IDS));
  });
  store.put(SETTINGS, EFFECT, effects);
}

export function addSolgrim(store) {
  const monsters = store.files(SETTINGS, MONSTER), sequences = store.files(SETTINGS, SEQUENCE);
  monsters.set(NPC, writeMonster({
    models: [GALVEK.model], name: NAME, size: SIZE, options: [null, "Attack"], level: 1250, drawnFirst: true, width: GALVEK.scale, height: GALVEK.scale, recolours: COLOURS, ambient: 12, contrast: 20, turn: 24,
  }, { stand: GALVEK.stand, walk: GALVEK.stand }, IDS));
  // His little one fits on a tile, and isn't on the map.
  monsters.set(PET.npc, writeMonster({
    models: [GALVEK.model], name: PET.name, size: 1, options: [null, null, "Pick-up"], level: 0, hidden: true, width: LITTLE, height: LITTLE, recolours: COLOURS, ambient: 12, contrast: 20,
  }, { stand: GALVEK.stand, walk: GALVEK.stand }, IDS));
  store.put(SETTINGS, MONSTER, monsters);
  addLights(store, LIGHTS, EFFECTS, FIRST);
  sequences.set(FLIGHT.id, writeAnimation(flight(posesOf(sequences.get(FLIGHT.up)), posesOf(sequences.get(FLIGHT.down)), FLIGHT.wait), IDS));
  store.put(SETTINGS, SEQUENCE, sequences);
}
