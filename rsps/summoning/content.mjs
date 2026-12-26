// What Summoning needs out of the 2010 archive, by its numbers there.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { CREATURES, CHARMS, POUCH, SHARDS, ODDITIES } = require("./server/Creatures.Summoning.js");
const { everyLook } = require("./server/Powers.Summoning.js");
const { PIKKUPSTIX, POTIONS, CAPES } = require("./server/Summoning.plugin.js");
const { SHARED } = require("./server/Things.Summoning.js");

const OBELISKS = [28716, 29938];
/** Movements and effects that belong to no one creature: taking on a scroll, healing, an obelisk's light. */
const ANIMATIONS = [725, 8267], EFFECTS = [1207, 1300, 1308, 1316, 1356, 1507];

export const isScroll = (id) => CREATURES.some(({ scroll }) => scroll === id);

export function summoningContent() {
  const animations = new Set(ANIMATIONS), effects = new Set(EFFECTS);
  const items = new Set([...Object.values(CHARMS), POUCH, SHARDS, ...ODDITIES, ...POTIONS, ...CAPES, 12136, 12148]);
  for (const { pouch, scroll, extra, rises, fights } of CREATURES) {
    for (const id of [pouch, scroll, ...extra]) items.add(id);
    animations.add(rises);
    for (const id of fights?.anims ?? []) animations.add(id);
    for (const id of [fights?.starts, fights?.flies]) if (id) effects.add(id);
  }
  for (const [anim, ...shows] of everyLook()) { animations.add(anim); for (const id of shows) if (id) effects.add(id); }
  return {
    npcs: [...CREATURES.map(({ npc }) => npc), PIKKUPSTIX], items: [...items].filter((id) => id >= SHARED), objects: OBELISKS,
    animations: [...animations].filter((id) => id > 0), effects: [...effects],
  };
}
