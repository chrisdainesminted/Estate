// The three pets as they stand in the prestige window: the game's own bodies, breathing calmly where they are.
// They are put together on the player's PC from the game files that are there.
import { createRequire } from "node:module";
import { Calm, ease } from "../cache/calm.mjs";
import { writeMonster } from "../cache/convert.mjs";
import { joinModels, readTodays, writeModel } from "../cache/model.mjs";

const { PETS } = createRequire(import.meta.url)("./server/Ranks.Prestige.js");
const MODELS = 7, SETTINGS = 2, MONSTER = 9, FIRST = 1_714_607;
/** What moves them, and the first of their movements. */
export const CALM = { first: 35_037, frames: 30_002, rig: 30_002 };
const same = (id) => id, IDS = { model: same, animation: same, frames: same };
/** The monkey and the imp breathe; their hands, tail and wings don't sway with it. */
const breathes = (up, out, ahead) => [0, Math.max(ease(0.3, 0.7, up), ease(0.2, 0.3, Math.abs(out)) * ease(0.15, 0.25, up)) * 0.022, ease(0.1, 1, up) * (1 - ease(0.2, 0.45, Math.hypot(out, ahead))) * 0.016];
/** The gargoyle hangs in the air and lets its wings down slowly. Its shadow lies still. */
const floats = (up, out) => { const wing = ease(0.12, 0.6, Math.abs(out)); return up < 0.1 ? [0, 0, 0] : [-Math.sign(out) * wing * 0.004, 0.008 + wing * 0.03, 0]; };
/** The game's numbers for each body, and how it moves. */
const BODIES = { easy: [[3004], breathes], normal: [[27_675], breathes], hard: [[5078, 5079], floats] };

export function addPets(store) {
  const calm = new Calm(), monsters = store.files(SETTINGS, MONSTER);
  Object.entries(BODIES).forEach(([rate, [parts, way]], i) => {
    const body = joinModels(parts.map((id) => readTodays([...store.files(MODELS, id).values()][0], { whole: true })));
    store.put(MODELS, FIRST + i, new Map([[0, writeModel(calm.body(body, way))]]));
    monsters.set(PETS[rate].stands[0], writeMonster({ models: [FIRST + i], name: "", size: 1, options: [], level: 0, hidden: true }, {}, IDS));
  });
  store.put(SETTINGS, MONSTER, monsters);
  calm.put(store, CALM);
}
