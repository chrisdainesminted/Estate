/**
 * What the dungeons are furnished with, by its 2010 number, and the helpers that turn those numbers
 * into the ones this world's store gives them (rsps/cache/merge.mjs).
 */
const SHIFT = { npc: 20000, item: 27000, animation: 20000, effect: 10000 };

let placed = new Map();
const npc = (id) => id + SHIFT.npc;
const item = (id) => id + SHIFT.item;
const anim = (id) => (id > 0 ? id + SHIFT.animation : -1);
const gfx = (id) => (id > 0 ? id + SHIFT.effect : -1);
/** Scenery has too little room for one shift, so the installer writes down where each went. */
const object = (id) => placed.get(id) ?? -1;
const oldNpc = (id) => id - SHIFT.npc;
const oldItem = (id) => id - SHIFT.item;
let placedBack = new Map();
const oldObject = (id) => placedBack.get(id) ?? -1;
/** What something is: what we put down says so itself, what the map came with goes by its number. */
const idOf = (object) => object.dungeonId ?? oldObject(object.getId());

/** Lists of scenery that gets looked up by what was clicked. */
const tables = [];
function table(list) {
  if (list.every((one) => typeof one === "number")) tables.push(list);
  else list.filter(Array.isArray).forEach(table);
  return list;
}
/** Things that look the same share a number in the store, so every list settles on the first of them. */
function useObjects(entries) {
  placed = new Map(entries);
  placedBack = new Map();
  for (const [from, to] of placed) if (!placedBack.has(to)) placedBack.set(to, from);
  for (const list of tables) list.forEach((id, i) => { if (placed.has(id)) list[i] = placedBack.get(placed.get(id)); });
}

// Rows are Frozen, Abandoned, Furnished, Occult, Warped.
const DOOR = [50342, 50343, 50344, 53948, 55762];
const BOSS_DOOR = [50350, 50351, 50352, 53950, 55764];
const GUARDIAN_DOOR = [50346, 50347, 50348, 53949, 55763];
const KEY_DOOR = [50353, 50417, 50481, 53884, 55675];
const LOCK = 50208;
const LADDER = [49696, 49698, 49700, 53748, 55484];
const ORE = [49806, 49786, 49766, 53771, 55514];
const TREE = [49745, 49725, 49705, 53751, 55494];
const PLANT = [49866, 49846, 49826, 53791, 55534];
const CHEST = [49345, 49346, 49347, 54407, 32462];
const OPEN_CHEST = [49348, 49349, 49350, 54408, 32679];
/** The five holes in the ground outside the castle that lead down, and the way back up. */
const ENTRANCES = Array.from({ length: 28 }, (_, i) => 52849 + i);

const KEY = 18202;
const COLOURS = ["orange", "silver", "yellow", "green", "blue", "purple", "crimson", "gold"];
const SHAPES = ["triangle", "diamond", "rectangle", "pentagon", "corner", "crescent", "wedge", "shield"];
const keyName = (index) => `${COLOURS[index >> 3]} ${SHAPES[index & 7]} key`;

/**
 * Doors that take a skill. `closed` and `open` by theme (no `open`: the door goes); `anim` for the
 * player, `works`/`breaks` for the door, `hurt` for what a slip does.
 */
const SKILL_DOORS = {
  runecrafting: { skill: "RUNECRAFTING", closed: [50278, 50279, 50280, 53953, 55741], anim: 791, gfx: 186, says: "You imbue the door with energy, and its runes go dark.", fails: "The runes flare up and drain you." },
  strength: { skill: "STRENGTH", closed: [50272, 50273, 50274, 53951, 55739], open: [50275, 50276, 50277, 53952, 55740], anim: 3032, says: "You heave the bar off the door.", fails: "The bar slips and lands on you." },
  mining: { skill: "MINING", closed: [50305, 50306, 50307, 53962, 55750], tool: "pickaxe", works: 13559, says: "You break up the rocks and clear the door.", fails: "The rocks come down on you." },
  firemaking: { skill: "FIREMAKING", closed: [50314, 50315, 50316, 53965, 55753], tool: "tinderbox", anim: 16700, works: 13562, breaks: 13563, says: "The debris burns away.", fails: "The debris flares up and burns you." },
  magic: { skill: "MAGIC", closed: [50329, 50330, 50331, 53970, 55758], anim: 4411, works: 13551, breaks: 13550, says: "The barrier falls.", fails: "The barrier throws your spell back." },
  prayer: { skill: "PRAYER", closed: [50332, 50333, 50334, 53971, 55759], anim: 645, works: 13557, breaks: 13556, says: "The spirit fades away.", fails: "The spirit lashes out." },
  woodcutting: { skill: "WOODCUTTING", closed: [50317, 50318, 50319, 53966, 55754], open: [50320, 50321, 50322, 53967, 55755], tool: "hatchet", works: 13582, says: "You chop the barricade down.", fails: "Your hatchet glances off." },
  smithing: { skill: "SMITHING", closed: [50308, 50309, 50310, 53963, 55751], open: [50311, 50312, 50313, 53964, 55752], tool: "hammer", anim: 13759, says: "You repair the key, and the door opens.", fails: "You hit your thumb." },
  crafting: { skill: "CRAFTING", closed: [50299, 50300, 50301, 53960, 55748], open: [50302, 50303, 50304, 53961, 55749], anim: 13547, says: "You mend the pulley and pull the door open.", fails: "The rope snaps back at you." },
  agility: { skill: "AGILITY", closed: [0, 50288, 50289, 53956, 55744], open: [0, 50290, 50291, 53957, 55745], anim: 14550, says: "You slip past the blades and stop them.", fails: "A blade catches you." },
  thieving: { skill: "THIEVING", closed: [0, 50294, 50295, 53958, 55746], open: [0, 50296, 50297, 53959, 55747], anim: 14568, says: "The padlock clicks open.", fails: "The lock pricks your finger." },
  summoning: { skill: "SUMMONING", closed: [0, 50327, 50328, 53969, 55757], anim: 725, gfx: 1207, says: "You send the exile back where it came from.", fails: "The exile strikes you." },
  herblore: { skill: "HERBLORE", closed: [0, 50336, 50337, 53972, 55760], open: [0, 50338, 50339, 53973, 55761], anim: 14568, says: "The compound eats through the lock.", fails: "The compound splashes you." },
  farming: { skill: "FARMING", closed: [0, 50324, 50325, 53968, 55756], anim: 2275, works: 13572, says: "You prune the vines away.", fails: "The vines whip at you." },
  construction: { skill: "CONSTRUCTION", closed: [0, 50282, 50283, 53954, 55742], open: [0, 50284, 50285, 53955, 55743], anim: 14566, says: "You prop the doorframe up.", fails: "Part of the frame falls on you." },
};

/** Things bosses and challenge rooms put down or change. */
const FIXTURES = {
  spikes: [52285, 52286, 52287], food: 49283, hole: 49289, lodestones: [49274, 49279], debris: [49268, 49269], bookcases: [49280, 49281, 49282],
  crystals: [53977, 53978, 53979, 53980, 53981, 53982], weapons: [56053, 56054, 56055, 56056, 56057], pillar: 32196,
};

const range = (from, count) => Array.from({ length: count }, (_, i) => from + i);
let extra = [];
/** Other files add the scenery they put down, so the installer brings it along. */
const alsoUses = (...ids) => { table(ids); extra = extra.concat(ids.flat(3)); };
for (const list of [DOOR, BOSS_DOOR, GUARDIAN_DOOR, LADDER, CHEST, OPEN_CHEST, ...Object.values(SKILL_DOORS).flatMap(({ closed, open = [] }) => [closed, open])]) table(list);
function objectsUsed() {
  const used = [
    DOOR, BOSS_DOOR, GUARDIAN_DOOR, LADDER, CHEST, OPEN_CHEST, ENTRANCES, range(LOCK, 64), KEY_DOOR.map((base) => range(base, 64)),
    [ORE, TREE, PLANT].map((row) => row.map((base) => range(base, 20))),
    Object.values(SKILL_DOORS).map(({ closed, open = [] }) => [closed, open]), Object.values(FIXTURES), extra,
  ];
  return [...new Set(used.flat(5))].filter(Boolean);
}

module.exports = {
  npc, item, anim, gfx, object, oldNpc, oldItem, oldObject, idOf, table, useObjects, objectsUsed, alsoUses,
  DOOR, BOSS_DOOR, GUARDIAN_DOOR, KEY_DOOR, LOCK, LADDER, ORE, TREE, PLANT, CHEST, OPEN_CHEST, ENTRANCES, KEY, keyName, SKILL_DOORS, FIXTURES, SHIFT,
};
