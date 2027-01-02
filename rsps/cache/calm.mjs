// A little life for a body that stands in a window: it breathes and sways, in the very pose it has.
//
// Every point gets a group by how far it goes, so it needs none of the game's own bones, and points
// that touch always go together. Light is put on a body before it moves, so that stays as it is too.
import { Writer } from "./store.mjs";
import { writeAnimation } from "./convert.mjs";

const FRAMES = 0, RIGS = 1, SETTINGS = 2, SEQUENCE = 12, ASIDE = 1, UNSEEN = 255;
/** A group's way is known to a quarter of the game's smallest step: neighbours then take that step one after the other, and the movement runs softly through the body. */
const PARTS = 4;
/** One round: two breaths and one sway, in so many steps of so many fiftieths of a second. */
const STEPS = 96, LENGTH = 5;

/** From 0 at `from` to 1 at `to`, softly. */
export const ease = (from, to, value) => { const t = Math.max(0, Math.min(1, (value - from) / (to - from))); return t * t * (3 - 2 * t); };
/** Where the breath and the sway are at a step: from 0 to 1, and from -1 to 1. */
const when = (step) => [(1 - Math.cos((step / STEPS) * Math.PI * 4)) / 2, Math.sin((step / STEPS) * Math.PI * 2)];

/**
 * Bodies that share their movement. `body(model, way)` answers the model made ready for it; `put` stores the movement,
 * one sequence from `first` on for each body, each a little further into it.
 * `way(up, out, ahead)` says how far a point goes: aside and down as the breath goes out, and aside in the sway. All are
 * shares of the body's height, and a point's place is from between the feet.
 */
export class Calm {
  #groups = new Map();
  #bodies = 0;

  #group(steps) {
    if (!steps.some(Boolean)) return 0;
    const key = steps.join();
    if (!this.#groups.has(key)) this.#groups.set(key, this.#groups.size + 1);
    const group = this.#groups.get(key);
    if (group >= 255) throw new Error("These bodies move in too many ways.");
    return group;
  }

  body({ points, faces }, way) {
    const tall = -Math.min(...points.map(({ at }) => at[1])), ways = points.map(({ at }) => way(-at[1] / tall, at[0] / tall, at[2] / tall).map((n) => Math.round(n * tall * PARTS) || 0));
    const moving = points.map(({ at }, i) => ({ at, group: this.#group(ways[i]) }));
    // The window makes a body as large as fits. What it measures is this, which nobody sees and which never moves.
    const taken = new Set(points.map(({ at }) => at.join()));
    const still = points.map(({ at: [x, y, z] }, i) => {
      const [aside, , lean] = ways[i], far = Math.abs(aside) + Math.abs(lean), place = [x, y, z];
      if (far) place[0] += Math.sign(x) * Math.ceil(far / PARTS + 1); // as far aside as it ever gets
      // The game joins points that lie in one place, which would put light on these.
      while (taken.has(place.join())) place[2]++;
      return { at: place, group: 0 };
    }), from = points.length;
    while (still.length % 3) still.push(still[0]);
    const unseen = Array.from({ length: still.length / 3 }, (_, i) => ({ shade: 0, order: 0, group: 0, clear: UNSEEN, colour: 0, corners: [0, 1, 2].map((n) => from + i * 3 + n) }));
    this.#bodies++;
    return { points: [...moving, ...still], faces: [...faces, ...unseen], groups: { points: true, faces: false } };
  }

  put(store, { first, frames, rig }) {
    const ways = [...this.#groups.keys()].map((key) => key.split(",").map(Number)), count = ways.length;
    store.put(RIGS, rig, new Map([[0, new Writer().u8(count, ...ways.map(() => ASIDE), ...ways.map(() => 1), ...ways.map((_, i) => i + 1)).done()]]));
    store.put(FRAMES, frames, new Map(Array.from({ length: STEPS }, (_, step) => [step, frame(rig, ways, step)])));
    const sequences = store.files(SETTINGS, SEQUENCE);
    for (let i = 0; i < this.#bodies; i++) {
      const start = Math.round((i * STEPS) / this.#bodies);
      sequences.set(first + i, writeAnimation({ frames: Array.from({ length: STEPS }, (_, step) => [frames, (start + step) % STEPS]), lengths: Array(STEPS).fill(LENGTH) }, { frames: (id) => id }));
    }
    store.put(SETTINGS, SEQUENCE, sequences);
  }
}

/** One step of the movement: how far each group is from where it stands. */
export function frame(rig, ways, step) {
  const [breath, sway] = when(step), flags = new Writer(), values = new Writer();
  for (const [aside, down, lean] of ways) {
    const x = Math.round((aside * breath + lean * sway) / PARTS), y = Math.round((down * breath) / PARTS);
    flags.u8((x ? 1 : 0) | (y ? 2 : 0));
    if (x) values.signedSmart(x);
    if (y) values.signedSmart(y);
  }
  return new Writer().u16(rig).u8(ways.length).bytes(flags.done()).bytes(values.done()).done();
}
