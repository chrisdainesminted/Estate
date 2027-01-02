/** What can be upgraded, what a try takes and how often it works. Nothing here touches the game, so it can be tested alone. */
const TOKEN = { item: 51024, name: "Upgrade token", short: "tokens", examine: "A stone that cracked under what was pressed into it. The rune ring at home takes these." };
const SHARD = { item: 51025, name: "Rune shard", short: "rune shards", examine: "Crystal that grew around a boss. The rune ring at home takes these." };
const MOST = 5, PER_LEVEL = 0.04;
/** An item's level goes behind its name: Abyssal whip (II). */
const NUMERALS = ["", "I", "II", "III", "IV", "V"];
const named = (name, level) => (level ? `${name} (${NUMERALS[level]})` : name);
/** For I, II and so on: how often a try works in per cent, and how many times a group's own amount it takes. */
const CHANCES = [90, 75, 60, 45, 30], TIMES = [1, 2, 3, 4, 6], SHARDS = [1, 2, 3, 5, 8], SUPPLIES = [5, 10, 15, 20, 30];
/** From the least to the best: `pays` for a sacrificed one, `tokens` for the first try, and how many times the shards and supplies. */
const GROUPS = [
  { pays: 10, tokens: 20, shards: 1, supplies: 1 },
  { pays: 25, tokens: 50, shards: 1, supplies: 1.6 },
  { pays: 60, tokens: 120, shards: 2, supplies: 2 },
  { pays: 120, tokens: 240, shards: 3, supplies: 3 },
  { pays: 200, tokens: 400, shards: 4, supplies: 4 },
];
/** Which supplies go with which kind of gear, and how many times as many. */
const KINDS = {
  melee: { item: 2363, name: "Runite bar", short: "runite bars", times: 1 },
  ranged: { item: 1513, name: "Magic logs", short: "magic logs", times: 1 },
  magic: { item: 565, name: "Blood rune", short: "blood runes", times: 10 },
  jewellery: { item: 1615, name: "Dragonstone", short: "dragonstones", times: 0.2 },
};

/** One thing goes by several names: charged or not, worn down, in another colour, or grown into something else. */
const NAMES = [
  [/^(volcanic |frozen )?abyssal (whip|tentacle)$/, "abyssal whip"],
  [/^amulet of (blood )?fury$/, "amulet of fury"],
  [/^(toxic )?staff of the dead$|^toxic staff$|^staff of (light|balance)$/, "staff of the dead"],
  [/^(uncharged )?(toxic )?trident( of the (seas|swamp))?$/, "trident"],
  [/^(harmonised |volatile |eldritch )?nightmare staff$/, "nightmare staff"],
  [/^(serpentine|tanzanite|magma) helm$/, "serpentine helm"],
  [/^(blazing |toxic )blowpipe$/, "toxic blowpipe"],
  [/^sara(domin)?'s blessed sword$/, "saradomin's blessed sword"],
  [/^(arclight|emberlight)$/, "arclight"],
  [/^dinh's (blazing )?bulwark$/, "dinh's bulwark"],
];
/** The name without what charging, wear, ornaments and colours add to it. */
function familyOf(name) {
  const plain = String(name ?? "").toLowerCase().replace(/\s*\([^)]*\)/g, "").replace(/ (0|25|50|75|100)$/, "")
    .replace(/^(echo (?!boots)|holy |sanguine |radiant |twisted (?=ancestral))/, "").replace(/^blessed (?=dizana)/, "").trim();
  return NAMES.find(([is]) => is.test(plain))?.[1] ?? plain;
}
/** What grew out of something else keeps some of its level: [what it was, what it became]. */
const GROWN = [
  ["berserker ring", "ultor ring"], ["archers ring", "venator ring"], ["seers ring", "magus ring"], ["warrior ring", "bellator ring"],
  ["amulet of torture", "amulet of rancour"], ["necklace of anguish", "necklace of rupture"], ["tormented bracelet", "confliction gauntlets"],
  ["armadyl crossbow", "zaryte crossbow"], ["primordial boots", "avernic treads"], ["pegasian boots", "avernic treads"], ["eternal boots", "avernic treads"],
  ["blessed spirit shield", "arcane spirit shield"], ["blessed spirit shield", "spectral spirit shield"], ["blessed spirit shield", "elysian spirit shield"],
];

/** Groups by name. What isn't here and counts is in the first. */
const BY_NAME = [
  [4, ["twisted bow", "scythe of vitur", "tumeken's shadow", /^(solgrim|skarn)'s/]],
  [3, [/^torva/, /^inquisitor's/, /^oathplate/, "kodai wand", "elysian spirit shield", "zaryte crossbow", "soulreaper axe", "ascension crossbows", "avernic treads", "confliction gauntlets", "necklace of rupture", "amulet of rancour", "obligator"]],
  [2, [
    /^masori (mask|body|chaps)/, /^justiciar/, /^ancestral/, /^virtus/, /^chaotic /, /^(eagle-eye|farseer) kiteshield/, /^(ultor|venator|magus|bellator) ring/, "osmumten's fang", "ghrazi rapier", "dragon hunter lance", "dragon hunter crossbow",
    "zaryte vambraces", "venator bow", "elder maul", "arcane spirit shield", "spectral spirit shield", "sanguinesti staff", "eye of ayak", "voidwaker", "nightmare staff", "noxious halberd", "bow of faerdhinen", "blade of saeldor",
    "avernic defender", "elidinis' ward", "ferocious gloves", "crimson kisten", "zorya's tome", "tonalztics of ralos", "arclight", "scorching bow", "purging staff", "dizana's quiver", "twinflame staff",
  ]],
  [1, [
    /godsword$/, /^armadyl (helmet|chestplate|chainskirt|crossbow)$/, /^bandos (chestplate|tassets|boots)$/, /^(statius|vesta|morrigan|zuriel)'s/, /^(blood|blue|eclipse) moon/, /^(berserker|archers|seers|warrior) ring/, /^crystal (helm|body|legs)/, "dragon claws", "burning claws", "dragon warhammer", "amulet of torture",
    "necklace of anguish", "tormented bracelet", "occult necklace", "ring of suffering", "brimstone ring", "primordial boots", "pegasian boots", "eternal boots", "webweaver bow", "ursine chainmace", "accursed sceptre", "toxic blowpipe", "trident",
    "staff of the dead", "abyssal bludgeon", "dragonfire shield", "dragonfire ward", "ancient wyvern shield", "twisted buckler", "dinh's bulwark", "serpentine helm", "heavy ballista", "zamorakian hasta", "blessed spirit shield",
  ]],
];
/** Raid drops, rings and amulets that ask for less than level 70 and count all the same. Those in the lists above do too. */
const ALSO = new Set(["amulet of fury", "lightbearer", "ring of the gods", "treasonous ring", "tyrannical ring"]);
/** What asks for level 70 and is still left out: what Daemonheim and other places lend, bits of old versions, capes for a skill, and what the last prestige brings: that has souls instead. */
const NEVER = /katagon|gorgonite|promethium|primal|celestial|sagittarian|spiritbloom|tyrannoleather|^runic |megaleather|^ecto|stegoleather|^(catalytic|doomcore|hexhunter|grave creeper|empowered|entgallow|corpsethorn)|^(saika|maoma|koriff)'s|\((beta|basic|attuned|perfected|deadman|last man standing)\)|corrupted|blighted|d'hide|^(ancient|armadyl|bandos|guthix|saradomin|zamorak) (chaps|coif|bracers)|broken|mangled| \d+\/10|^new crystal|crystal (bow|shield|halberd) full|cape\b|^crystal (axe|pickaxe|harpoon)|^slayer's staff|^dominion /i;
const LEVEL = 70, AMMUNITION = 13, AMULET = 2, RING = 12;

const matches = (family, list) => list.some((one) => (typeof one === "string" ? one === family : one.test(family)));
/**
 * What the ring makes of an item: null when it does nothing for it, or else its `group` and `kind`. `item` is
 * { name, slot, level, bonuses, stacks }: the slot it is worn in, the highest level it asks for and its fourteen bonuses.
 */
function classify({ name, slot, level, bonuses, stacks }) {
  if (slot < 0 || slot === AMMUNITION || stacks || !bonuses?.some((bonus) => bonus > 0) || NEVER.test(name)) return null;
  const family = familyOf(name), found = BY_NAME.find(([, list]) => matches(family, list))?.[0];
  if (found === undefined && !(level >= LEVEL) && !ALSO.has(family)) return null;
  return { family, group: found ?? 0, kind: kindOf(slot, bonuses) };
}
/** Whatever it is best at. What only protects goes with melee. */
function kindOf(slot, bonuses) {
  if (slot === AMULET || slot === RING) return "jewellery";
  const melee = Math.max(bonuses[0], bonuses[1], bonuses[2], bonuses[10]), magic = Math.max(bonuses[3], bonuses[12] * 3), ranged = Math.max(bonuses[4], bonuses[11]);
  const best = Math.max(melee, magic, ranged);
  return best <= 0 || best === melee ? "melee" : best === ranged ? "ranged" : "magic";
}

/**
 * Things that stop short of the highest level there is (MOST), by family name: ["abyssal whip", 3] stops it at III.
 * One that has more than that already keeps it. Empty: everything goes to V.
 */
const CAPS = new Map([]);
/** The highest level something can be upgraded to. `family` is what `classify` answers. */
const mostFor = ({ family }) => CAPS.get(family) ?? MOST;

/** What the try from `level` to the next one takes and how often it works, or null at the top. */
function tryFor(thing, level) {
  if (level >= mostFor(thing)) return null;
  const { group, kind } = thing;
  const { tokens, shards, supplies } = GROUPS[group], { item, name, short, times } = KINDS[kind];
  return {
    chance: CHANCES[level],
    costs: [
      { id: TOKEN.item, name: TOKEN.name, short: TOKEN.short, need: tokens * TIMES[level] },
      { id: SHARD.item, name: SHARD.name, short: SHARD.short, need: shards * SHARDS[level] },
      { id: item, name, short, need: Math.ceil(SUPPLIES[level] * supplies * times) },
    ],
  };
}
/** What an upgrade adds to an item's own bonuses. What counts against its wearer stays as it is. */
const extra = (bonuses, level) => bonuses.map((bonus) => (bonus > 0 ? bonus * PER_LEVEL * level : 0));
/** Worn totals are whole numbers, but for magic damage, which has tenths. */
const MAGIC_DAMAGE = 12;
const rounded = (bonus, at) => (at === MAGIC_DAMAGE ? Math.round(bonus * 10) / 10 : Math.round(bonus));

/** What costs less than this can't be given for tokens: anybody could buy it by the dozen. */
const LEAST = 50_000;
/** How many tokens an item brings, or 0. `price` is what the exchange asks for it. */
const paysFor = (kind, price) => (kind && price >= LEAST ? GROUPS[kind.group].pays : 0);

/** How many tokens the tries that worked have taken so far. */
const spent = (group, level) => TIMES.slice(0, level).reduce((sum, times) => sum + times * GROUPS[group].tokens, 0);
/** What the mage gives back of them when he makes something plain again. */
const BACK = 0.75;
const givesBack = ({ group }, level) => Math.floor(spent(group, level) * BACK);
/** The level something keeps when it turns into something of another group: never worth more tokens than went into it. */
function carried(level, from, to) {
  if (from === to) return level;
  let kept = level;
  while (kept > 0 && spent(to, kept) > spent(from, level)) kept--;
  return kept;
}
/** Whether an item called `now` can be what one called `before` turned into. */
function related(before, now) {
  const a = familyOf(before), b = familyOf(now);
  return a === b || GROWN.some(([one, other]) => (one === a && other === b) || (one === b && other === a));
}

/** The bosses that always have a shard, and those that have three. Any other has one in a third of its kills. */
const HARDER = new Set(["Abyssal Sire", "Alchemical Hydra", "Araxxor", "Callisto", "Cerberus", "Commander Zilyana", "Corporeal Beast", "Duke Sucellus", "General Graardor", "K'ril Tsutsaroth", "Kree'Arra", "Phantom Muspah", "The Gauntlet", "The Leviathan", "The Whisperer", "Tombs of Amascut: Entry Mode", "Theatre of Blood: Entry Mode", "TzTok-Jad", "Vardorvis", "Venenatis", "Vet'ion", "Vorkath", "Zulrah"]);
const HARDEST = new Set([
  "Chambers of Xeric", "Chambers of Xeric: Challenge Mode", "Theatre of Blood", "Theatre of Blood: Hard Mode", "Tombs of Amascut", "Tombs of Amascut: Expert Mode", "The Corrupted Gauntlet", "The Nightmare", "Phosani's Nightmare", "Nex", "Sol Heredit", "TzKal-Zuk",
  "Duke Sucellus (Awakened)", "The Leviathan (Awakened)", "The Whisperer (Awakened)", "Vardorvis (Awakened)", "Yama", "Fractured Archive",
]);
const SOMETIMES = 1 / 3, BELOW_DAEMONHEIM = 1 / 25;
/** How many shards one kill of a boss brings, or of one below Daemonheim, which has no name here. `roll` answers a number from 0 up to 1. */
const shardsFrom = (boss, roll) => (!boss ? (roll() < BELOW_DAEMONHEIM ? 1 : 0) : HARDEST.has(boss) ? 3 : HARDER.has(boss) ? 1 : roll() < SOMETIMES ? 1 : 0);

module.exports = { TOKEN, SHARD, MOST, PER_LEVEL, NUMERALS, named, GROUPS, KINDS, HARDER, HARDEST, familyOf, classify, CAPS, mostFor, tryFor, extra, rounded, paysFor, givesBack, carried, related, shardsFrom };
