/**
 * The gold miner's outfit of the Gilded Vein: the shapes of the game's golden prospector set, under numbers of our own,
 * so it is for looks and gives no extra experience. The numbers are in `server/Rules.Vein.js`.
 */
import { createRequire } from "node:module";

const { OUTFIT } = createRequire(import.meta.url)("./server/Rules.Vein.js");
const PIECES = [
  [25_549, "helmet", "Bright enough to mine by.", 0.9],
  [25_551, "jacket", "Gold all over, and not a pocket for a nugget.", 1.4],
  [25_553, "legs", "The knees are already dusty.", 0.9],
  [25_555, "boots", "Gold on top, mud underneath.", 0.9],
];
export const VEIN_ITEMS = PIECES.map(([base, part, examine, weight], i) => ({
  id: OUTFIT[i], baseItemId: base,
  objType: { name: `Gold miner's ${part}`, examine, isTradable: true, subops: [], inventoryActions: [null, "Wear", null, null, "Drop"] },
  itemDef: { tradeable: true, weight, requirements: Array(25).fill(0), bonuses: Array(14).fill(0), value: 0, highAlch: 0, lowAlch: 0 },
}));
