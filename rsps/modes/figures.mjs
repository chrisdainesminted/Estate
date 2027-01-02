// The six figures of the window where a player picks a game mode: a body in each mode's own armour.
// The armour is the game's own, put together on the player's PC from the game files that are there.
import { Calm, ease } from "../cache/calm.mjs";
import { joinModels, readTodays, writeModel } from "../cache/model.mjs";
import { writeMonster } from "../cache/convert.mjs";

const MODELS = 7, SETTINGS = 2, MONSTER = 9, FIRST = 1_714_601;
/** How they breathe and sway: a movement for each, from the first number on, so that no two go in step. */
export const CALM = { first: 35_031, frames: 30_001, rig: 30_001 };
/** They breathe with the chest, and the head and arms go with it; the feet stay where they are. */
export function breathes(up, out, ahead) {
  const arm = ease(0.06, 0.1, Math.abs(out)) * ease(0.34, 0.48, up), chest = ease(0.5, 0.78, up);
  // A sword held out keeps its tip where it is.
  const near = 1 - ease(0.2, 0.3, Math.hypot(out, ahead));
  return [-Math.sign(out) * arm * near * 0.006 * (1 - ease(0.5, 0.75, up)), Math.max(arm, chest) * 0.011, ease(0.05, 1, up) * near * 0.009];
}
const same = (id) => id, IDS = { model: same, animation: same, frames: same };
const STEEL = [[61, 33], [41, 24], [57, 33]], PLATE = [[24, 61], [61, 33], [41, 24]];
const RUNE = 36_133, HANDS = [176], BOOTS = [4954, [[61, 33]]];
/** Each mode's figure: its number among the monsters, and the parts it is made of, with the colours that change in each. */
export const FIGURES = {
  none: { npc: 40_007, parts: [[218, [[61, RUNE], [926, 48_030]]], ...[306, 164].map((id) => [id, [[24, 61], [61, RUNE], [41, 37_270]]]), [268, [[61, RUNE], [41, 37_270], [57, RUNE]]], [4954, [[61, RUNE]]], [490, [[61, RUNE]]], HANDS] },
  ironman: { npc: 40_008, parts: [[54_265], [2444, PLATE], [558, PLATE], [557, STEEL], BOOTS, HANDS] },
  hardcore: { npc: 40_009, parts: [[54_264], [32_361, PLATE], [32_360, PLATE], [32_359, STEEL], BOOTS, HANDS] },
  ultimate: { npc: 40_010, parts: [[54_266], [2662, PLATE], [2342, PLATE], [530, STEEL], BOOTS, HANDS] },
  group: { npc: 40_011, parts: [[42_930], [42_941], [42_937], [42_934], [42_932], BOOTS] },
  "group-hardcore": { npc: 40_012, parts: [[42_931], [42_945], [42_936], [42_935], [42_933], BOOTS] },
};

/** A part with its colours changed, all at once: a new colour is never changed again. */
export function paint(model, changes = []) {
  const to = new Map(changes);
  return { ...model, faces: model.faces.map((face) => ({ ...face, colour: to.get(face.colour) ?? face.colour })) };
}

export function addFigures(store) {
  const calm = new Calm(), monsters = store.files(SETTINGS, MONSTER), part = ([id, changes]) => paint(readTodays(Buffer.from([...store.files(MODELS, id).values()][0])), changes);
  Object.values(FIGURES).forEach(({ npc, parts }, i) => {
    store.put(MODELS, FIRST + i, new Map([[0, writeModel(calm.body(joinModels(parts.map(part)), breathes))]]));
    // They are nowhere on the map.
    monsters.set(npc, writeMonster({ models: [FIRST + i], name: "", size: 1, options: [], level: 0, hidden: true, ambient: 20, contrast: 10 }, {}, IDS));
  });
  store.put(SETTINGS, MONSTER, monsters);
  calm.put(store, CALM);
}
