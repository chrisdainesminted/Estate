/** The things a prestige brings: the shape of something the game has, in our own colours. Their names are in `server/Ranks.Prestige.js`. */
import { createRequire } from "node:module";
import { BARK, BLADE } from "./staff.mjs";
const { RANKS, WEAPONS, TOOL, tierName } = createRequire(import.meta.url)("./server/Ranks.Prestige.js");

const SKILLS = 25;
/** The game writes a colour as one number: hue (0-63), how strong (0-7), how light (0-127). */
export const pack = (hue, strong, light) => (hue << 10) | (strong << 7) | light;
const recolour = (pairs) => ({ recolorFrom: pairs.map(([from]) => from), recolorTo: pairs.map(([, to]) => pack(...to)) });
const WIELD = [null, "Wield", null, null, "Drop"];

/** Bronze and silver, as the first two dots by a name. */
const LOOKS = [
  // A dragon pickaxe's shape: its head, then its handle.
  { baseItemId: 11920, objType: { inventoryActions: WIELD, ...recolour([[935, [5, 6, 62]], [924, [5, 6, 48]], [45, [6, 2, 28]]]) } },
  // A seal: its face, then its edge and marks.
  { baseItemId: 9040, objType: { inventoryActions: ["Toggle", null, null, null, "Drop"], ...recolour([[10283, [36, 1, 88]], [24, [36, 2, 30]]]) } },
];
/** Each XP rate's colour and strength. The colour is hue, how strong and how light; the harder the rate, the better the weapon. */
export const TIERS = {
  easy: { colour: [41, 6, 52], accuracy: 95, strength: 70, magic: 5, says: "Blue: its owner plays on Easy." },
  normal: { colour: [0, 7, 46], accuracy: 105, strength: 80, magic: 12, says: "Red: its owner plays on Normal." },
  hard: { colour: [7, 6, 52], accuracy: 115, strength: 90, magic: 20, says: "Gold: its owner took the hard road." },
};
/** The numbers the game knows our own staff's three files by. It keeps the first million for its own. */
export const STAFF_MODELS = { 1510001: "dominion-staff/drop.dat", 1510002: "dominion-staff/equip.dat", 1510003: "dominion-staff/equip-female.dat" };
const [DROP, EQUIP, EQUIP_FEMALE] = Object.keys(STAFF_MODELS).map(Number);
const black = (light) => [0, 0, light];
/** Shades of any colour, as the nearest to black that still tells them apart. */
const darkened = (...shades) => shades.map((from) => [from, black(Math.round(9 + (from & 127) / 5))]);
const shades = ([hue, strong, light], pairs) => pairs.map(([from, times]) => [from, [hue, strong, Math.round(light * times)]]);
/** The three weapons: the 3rd age longsword's and bow's shapes and a staff of our own, all black with the tier's colour on them. The 14 bonuses are for stab, slash, crush, magic and ranged; the same again for defence; then strength, ranged strength, magic damage and prayer. */
const SHAPES = {
  // The hilt has the colour.
  longsword: {
    baseItemId: 12426, itemDef: { weaponInterface: "LONGSWORD" },
    paint: (tint) => [...darkened(12, 16, 20, 57, 74, 86, 43146, 43150), ...shades(tint, [[21766, 1.1], [43910, 1.3], [42896, 1.3], [43920, 1.45], [43922, 1.45], [43928, 1.6]])],
    bonuses: ({ accuracy, strength }) => [accuracy - 10, accuracy, 0, 0, 0, 0, 0, 0, 0, 0, strength, 0, 0, 0],
  },
  // The bands round its limbs have it.
  bow: {
    baseItemId: 12424,
    paint: (tint) => [...darkened(41, 66, 74, 127, 10283, 10299), ...shades(tint, [[26772, 0.9], [26776, 1.05], [26780, 1.3]])],
    bonuses: ({ accuracy, strength }) => [0, 0, 0, 0, accuracy, 0, 0, 0, 0, 0, 0, strength, 0, 0],
  },
  // The blades of its crown have it, brighter toward their tips.
  staff: {
    baseItemId: 23342, itemDef: { weaponInterface: "POWERED_STAFF" },
    objType: { model: DROP, maleModel: EQUIP, femaleModel: EQUIP_FEMALE, zoom2d: 2350 },
    paint: (tint) => [[BARK[0], black(17)], [BARK[1], black(23)], [BLADE[0], black(12)], ...shades(tint, [[BLADE[1], 0.9], [BLADE[2], 1.6]]), [BLADE[3], [tint[0], tint[1] - 1, 108]]],
    bonuses: ({ accuracy, magic }) => [0, 0, 0, accuracy, 0, 0, 0, 0, 0, 0, 0, 0, magic, 0],
  },
};

const make = (id, name, examine, baseItemId, objType, itemDef) => ({
  id, baseItemId, objType: { name, examine, isTradable: false, subops: [], ...objType },
  // No levels to use them, as somebody who has just prestiged has none. Worth nothing, as King Roald replaces them for nothing.
  itemDef: { tradeable: false, requirements: Array(SKILLS).fill(0), value: 0, highAlch: 0, lowAlch: 0, ...itemDef },
});
export const ITEMS = [
  ...LOOKS.map(({ baseItemId, objType }, i) => make(RANKS[i].item, RANKS[i].name, RANKS[i].examine, baseItemId, objType)),
  ...WEAPONS.flatMap(({ id, name, items }) => Object.entries(items).map(([rate, item]) => {
    const { baseItemId, objType, paint, bonuses, itemDef } = SHAPES[id], tier = TIERS[rate];
    return make(item, tierName(name, rate), tier.says, baseItemId, { inventoryActions: WIELD, ...objType, ...recolour(paint(tier.colour)) }, { ...itemDef, bonuses: bonuses(tier) });
  })),
];
// One of them has to bring the files, for all three.
ITEMS.at(-1).models = STAFF_MODELS;

/** Puts them at the end of the game's list of extra items, in place of any of ours already there. `text` is that file. */
export function addItems(text) {
  const ours = new Set(ITEMS.map(({ id }) => id));
  if (JSON.parse(text).some(({ id, objType }) => ours.has(id) && !objType?.name?.startsWith("Dominion "))) throw new Error("The game has items of its own with the prestige items' numbers.");
  const rest = text.trim().replace(/\]$/, "").trimEnd().split(/\r?\n/).filter((line) => !/^ {2}\{"id":510(0[1-9]|1[01]),/.test(line)).join("\n").replace(/,$/, "");
  const out = `${rest},\n${ITEMS.map((item) => `  ${JSON.stringify(item)}`).join(",\n")}\n]\n`;
  JSON.parse(out);
  return out;
}

/** The game's own lists of axes, pickaxes and harpoons, with our tool in each: as good as a dragon one, and picked before a rune one. */
const SKILL_FILES = "server/plugins/skills";
const OURS = "  // Our prestige tool: a dragon one that asks for no level.\n";
const line = (file, before, ours) => [file, [[before, `${OURS}${ours}\n${before}`]]];
export const TOOL_EDITS = [
  line(`${SKILL_FILES}/Woodcutting.plugin.js`, "  axe(ItemIds._3RD_AGE_FELLING_AXE, 61, 7, 10074, { felling: true }),", `  axe(${TOOL}, 1, 7, 2846),`),
  line(`${SKILL_FILES}/Mining.plugin.js`, "  { id: ItemIds.CRYSTAL_PICKAXE, key: \"crystal\", requiredLevel: 71, requiredAgility: 50,", `  { id: ${TOOL}, key: "dragon", requiredLevel: 1, rank: 60, attemptIntervalTicks: 3, fastRollChance: 1 / 6, animation: new Animation(7139) },`),
  line(`${SKILL_FILES}/Fishing.plugin.js`, "  { ids: [ItemIds.HARPOON, ItemIds.BARB_TAIL_HARPOON], level: 1, bonus: 100 },", `  { ids: [${TOOL}], level: 1, bonus: 120 },`),
  line("server/plugins/areas/motherlode/Veins.MotherlodeMine.js", "  [ItemIds.BRONZE_PICKAXE, 6753],", `  [${TOOL}, 6758],`),
  ["server/plugins/minigames/tempoross/Spots.Tempoross.js", [
    ['  { tier: "harpoon", ids: ["HARPOON", "BARB_TAIL_HARPOON"], level: 1 },', `${OURS}  { tier: "dragon", ids: [${TOOL}], level: 1 },\n  { tier: "harpoon", ids: ["HARPOON", "BARB_TAIL_HARPOON"], level: 1 },`],
    ["Shared.hasItem(player, ItemIdentifiers[name])", "Shared.hasItem(player, ItemIdentifiers[name] ?? name)"],
  ]],
];
