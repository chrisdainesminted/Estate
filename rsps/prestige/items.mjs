/** The things a prestige brings: the shape of something the game has, in our own colours. Their names are in `server/Ranks.Prestige.js`. */
import { createRequire } from "node:module";
const { RANKS } = createRequire(import.meta.url)("./server/Ranks.Prestige.js");

const SKILLS = 25;
/** The game writes a colour as one number: hue (0-63), how strong (0-7), how light (0-127). */
const colour = (hue, strong, light) => (hue << 10) | (strong << 7) | light;
const recolour = (pairs) => ({ recolorFrom: pairs.map(([from]) => from), recolorTo: pairs.map(([, to]) => colour(...to)) });
const WIELD = [null, "Wield", null, null, "Drop"];

/** Bronze, silver and gold, as the dots by a name. */
const LOOKS = [
  // A dragon pickaxe's shape: its head, then its handle.
  { baseItemId: 11920, objType: { inventoryActions: WIELD, ...recolour([[935, [5, 6, 62]], [924, [5, 6, 48]], [45, [6, 2, 28]]]) } },
  // A seal: its face, then its edge and marks.
  { baseItemId: 9040, objType: { inventoryActions: ["Toggle", null, null, null, "Drop"], ...recolour([[10283, [36, 1, 88]], [24, [36, 2, 30]]]) } },
  // A curved blade, then its hilt from dark to light.
  { baseItemId: 23995, objType: { inventoryActions: WIELD, ...recolour([[33001, [8, 7, 68]], [32995, [7, 7, 56]], [6554, [36, 3, 14]], [6430, [36, 3, 18]], [6435, [36, 3, 22]], [6439, [36, 3, 26]], [6315, [36, 2, 34]]]) } },
];
// Stab, slash, crush, magic and ranged; the same again for defence; then strength, ranged strength, magic damage and prayer.
const BLADE = [90, 105, 0, 0, 0, 0, 0, 0, 0, 0, 70, 0, 0, 0];

export const ITEMS = RANKS.map(({ item, name, examine }, i) => ({
  id: item, baseItemId: LOOKS[i].baseItemId,
  objType: { name, examine, isTradable: false, subops: [], ...LOOKS[i].objType },
  // No levels to use them, as somebody who has just prestiged has none. Worth nothing, as King Roald replaces them for nothing.
  itemDef: { tradeable: false, requirements: Array(SKILLS).fill(0), value: 0, highAlch: 0, lowAlch: 0, ...(i === 2 && { bonuses: BLADE }) },
}));

/** Puts them at the end of the game's list of extra items, in place of any of ours already there. `text` is that file. */
export function addItems(text) {
  const ours = new Map(ITEMS.map(({ id, objType }) => [id, objType.name]));
  if (JSON.parse(text).some(({ id, objType }) => ours.has(id) && ours.get(id) !== objType?.name)) throw new Error("The game has items of its own with the prestige items' numbers.");
  const rest = text.trim().replace(/\]$/, "").trimEnd().split(/\r?\n/).filter((line) => !/^ {2}\{"id":5100[123],/.test(line)).join("\n").replace(/,$/, "");
  const out = `${rest},\n${ITEMS.map((item) => `  ${JSON.stringify(item)}`).join(",\n")}\n]\n`;
  JSON.parse(out);
  return out;
}

/** The game's own lists of axes, pickaxes and harpoons, with our tool in each: as good as a dragon one, and picked before a rune one. */
const TOOL = RANKS[0].item, SKILL_FILES = "server/plugins/skills";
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
