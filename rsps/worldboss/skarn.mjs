/** Skarn himself: the game's largest revenant, twice as large, white as bone with blood on its back and legs. And the lights of his fight. */
import { createRequire } from "node:module";
import { writeMonster } from "../cache/convert.mjs";
import { hsl, random, Shape, TILE } from "../home/shape.mjs";
import { blood, bone, HOT, iron, puddle, tube } from "./bones.mjs";
import { addLights, IDS, STILL } from "./solgrim.mjs";

const Den = createRequire(import.meta.url)("./server/Den.WorldBoss.js"), { SKARN: { name: NAME, pet: PET } } = createRequire(import.meta.url)("./server/Rules.WorldBoss.js");
const { NPC, RAGING, SIZE, EFFECTS, CRACKS } = Den, SETTINGS = 2, MONSTER = 9, FIRST = 1_714_301, FULL = Math.PI * 2;

const BEAST = { model: 43_463, stand: 9276, walk: 9275, scale: 256 }, LITTLE = 26;
/** Which of its colours are its hide, the marks on it, its horns, claws and chains, and what glows. */
const HIDE = [43_092, 43_100, 37_999], MARKS = [43_107, 43_109, 43_111, 43_117, 38_123], HORNS = [28, 39, 47, 53, 57], GLOWS = [33_604, 20_416];
const light = (colour) => (colour & 127) / 128;
const paint = ({ hide, marks, horns, glows }) => [[HIDE, hide], [MARKS, marks], [HORNS, horns], [GLOWS, glows]].flatMap(([colours, to]) => colours.map((colour) => [colour, to(light(colour))]));
export const COLOURS = paint({ hide: (l) => hsl(6, 1, 51 + (l - 0.6) * 95), marks: () => hsl(0, 6, 28), horns: (l) => hsl(0, 2, 6 + l * 19), glows: () => hsl(1, 7, 60) });
/** In his blood rage it runs all over him, and his chains glow. */
export const RAGES = paint({ hide: (l) => hsl(0, 5, 30 + (l - 0.6) * 60), marks: () => hsl(0, 7, 16), horns: (l) => hsl(1, 7, 30 + l * 40), glows: () => hsl(3, 7, 74) });

const UP = [0, 900, 0];
/** One piece of a crack in the floor, from the middle of a tile to that of the one `dx, dz` further on: split stone, with red light deep in it. Each piece ends as wide as the next begins. */
function crack([dx, dz], seed) {
  const next = random(seed), shape = new Shape(), long = Math.hypot(dx, dz), [ax, az] = [dx / long, dz / long], parts = Math.round(long * 3), on = (t, s) => [t * dx * TILE - az * s, t * dz * TILE + ax * s];
  const LAYERS = [[-5, 1, hsl(0, 1, 3)], [-8, 0.6, hsl(0, 7, 26)], [-10, 0.24, hsl(2, 7, 56)]];
  /** From place to place, each with its width to both sides. */
  const split = (line) => { for (const [up, part, colour] of LAYERS) for (let i = 0; i + 1 < line.length; i++) { const [a, b, c, d] = [[i, 1], [i, -1], [i + 1, -1], [i + 1, 1]].map(([k, s]) => { const [t, off, wide] = line[k], [x, z] = on(t, off + s * wide * part); return [x, up, z]; }); shape.quad([a, b, c, d], colour, UP); } };
  const line = Array.from({ length: parts + 1 }, (_, i) => (i % parts ? [i / parts, (next() - 0.5) * 46, 15 + next() * 17] : [i / parts, 0, 20]));
  split(line);
  // Smaller ones to both sides.
  for (let i = 1; i < parts; i++) {
    const [t, off, wide] = line[i], s = i % 2 ? 1 : -1, reach = 44 + next() * 46, lean = (0.1 + next() * 0.16) * (next() < 0.5 ? -1 : 1), at = [[t - 0.045, off], [t + 0.045, off], [t + lean, off + s * reach]].map(([n, m], k) => on(n, k < 2 ? off + s * wide * 0.3 : m));
    shape.away(...at.map(([x, z]) => shape.point(x, -6, z)), hsl(0, 1, 3), UP);
    shape.away(...at.map(([x, z], k) => { const [mx, mz] = on(t, off); return shape.point(mx + (x - mx) * (k < 2 ? 0.45 : 0.72), -9, mz + (z - mz) * (k < 2 ? 0.45 : 0.72)); }), hsl(0, 7, 30), UP);
  }
  return shape.model();
}
/** The floor breaks open: spikes of bone, red at their feet. */
function spikes() {
  const next = random(433), shape = new Shape();
  puddle(shape, 0, 0, 100, next, 6);
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4, r = i ? 26 + (i % 4) * 20 : 0, tall = i ? 90 + next() * 120 : 270, [x, z] = [Math.cos(angle) * r, Math.sin(angle) * r], lean = 0.24;
    tube(shape, [[x, 4, z], [x * (1 + lean), -tall * 0.5, z * (1 + lean)], [x * (1 + lean * 2.4), -tall, z * (1 + lean * 2.4)]], [22, 14, 1], 5, () => (next() > 0.7 ? blood(0.6) : bone(0.4 + next() * 0.4)));
  }
  return shape.model();
}
/** The mark: a ring as wide as it will burst, which moves with whoever has it, and a drop of blood over their head. */
function mark(wide) {
  const next = random(435), shape = new Shape(), sides = 40, ring = (r, y) => Array.from({ length: sides }, (_, i) => shape.point(Math.cos((i / sides) * FULL) * r, y, Math.sin((i / sides) * FULL) * r));
  const [a, b, c] = [ring(wide - 26, -5), ring(wide - 10, -7), ring(wide, -5)];
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; shape.quad([a[i], a[j], b[j], b[i]], i % 4 < 2 ? hsl(0, 7, 34) : hsl(1, 7, 48), UP); shape.quad([b[i], b[j], c[j], c[i]], hsl(0, 7, 20), UP); }
  for (let i = 0; i < 8; i++) { const angle = (i / 8) * FULL, at = (r, s) => [Math.cos(angle + s) * r, -6, Math.sin(angle + s) * r]; shape.quad([at(wide - 24, -0.05), at(wide - 24, 0.05), at(wide - 74, 0.01), at(wide - 74, -0.01)], hsl(0, 7, 40), UP); }
  shape.lathe(0, 0, [[-372, 0], [-344, 10], [-312, 24], [-288, 25], [-272, 13], [-266, 0]], 8, (r) => hsl(0, 7, 26 + r * 5 + next() * 8));
  return shape.model();
}
/** Two links of his chain and a hook, for one after the other through the air. */
function link() {
  const shape = new Shape(), next = random(437);
  for (const [z, flat] of [[-46, true], [22, false]]) {
    const on = (t, s) => [flat ? s * 26 : 0, flat ? 0 : s * 26, z + t * 78], shade = 0.7 + next() * 0.3;
    tube(shape, [on(-0.5, 0), on(-0.32, 1), on(0.32, 1), on(0.5, 0), on(0.32, -1), on(-0.32, -1), on(-0.5, 0)], Array(7).fill(9), 5, () => (next() > 0.8 ? HOT : iron(shade)));
  }
  return shape.model();
}
const FIRE = [[960, hsl(1, 7, 48)], [6080, hsl(3, 7, 74)], [7104, hsl(0, 7, 34)]];
const LIGHTS = {
  bolt: { model: 35_034, animation: 7884, recolours: [[957, hsl(0, 7, 34)], [8125, hsl(2, 7, 72)], [5056, hsl(1, 7, 52)]], ambient: 70, width: 130, height: 130 },
  burst: { model: 3116, animation: 693, recolours: FIRE, ambient: 60 },
  ...Object.fromEntries(CRACKS.map((way, i) => [`crack:${i}`, { own: () => crack(way, 441 + i), animation: STILL, ambient: 70 }])),
  erupt: { own: spikes, animation: STILL, ambient: 40 },
  mark: { own: () => mark(3.5 * TILE), animation: STILL, ambient: 70 },
  chain: { own: link, animation: STILL, ambient: 50 },
};

export function addSkarn(store) {
  const monsters = store.files(SETTINGS, MONSTER);
  const beast = (recolours, more) => writeMonster({ models: [BEAST.model], name: NAME, size: SIZE, options: [null, "Attack"], level: 1250, drawnFirst: true, width: BEAST.scale, height: BEAST.scale, recolours, ambient: 14, contrast: 20, turn: 24, ...more }, { stand: BEAST.stand, walk: more?.hidden ? BEAST.walk : BEAST.stand }, IDS);
  monsters.set(NPC, beast(COLOURS));
  monsters.set(RAGING, beast(RAGES, { ambient: 30 }));
  // His little one fits on a tile, and isn't on the map.
  monsters.set(PET.npc, beast(COLOURS, { name: PET.name, size: 1, options: [null, null, "Pick-up"], level: 0, drawnFirst: false, hidden: true, width: LITTLE, height: LITTLE }));
  store.put(SETTINGS, MONSTER, monsters);
  addLights(store, LIGHTS, EFFECTS, FIRST);
}
