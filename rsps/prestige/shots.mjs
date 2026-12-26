/** What the Dominion staff casts: the shapes of the trident's spell, in each XP rate's colour. Nine graphics of our own. */
import { createRequire } from "node:module";
import { TIERS, pack } from "./items.mjs";
const { BOLTS } = createRequire(import.meta.url)("./server/Weapons.Prestige.js");

/** The game's model and movement for each part, and the colours in it from the darkest, with how light each becomes. */
const PARTS = [
  { part: "cast", model: 20823, moves: 5460, from: [[43270, 1.1], [43038, 1.8]] },
  { part: "bolt", model: 20825, moves: 5462, from: [[43270, 1.1], [43038, 1.8]] },
  { part: "hit", model: 20824, moves: 5461, from: [[4, 0.7], [43026, 1], [43038, 1.4], [43051, 1.9]] },
];
const short = (n) => [(n >> 8) & 255, n & 255];
/** Writes one as the game does: its model, its movement, then each colour and what it becomes. */
const write = ({ model, moves, from }, [hue, strong, light]) => Uint8Array.from([
  3, 0, 0, ...short(model), 2, ...short(moves),
  40, from.length, ...from.flatMap(([old, times]) => [...short(old), ...short(pack(hue, strong, Math.round(light * times)))]), 0,
]);

/** Each with its number and name in the game, its folder under `data/assets`, and its one file. A folder's name has to be in hexadecimal. */
export const SHOTS = Object.entries(BOLTS).flatMap(([rate, ids]) => ids.map((id, i) => ({
  row: { kind: "graphic", id, name: `dominion_staff_${PARTS[i].part}_${rate}`, file: `graphic/d0313101${id.toString(16)}` },
  bytes: write(PARTS[i], TIERS[rate].colour),
})));

/** Adds them to the game's list of extra graphics, in place of any of ours already there. `text` is that file. */
export function addShots(text) {
  const list = JSON.parse(text), ours = new Set(SHOTS.map(({ row }) => row.id));
  const rest = (list.assets ?? []).filter(({ kind, id, name }) => {
    if (kind !== "graphic" || !ours.has(id)) return true;
    if (!name?.startsWith("dominion_staff_")) throw new Error("The game has graphics of its own with the Dominion staff's numbers.");
    return false;
  });
  return JSON.stringify({ ...list, assets: [...rest, ...SHOTS.map(({ row }) => row)] }, null, 2) + "\n";
}
