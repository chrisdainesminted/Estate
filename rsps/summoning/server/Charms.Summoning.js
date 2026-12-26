/** Charms: what monsters leave for Summoning, by their names, and by their level where a name isn't listed. */
const Common = require("./Dungeons.Summoning")("Common");
const Things = require("./Things.Summoning");
const { CHARMS } = require("./Creatures.Summoning");

/** The chance in a hundred of each charm: gold, green, crimson, blue. */
const RATES = {
  "aberrant spectre": [12, 6, 4, 5], "abyssal demon": [9, 4, 33, 1], "abyssal guardian": [4, 12, 3, 1], "ankou": [24, 2, 2, 0], "baby black dragon": [9, 22, 11, 2],
  "banshee": [3, 7, 1, 0], "barbarian": [4, 1, 0, 0], "basilisk": [7, 19, 5, 1], "bat": [16, 1, 0, 1], "black knight": [3, 1, 1, 1], "black bear": [17, 0, 1, 0],
  "black demon": [21, 11, 44, 2], "black dragon": [9, 27, 7, 1], "black unicorn": [5, 10, 1, 0], "bloodveld": [9, 31, 5, 1], "blue dragon": [11, 27, 11, 2],
  "brine rat": [23, 2, 1, 0], "bronze dragon": [14, 31, 12, 3], "brutal green dragon": [15, 12, 8, 1], "catablepon": [19, 1, 2, 0], "cave bug": [6, 36, 3, 1],
  "cave goblin": [7, 2, 3, 1], "cave horror": [5, 2, 14, 1], "chaos dwarf": [9, 4, 2, 3], "cockatrice": [2, 7, 1, 0], "commander zilyana": [17, 19, 24, 10],
  "corporeal beast": [22, 12, 22, 41], "cow": [1, 4, 0, 0], "cow calf": [3, 3, 1, 0], "dark beast": [9, 4, 8, 14], "dark warrior": [18, 5, 2, 1],
  "deadly red spider": [25, 1, 2, 0], "dagannoth": [13, 6, 25, 1], "dust devil": [12, 6, 26, 1], "dwarf": [4, 2, 3, 1], "earth warrior": [9, 5, 11, 1],
  "elf warrior": [8, 24, 7, 2], "fire elemental": [4, 2, 7, 1], "fire giant": [56, 7, 5, 2], "gargoyle": [10, 5, 5, 7], "general graardor": [19, 14, 14, 10],
  "ghoul": [18, 1, 1, 0], "giant rock crab": [79, 9, 7, 2], "giant bat": [19, 1, 1, 0], "giant skeleton": [2, 0, 17, 4], "giant spider": [9, 1, 2, 1],
  "goblin": [10, 0, 1, 0], "greater demon": [7, 4, 26, 1], "green dragon": [8, 16, 8, 2], "grizzly bear": [11, 2, 2, 0], "guard": [7, 1, 0, 0],
  "harpie bug swarm": [2, 6, 0, 0], "hellhound": [69, 5, 5, 1], "hobgoblin": [16, 0, 1, 0], "ice giant": [45, 4, 5, 1], "ice spider": [23, 8, 4, 1],
  "ice troll male": [22, 34, 10, 4], "ice warrior": [42, 1, 3, 0], "ice wolf": [12, 5, 1, 1], "icefiend": [3, 2, 4, 0], "infernal mage": [33, 3, 3, 1],
  "iron dragon": [12, 32, 13, 3], "jelly": [8, 22, 4, 1], "jogre": [36, 2, 2, 0], "jungle horror": [4, 12, 2, 0], "k'ril tsutsaroth": [12, 4, 1, 18],
  "kalphite guardian": [13, 6, 7, 9], "kalphite queen": [3, 3, 6, 8], "kalphite soldier": [8, 5, 7, 6], "kalphite worker": [6, 3, 2, 2],
  "king black dragon": [5, 4, 61, 1], "kree'arra": [25, 14, 15, 7], "kurask": [9, 27, 6, 1], "leech": [7, 1, 7, 1], "lesser demon": [2, 1, 3, 1],
  "mithril dragon": [19, 49, 19, 4], "mummy": [4, 2, 2, 3], "mutated bloodveld": [43, 6, 4, 1], "nechryael": [9, 4, 30, 1], "nex": [6, 7, 11, 21], "ogre": [14, 2, 1, 0],
  "ogress": [39, 4, 4, 1], "ogress champion": [79, 4, 3, 1], "poison spider": [10, 28, 0, 0], "pyrefiend": [5, 2, 5, 0], "red dragon": [18, 44, 17, 4],
  "rock crab": [10, 0, 1, 0], "rogue": [5, 3, 3, 3], "scorpion": [3, 7, 1, 0], "shadow spider": [7, 18, 5, 3], "shadow warrior": [10, 5, 13, 1],
  "skeletal wyvern": [7, 3, 55, 1], "skeleton": [5, 1, 2, 1], "skogre": [28, 8, 3, 1], "spider": [2, 3, 1, 1], "steel dragon": [14, 35, 14, 3], "suqah": [14, 8, 6, 7],
  "terror dog": [10, 7, 8, 3], "thug": [12, 1, 1, 0], "tormented demon": [21, 11, 21, 37], "troll general": [39, 5, 3, 2], "turoth": [7, 22, 5, 1],
  "undead troll": [14, 22, 8, 2], "vampyre": [4, 2, 3, 0], "vyrewatch": [2, 1, 3, 2], "wall beast": [10, 6, 10, 1], "warped tortoise": [9, 4, 3, 4],
  "waterfiend": [9, 5, 79, 2], "werewolf": [44, 4, 4, 1], "white wolf": [10, 4, 13, 0], "wild dog": [6, 16, 6, 1], "wizard": [12, 6, 4, 0], "zogre": [11, 2, 2, 0],
};
const KINDS = ["gold", "green", "crimson", "blue"];
/** For the rest: [from this combat level, chances]. */
const BY_LEVEL = [[300, [12, 12, 32, 34]], [150, [10, 12, 28, 10]], [80, [14, 12, 16, 5]], [30, [18, 8, 6, 2]], [2, [12, 4, 2, 0]]];
/** Some leave several at once. */
const AMOUNTS = {
  "brutal green dragon": 2, "iron dragon": 2, "skeletal wyvern": 2, "black dragon": 3, "steel dragon": 3, "tormented demon": 3, "king black dragon": 4, "mithril dragon": 4, "adamant dragon": 4, "rune dragon": 5, "corporeal beast": 13,
};
const STRONG = [[700, 6], [300, 4]];

const plain = (name) => name.toLowerCase().replace(/<[^>]*>/g, "").replace(/’/g, "'").trim();
function ratesFor(name, level) {
  return RATES[plain(name)] ?? BY_LEVEL.find(([from]) => level >= from)?.[1] ?? null;
}
const amountFor = (name, level) => AMOUNTS[plain(name)] ?? STRONG.find(([from]) => level >= from)?.[1] ?? 1;
/** Which charm a kill leaves, if any: { kind, amount }. `roll` is from 0 up to 100. */
function charmFor(name, level, roll = Math.random() * 100) {
  const rates = ratesFor(name, level);
  if (!rates) return null;
  for (let i = 0, upTo = 0; i < rates.length; i++) {
    upTo += rates[i];
    if (roll < upTo) return { kind: KINDS[i], amount: amountFor(name, level) };
  }
  return null;
}
function add({ player, npc, drops }) {
  if (!player || !npc || !Array.isArray(drops) || npc.dungeonFloor || npc.dungeonFamiliar) return;
  const definition = npc.getDefinition(), charm = charmFor(definition.getName() ?? "", definition.getCombatLevel?.() ?? 0);
  if (charm) drops.push({ itemId: Things.item(CHARMS[charm.kind]), amount: charm.amount, noted: false });
}
/** The game calls out every untradeable drop. For charms that would be nearly every kill, so it only hears of the rest. */
function quieten(api, request) {
  const { player, npc } = request ?? {};
  if (!player || !npc || request.ownNotices === true) return;
  const charms = new Set(Object.values(CHARMS).map(Things.item)), isCharm = ({ itemId, id }) => charms.has(itemId ?? id);
  if (!request.drops?.some(isCharm)) return;
  request.ownNotices = true;
  queueMicrotask(() => api.emitCustomEvent("drops:notices", { player, drops: request.drops.filter((drop) => !isCharm(drop)) }));
}
const attach = (api) => {
  api.onCustomEvent("npc-drops:add", add);
  api.onCustomEvent("npc-drops:roll", (request) => quieten(api, request));
};

module.exports = { RATES, charmFor, ratesFor, amountFor, attach };
