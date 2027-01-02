/** The things a prestige brings, what an upgrade takes, and the Completionist cape with its runes: the shape of something the game has, or our own, in our own colours. Their names are in `server/Ranks.Prestige.js` and `../upgrade/server/Rules.Upgrade.js`. */
import { createRequire } from "node:module";
import { BARK, BLADE } from "./staff.mjs";
import { WAX } from "./seal.mjs";
import { CAPES } from "../completionist/cape.mjs";
import { RUNE_MODELS } from "../completionist/runes.mjs";
import { WORLD_ITEMS } from "../worldboss/items.mjs";
import { VEIN_ITEMS } from "../vein/items.mjs";
import { OAK_ITEMS } from "../oak/tree.mjs";
const { PETS, BOONS, SEAL, WEAPONS, tierName } = createRequire(import.meta.url)("./server/Ranks.Prestige.js");
const { TOKEN, SHARD, CORES, STONE } = createRequire(import.meta.url)("../upgrade/server/Rules.Upgrade.js");
const { RUNES, LANTERN } = createRequire(import.meta.url)("../completionist/server/Rules.Completionist.js");

const SKILLS = 25;
/** The game writes a colour as one number: hue (0-63), how strong (0-7), how light (0-127). */
export const pack = (hue, strong, light) => (hue << 10) | (strong << 7) | light;
const recolour = (pairs) => ({ recolorFrom: pairs.map(([from]) => from), recolorTo: pairs.map(([, to]) => pack(...to)) });
const WIELD = [null, "Wield", null, null, "Drop"];

/** The pets in the pack: a pet's item, with the game's own monkey, imp or gargoyle for its picture. */
const PET_ITEM = 12646, PET_LOOKS = {
  easy: { model: 3004, zoom2d: 1500, xan2d: 60, yan2d: 1900 },
  normal: { model: 27675, zoom2d: 1500, xan2d: 60, yan2d: 1900 },
  hard: { model: 5078, zoom2d: 3000, xan2d: 60, yan2d: 1900 },
};
/** Each XP rate's colour and strength. The colour is hue, how strong and how light; the harder the rate, the better the weapon. */
export const TIERS = {
  easy: { colour: [41, 6, 52], accuracy: 95, strength: 70, magic: 5, says: "Blue: its owner plays on Easy." },
  normal: { colour: [0, 7, 46], accuracy: 105, strength: 80, magic: 12, says: "Red: its owner plays on Normal." },
  hard: { colour: [7, 6, 52], accuracy: 115, strength: 90, magic: 20, says: "Gold: its owner took the hard road." },
};
/** The numbers the game knows our own staff's three files by. It keeps the first million for its own. */
export const STAFF_MODELS = { 1510001: "dominion-staff/drop.dat", 1510002: "dominion-staff/equip.dat", 1510003: "dominion-staff/equip-female.dat" };
/** And the longsword's, which prestige/sword.mjs makes. */
export const SWORD_MODELS = { 1510010: "dominion-sword/equip.dat" };
/** The same for the Royal seal's one. */
export const SEAL_MODELS = { 1510004: "dominion-seal/drop.dat" };
/** And for the upgrade token and the rune shard. */
export const UPGRADE_MODELS = { 1510005: "dominion-upgrade/token.dat", 1510006: "dominion-upgrade/shard.dat" };
const SWORD = +Object.keys(SWORD_MODELS)[0];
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
    objType: { maleModel: SWORD, femaleModel: SWORD },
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

const GEM_OPTIONS = { easy: ["Teleport", null, null, null, "Drop"], normal: ["Teleport", null, "Skip task", null, "Drop"], hard: ["Tasks", null, "Teleport", "Skip task", "Drop"] };
/** The ring, gloves and gem: shapes the game has, black with the tier's colour. Worn or carried, they change no fight. */
const BOON_SHAPES = {
  // The band is black and the stone has the colour.
  ring: { baseItemId: 6575, objType: { inventoryActions: [null, "Wear", null, null, "Drop"] }, paint: (tint) => [[9152, black(20)], ...shades(tint, [[127, 1.35], [123, 1.35], [82, 0.8]])] },
  gloves: { baseItemId: 11858, objType: { inventoryActions: [null, "Wear", null, null, "Drop"] }, paint: (tint) => [[20, black(12)], [8396, black(24)], ...shades(tint, [[8417, 1.1]])] },
  gem: { baseItemId: 4155, paint: (tint) => [[931, black(18)], ...shades(tint, [[918, 0.7], [478, 1.3], [10365, 1.7]])] },
};

const make = (id, name, examine, baseItemId, objType, itemDef) => ({
  id, baseItemId, objType: { name, examine, isTradable: false, subops: [], ...objType },
  // No levels to use them, as somebody who has just prestiged has none. Worth nothing, as King Roald replaces them for nothing.
  itemDef: { tradeable: false, requirements: Array(SKILLS).fill(0), value: 0, highAlch: 0, lowAlch: 0, ...itemDef },
});
const DROP_ONLY = [null, null, null, null, "Drop"];
/** Something of our own shape that lies on its back, seen a little from the front. */
const lying = ({ item, name, examine }, model, models, more) => ({ ...make(item, name, examine, 4155, { model: +model, zoom2d: 1830, xan2d: 440, yan2d: 0, zan2d: 0, offsetX2d: 0, offsetY2d: 0, inventoryActions: DROP_ONLY, ...more }), models });
/** The cores that ascend a weapon: an orb in a gold cage for each of the three kinds, and another shape of the game's for each of the raids' own. */
const GOLD = [7, 5, 58], ORB = ([hue, strong, light]) => ({ base: 28334, paint: [[53150, GOLD], [50654, [hue, strong, light]], [50776, [hue, strong, light - 12]]] });
const CORE_SHAPES = {
  melee: ORB([0, 7, 42]), ranged: ORB([19, 6, 42]), magic: ORB([39, 7, 54]),
  twisted: { base: 24514, paint: [[7108, [29, 4, 26]], [7079, [25, 7, 40]], [7087, [25, 7, 52]], [7097, [25, 6, 66]], [7075, [25, 7, 34]]] },
  vitur: { base: 21799, paint: [[0, [7, 5, 44]], [61838, [0, 6, 26]], [63894, [0, 7, 38]], [61987, [0, 7, 54]]] },
  tumeken: { base: 34022, paint: [[18, [7, 5, 24]], [3346, [6, 4, 22]], [3350, [6, 4, 26]], [8115, [7, 7, 70]], [6806, [6, 6, 40]], [6932, [6, 6, 36]], [6938, [6, 6, 46]], [6940, [6, 6, 50]]] },
};
/** The perk stone: the game's smouldering stone, with a gold band and something violet inside. */
const STONE_SHAPE = { base: 13233, paint: [[8, [7, 2, 14]], [520, [7, 2, 18]], [947, [7, 6, 68]], [935, [7, 6, 54]], [801, [6, 6, 42]], [3974, [47, 5, 80]]] };
/** The game's own bullseye lantern, lit. */
const LANTERN_SHAPE = 4550;
export const ITEMS = [
  ...RUNES.map((rune, i) => { const { id, file } = RUNE_MODELS[i]; return lying(rune, id, { [id]: file }); }),
  ...CAPES,
  ...WORLD_ITEMS,
  ...VEIN_ITEMS,
  ...OAK_ITEMS,
  make(LANTERN.item, LANTERN.name, LANTERN.examine, LANTERN_SHAPE, { inventoryActions: ["Look", null, null, null, "Drop"] }),
  ...Object.entries(PETS).map(([rate, { item, name, examine }]) => make(item, tierName(name, rate), examine, PET_ITEM, { ...PET_LOOKS[rate], offsetY2d: 0, inventoryActions: [null, null, null, null, "Drop"] })),
  lying(SEAL, Object.keys(SEAL_MODELS)[0], SEAL_MODELS, recolour([[WAX[0], [0, 6, 40]], [WAX[1], [0, 6, 30]], [WAX[2], [7, 6, 68]]])),
  ...[TOKEN, SHARD].map((thing, i) => { const [model, file] = Object.entries(UPGRADE_MODELS)[i]; return lying(thing, model, { [model]: file }, { stackability: 1 }); }),
  ...Object.entries(CORES).map(([id, { item, name, examine }]) => make(item, name, examine, CORE_SHAPES[id].base, { inventoryActions: DROP_ONLY, stackability: 1, ...recolour(CORE_SHAPES[id].paint) })),
  make(STONE.item, STONE.name, STONE.examine, STONE_SHAPE.base, { inventoryActions: DROP_ONLY, stackability: 1, ...recolour(STONE_SHAPE.paint) }),
  ...BOONS.flatMap(({ id, name, tiers, items }) => Object.entries(items).map(([rate, item]) => {
    const { baseItemId, objType, paint } = BOON_SHAPES[id];
    return make(item, tierName(name, rate), `${tiers[rate].about.replaceAll("<br>", " ")} ${TIERS[rate].says}`, baseItemId, { ...objType, ...(id === "gem" && { inventoryActions: GEM_OPTIONS[rate] }), ...recolour(paint(TIERS[rate].colour)) }, { bonuses: Array(14).fill(0) });
  })),
  ...WEAPONS.flatMap(({ id, name, items }) => Object.entries(items).map(([rate, item]) => {
    const { baseItemId, objType, paint, bonuses, itemDef } = SHAPES[id], tier = TIERS[rate];
    return make(item, tierName(name, rate), tier.says, baseItemId, { inventoryActions: WIELD, ...objType, ...recolour(paint(tier.colour)) }, { ...itemDef, bonuses: bonuses(tier) });
  })),
];
// One of them has to bring the files, for all of them.
ITEMS.at(-1).models = { ...STAFF_MODELS, ...SWORD_MODELS };

/** Puts them at the end of the game's list of extra items, in place of any of ours already there. `text` is that file. */
export function addItems(text) {
  // Ours once had other names: all began with Dominion but the imp's.
  const ours = new Set(ITEMS.map(({ id }) => id)), names = new Set(ITEMS.map(({ objType }) => objType.name)), known = (name) => names.has(name) || /'s rune$/.test(name) || name === "Imp" || name?.startsWith("Dominion ");
  if (JSON.parse(text).some(({ id, objType }) => ours.has(id) && !known(objType?.name))) throw new Error("The game has items of its own with the prestige items' numbers.");
  const rest = text.trim().replace(/\]$/, "").trimEnd().split(/\r?\n/).filter((line) => !/^ {2}\{"id":51(0(0[1-9]|[1-9]\d)|1[01]\d),/.test(line)).join("\n").replace(/,$/, "");
  const out = `${rest},\n${ITEMS.map((item) => `  ${JSON.stringify(item)}`).join(",\n")}\n]\n`;
  JSON.parse(out);
  return out;
}
