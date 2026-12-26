// What the dungeons need out of the 2010 archive, by its numbers there.
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { isScroll, summoningContent } from "../summoning/content.mjs";

const require = createRequire(import.meta.url);
const { OBSTACLES } = require("./server/StoneChallenges.Dungeoneering.js");
const { SPECIES, SLAYER, GUESTS, range } = require("./server/Monsters.Dungeoneering.js");
const { gear, storeStats, plain } = require("./server/Gear.Dungeoneering.js");
const { BOSSES } = require("./server/Bosses.Dungeoneering.js");
const { objectsUsed } = require("./server/Things.Dungeoneering.js");
// Each part says which scenery it puts down as it loads.
for (const file of readdirSync(new URL("./server/", import.meta.url))) if (file.endsWith(".Dungeoneering.js")) require(`./server/${file}`);

/** Every dungeon room, then the castle above them. */
export const MAPS = [
  ...range(1, 9).flatMap((x) => range(30, 87).filter((y) => y < 58 || y > 65).map((y) => [x, y, 0])),
  ...range(53, 54).flatMap((x) => range(57, 58).map((y) => [x, y, 0])),
];

/** The dungeons came in one update, so nearly everything they use sits together. */
const FISHING_SPOT = 2859;
const NPCS = [FISHING_SPOT, ...range(9707, 13088)];
const ITEMS = [...range(15700, 18420), ...range(18508, 18510), ...range(18819, 18830), ...range(19651, 19669), ...range(19846, 19896)];
const ANIMATIONS = [...range(12980, 13800), ...range(14200, 15010)];
const EFFECTS = range(2360, 2900);

const OTHER_ANIMATIONS = [185, 186, 188, 383, 389, 391, 645, 710, 712, 725, 729, 791, 855, 856, 857, 858, 859, 860, 861, 862, 863, 864, 865, 866, 2109, 2111, 2113, 896, 4411, 5319, 6752, 7270, 7660, 7271, 8939, 8941, 9464, 10070, 10815, 10818, 11044, 11045, 11097, 11119, 11124, 12310, 13038, 16700];
const OTHER_EFFECTS = [93, 94, 102, 103, 104, 105, 106, 107, 108, 109, 110, 133, 165, 166, 167, 168, 169, 170, 171, 172, 173, 174, 177, 178, 179, 180, 181, 186, 369, 393, 1207, 1300, 1316, 1489, 1551, 1576, 1577, 1650, 1651, 1677, 1832, 1889, 2147, 2267, 2268, 2320];

/** What there is to click in the agility maze, which had nothing written on it. */
const OBJECT_OPTIONS = Object.fromEntries(Object.values(OBSTACLES).flatMap(({ ids }) => ids).map((id) => [id, ["Pass"]]));

const numbers = (value) => (typeof value === "number" ? [value] : Array.isArray(value) ? value.flatMap(numbers) : []);

export function content() {
  const animations = new Set([...ANIMATIONS, ...OTHER_ANIMATIONS]);
  const effects = new Set([...EFFECTS, ...OTHER_EFFECTS]);
  for (const { anims, breath, also, shoots } of [...Object.values(SPECIES), ...Object.values(SLAYER), ...Object.values(GUESTS)]) {
    for (const id of numbers([anims, breath?.anim ?? [], breath?.close?.[0] ?? [], also?.anim ?? []])) animations.add(id);
    for (const id of numbers([shoots ?? [], also?.shoots ?? [], breath?.flies ?? [], breath?.close?.[1] ?? []])) if (id) effects.add(id);
  }
  for (const { anims, otherAnims = [], attacks } of Object.values(BOSSES).flatMap((boss) => [boss, ...(boss.helpers ?? [])])) {
    for (const id of numbers([anims, otherAnims, attacks.map(({ anim }) => anim ?? [])])) animations.add(id);
    for (const id of numbers(attacks.map(({ starts, flies, lands }) => [starts ?? [], flies ?? [], lands ?? []]))) if (id) effects.add(id);
  }
  // Summoning out in the world comes from the same archive, and shares some of this.
  const more = summoningContent(), both = (ours, theirs) => [...new Set([...ours, ...theirs])];
  return {
    maps: MAPS, npcs: both(NPCS, more.npcs), items: both(ITEMS, more.items), objects: both(objectsUsed(), more.objects), animations: both(animations, more.animations), effects: both(effects, more.effects),
    itemExtras, objectOptions: OBJECT_OPTIONS,
  };
}

/** Familiar scrolls, which 2010 cast from an orb: 60 of them in a row. */
const SCROLLS = [18027, 18086];

/** What a plain click does, with dropping it still in the menu. */
const first = (option) => [option, null, null, null, "Drop"];

/** The archive doesn't say how good anything is, so the store gets it from the gear table. */
export function itemExtras(id, { name = "", options = [] } = {}) {
  if ((id >= SCROLLS[0] && id <= SCROLLS[1]) || isScroll(id)) return { options: first("Cast") };
  if (options.includes("Summon")) return { options: first("Summon") };
  const found = options.some((option) => /^(Wear|Wield|Equip)$/.test(option ?? "")) ? gear(plain(name)) ?? gear(name) : null;
  return found ? { worn: found.worn, extra: storeStats(found) } : {};
}
