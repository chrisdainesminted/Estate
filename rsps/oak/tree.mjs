/**
 * The Hollow Oak: RuneScape's own elder evil tree of 2010, its roots and how they move, which the installer fetches to the PC that plays
 * (cache/archive2010.mjs) and which are never added to this repository. Only its colours are ours: black, with cracks that glow gold.
 */
import { createRequire } from "node:module";
import { readAnimation, readSurfaces } from "../cache/archive2010.mjs";
import { writeAnimation, writeEffect, writeFrame, writeMonster, writeRig } from "../cache/convert.mjs";
import { readModel, writeModel } from "../cache/model.mjs";
import { hsl, random } from "../home/shape.mjs";

const { NPCS, PET, MOVES, EFFECTS, SIZE, WIDE } = createRequire(import.meta.url)("./server/Place.Oak.js");
const FRAMES = 0, RIGS = 1, SETTINGS = 2, MODELS = 7, MONSTER = 9, SEQUENCE = 12, EFFECT = 13;
/** Where the archive keeps them. */
const OLD = { frames: 0, rigs: 1, models: 7, movements: 20, surfaces: 26 };
const same = (id) => id, IDS = { model: same, animation: same, frames: same, rig: same };

/** Its looks in the archive, whole and as more of it is cut away, then lying; and how many cracks each has. */
const LOOKS = [[45_748, 7], [45_770, 10], [45_746, 14], [45_763, 9]], ROOT = 45_743, BROKEN = 45_744, CHIPS = 45_715;
/** The first numbers of the models and of the movements' poses that are ours. */
export const FIRST = 1_714_610, POSES = 30_003;
const TREES = LOOKS.map((_, i) => FIRST + i), [ROOT_MODEL, BROKEN_MODEL, CHIPS_MODEL] = [4, 5, 6].map((i) => FIRST + i);
/** The oak once more for the pet in the pack: an item only takes a shape with a number below a million. */
export const IN_PACK = 65_411;

const GOLD = (light) => hsl(8, 7, light), EYES = hsl(8, 7, 96);
/** Its bark becomes black, the light wood where it was cut glows, and so do its eyes. */
export function dark(colour) {
  const hue = colour >> 10, strong = (colour >> 7) & 7, light = colour & 127;
  if (hue <= 3 && strong >= 5) return EYES;
  if (hue === 19) return hsl(45, 1, 4);
  if (light >= 42 && hue <= 9) return GOLD(Math.min(84, 20 + light));
  return hsl(45, 1, Math.round(3 + light * 0.42));
}

/**
 * Cracks that glow: each runs up the trunk from near the ground, along the edges that are there, and takes a thin strip out of the faces beside it.
 * So nothing stands out of the tree, and a crack moves as the bark does.
 */
export function cracked({ points, faces, groups }, count, wide = 5.5, seed = 7) {
  const next = random(seed), beside = new Map(), tall = -Math.min(...points.map(({ at }) => at[1])), key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
  const join = (a, b) => (beside.get(a) ?? beside.set(a, new Set()).get(a)).add(b);
  for (const { corners: [a, b, c] } of faces) for (const [p, q] of [[a, b], [b, c], [c, a]]) { join(p, q); join(q, p); }
  const low = [...beside.keys()].filter((i) => points[i].at[1] > -tall * 0.3 && points[i].at[1] < -tall * 0.02), edges = new Map();
  for (let i = 0; i < count; i++) {
    const turn = ((i + next() * 0.6) / count) * Math.PI * 2, out = (p) => Math.cos(Math.atan2(points[p].at[2], points[p].at[0]) - turn);
    let at = low.reduce((best, p) => (out(p) > out(best) ? p : best)), steps = 0;
    const top = -tall * (0.45 + next() * 0.5);
    while (points[at].at[1] > top && steps++ < 14) {
      const [x, y, z] = points[at].at, ups = [...beside.get(at)].filter((p) => points[p].at[1] < y - 4).map((p) => {
        const [a, b, c] = points[p].at, long = Math.hypot(a - x, b - y, c - z);
        return { p, good: (y - b) / long + next() * 0.5 - (long > 150 ? 1 : 0) };
      });
      if (!ups.length) break;
      const to = ups.reduce((a, b) => (b.good > a.good ? b : a)).p;
      edges.set(key(at, to), Math.max(0.35, 1 - (-points[to].at[1] / tall) * 0.7));
      at = to;
    }
  }
  const more = [...points], out = [];
  /** Between two points, so many steps of the way from the first. */
  const between = (a, b, by) => {
    const from = more[a].at, to = more[b].at, part = Math.min(0.42, by / (Math.hypot(...from.map((n, i) => n - to[i])) || 1));
    more.push({ ...more[a], at: from.map((n, i) => Math.round(n + (to[i] - n) * part)) });
    return more.length - 1;
  };
  const split = (face, sides) => {
    const { corners: [a, b, c] } = face, side = sides.findIndex(Boolean);
    if (side < 0) return void out.push(face);
    // Turned so that the crack runs from the first corner to the second.
    const [p, q, r] = [[a, b, c], [b, c, a], [c, a, b]][side], [by, second, third] = [0, 1, 2].map((i) => sides[(side + i) % 3]), p2 = between(p, r, by * wide), q2 = between(q, r, by * wide), glow = GOLD(Math.round(70 + next() * 22));
    out.push({ ...face, colour: glow, corners: [p, q, q2] }, { ...face, colour: glow, corners: [p, q2, p2] });
    split({ ...face, corners: [p2, q2, r] }, [0, second, third]);
  };
  for (const face of faces) { const [a, b, c] = face.corners; split(face, face.colour === EYES ? [] : [[a, b], [b, c], [c, a]].map(([p, q]) => edges.get(key(p, q)) ?? 0)); }
  return { points: more, faces: out, groups };
}
/** Black, without what the archive only has for its own light, and with its cracks. In 2010 a movement could also change colours, which would wash these out. */
export const paint = (model, count = 0, wide) => cracked({ ...model, groups: { ...model.groups, faces: false }, faces: model.faces.filter(({ clear }) => !(clear >= 250)).map((face) => ({ ...face, colour: dark(face.colour) })) }, count, wide);

/** What moves, by the archive's numbers: some poses of a movement, from one part of it to another, and back to front if that is later. `long`: times as long. */
const PARTS = {
  stands: [1134], sways: [354], rises: [353, { loops: 1 }], breaks: [643, { loops: 1 }], chips: [1712, { loops: 1 }],
  lies: [1707], wakes: [1699, { from: 0.99, to: 0.42, long: 0.8, loops: 1 }], heaves: [1699, { from: 0.08, to: 0.46, long: 0.9, loops: 1 }], falls: [1699, { from: 0.46, to: 1, loops: 1 }],
};
/** Some of a movement's poses, in their new order. */
export function cut({ frames, lengths }, { from = 0, to = 1, long = 1 } = {}) {
  const last = frames.length - 1, a = Math.round(from * last), b = Math.round(to * last), step = Math.sign(b - a) || 1;
  const order = Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => a + i * step);
  return { frames: order.map((i) => frames[i]), lengths: order.map((i) => Math.max(1, Math.round(lengths[i] * long))) };
}

/** The movements, with only those poses of the archive that they use. Each set of poses and each rig gets a number from `POSES` on. */
async function addMoves(store, archive) {
  const sequences = store.files(SETTINGS, SEQUENCE), used = new Map(), rigs = new Map(), numbers = new Map();
  for (const [name, [old, how = {}]] of Object.entries(PARTS)) {
    const move = { ...cut(readAnimation(await archive.file(OLD.movements, old >> 7, old & 127), old), how), ...(how.loops ? { loops: how.loops, priority: 8 } : { repeat: undefined }) };
    for (const [group, file] of move.frames) { if (!used.has(group)) { used.set(group, new Set()); numbers.set(group, POSES + numbers.size); } used.get(group).add(file); }
    move.frames = move.frames.map(([group, file]) => [numbers.get(group), file]);
    if (!how.loops) move.repeat = move.frames.length;
    sequences.set(MOVES[name], writeAnimation(move, IDS));
  }
  for (const [group, files] of used) {
    const poses = await archive.files(OLD.frames, group), out = new Map();
    for (const file of [...files].sort((a, b) => a - b)) {
      const pose = poses.get(file), old = pose.readUInt16BE(1);
      if (!rigs.has(old)) rigs.set(old, { id: POSES + rigs.size, data: [...(await archive.files(OLD.rigs, old)).values()][0] });
      out.set(file, writeFrame(pose, rigs.get(old).data, { rig: () => rigs.get(old).id }));
    }
    store.put(FRAMES, numbers.get(group), out);
  }
  for (const { id, data } of rigs.values()) store.put(RIGS, id, new Map([[0, writeRig(data)]]));
  if (POSES + Math.max(used.size, rigs.size) > 30_010) throw new Error("The oak has more sets of poses than numbers for them.");
  store.put(SETTINGS, SEQUENCE, sequences);
}

/** How much larger than in 2010, when it stood on three tiles (128 is as large as it was). */
const GIANT = Math.round((SIZE / 3) * 128), TRUNKS = Math.round((WIDE / 3) * 110), ROOTS = 150, LITTLE = 32;

export async function addOak(store, archive) {
  const averages = readSurfaces((await archive.files(OLD.surfaces, 0)).get(0));
  const shape = async (id) => readModel([...(await archive.files(OLD.models, id)).values()][0], averages);
  const put = (id, model) => store.put(MODELS, id, new Map([[0, writeModel(model)]]));
  for (const [i, [id, cracks]] of LOOKS.entries()) put(TREES[i], paint(await shape(id), cracks));
  put(IN_PACK, paint(await shape(LOOKS[0][0]), LOOKS[0][1]));
  put(ROOT_MODEL, paint(await shape(ROOT), 16, 5));
  put(BROKEN_MODEL, paint(await shape(BROKEN), 4, 3));
  put(CHIPS_MODEL, paint(await shape(CHIPS)));
  await addMoves(store, archive);

  const monsters = store.files(SETTINGS, MONSTER), effects = store.files(SETTINGS, EFFECT);
  const creature = (id, model, name, size, large, stand, options, more) => monsters.set(id, writeMonster({ models: [model], name, size, options, level: 0, width: large, height: large, ambient: 15, turn: 0, ...more }, { stand, walk: stand }, IDS));
  const NAME = "Hollow Oak";
  creature(NPCS.asleep, TREES[0], NAME, SIZE, GIANT, MOVES.lies, ["Chop"]);
  NPCS.tree.forEach((id, i) => creature(id, TREES[i], NAME, SIZE, GIANT, MOVES.stands, ["Chop"]));
  creature(NPCS.fallen, TREES[3], NAME, SIZE, GIANT, MOVES.lies, []);
  creature(NPCS.root, ROOT_MODEL, "Oak root", 1, ROOTS, MOVES.sways, ["Burn"]);
  creature(NPCS.trunk, TREES[3], "Hollow trunk", WIDE, TRUNKS, MOVES.lies, ["Enter", null, "Join"]);
  creature(NPCS.wayOut, TREES[3], "Hollow trunk", WIDE, TRUNKS, MOVES.lies, ["Leave"]);
  creature(PET.npc, TREES[0], PET.name, 1, LITTLE, MOVES.stands, [null, null, "Pick-up"], { hidden: true, turn: undefined });
  store.put(SETTINGS, MONSTER, monsters);

  for (const [name, model, move, width, height] of [["crash", BROKEN_MODEL, MOVES.breaks, 250, 190], ["branch", BROKEN_MODEL, MOVES.sways, 170, 170], ["chips", CHIPS_MODEL, MOVES.chips, 150, 150], ["root", BROKEN_MODEL, MOVES.breaks, ROOTS, ROOTS]]) {
    effects.set(EFFECTS[name], writeEffect({ model, animation: move, width, height, ambient: 30 }, IDS));
  }
  store.put(SETTINGS, EFFECT, effects);
}

/** The pet in the pack: the oak itself, from far away. */
export const OAK_ITEMS = [{
  id: PET.item, baseItemId: 12646,
  objType: { name: PET.name, examine: PET.examine, isTradable: false, subops: [], model: IN_PACK, zoom2d: 3400, xan2d: 90, yan2d: 1900, zan2d: 0, offsetX2d: 0, offsetY2d: 0, recolorFrom: [], recolorTo: [], inventoryActions: [null, null, null, null, "Drop"] },
  itemDef: { tradeable: false, requirements: Array(25).fill(0), value: 0, highAlch: 0, lowAlch: 0 },
}];
