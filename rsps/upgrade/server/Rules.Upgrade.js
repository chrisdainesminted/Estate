/** What can be upgraded, what a try takes and how often it works. Nothing here touches the game, so it can be tested alone. */
const TOKEN = { item: 51024, name: "Upgrade token", short: "tokens", examine: "A stone that cracked under what was pressed into it. The rune ring at home takes these." };
const SHARD = { item: 51025, name: "Rune shard", short: "rune shards", examine: "Crystal that grew around a boss. The rune ring at home takes these." };
const MOST = 5, PER_LEVEL = 0.04;
/** One step above V, only for the weapons of raids and top bosses: it counts as two levels more, and nothing takes it back. */
const ASCENDED = MOST + 1, WORTH = 2;
/** What an ascension takes besides the supplies: one of its own for the best weapon of each raid, and one of a kind for all others. */
const CORES = {
  melee: { item: 51056, name: "Melee Core", examine: "It beats like a heart before a fight. The rune ring at home can ascend a melee weapon with it." },
  ranged: { item: 51057, name: "Ranged Core", examine: "Something in it always points away from you. The rune ring at home can ascend a ranged weapon with it." },
  magic: { item: 51058, name: "Magic Core", examine: "It hums when nobody listens. The rune ring at home can ascend a magic weapon with it." },
  twisted: { item: 51059, name: "Twisted Core", examine: "Xeric kept it closer than his bow. The rune ring at home can ascend a twisted bow with it." },
  vitur: { item: 51060, name: "Vitur Core", examine: "Still warm, and still hungry. The rune ring at home can ascend a scythe of vitur with it." },
  tumeken: { item: 51061, name: "Tumeken's Core", examine: "A bit of sun that the desert forgot. The rune ring at home can ascend Tumeken's shadow with it." },
};
/** What a perk takes: this stone, and what `PERK_TAKES` says. */
const STONE = { item: 51062, name: "Perk Stone", examine: "Whatever you ask of it, it keeps. The rune ring at home can put a perk on an ascended weapon with it." };
const OWN_CORE = { "twisted bow": "twisted", "scythe of vitur": "vitur", "tumeken's shadow": "tumeken" };
/** A staff whose best bonus is for hitting people with it. */
const STAFFS = new Set(["twinflame staff"]);

/** An item's level goes behind its name, Abyssal whip (II), until it is ascended: Ascended Zaryte Crossbow. */
const NUMERALS = ["", "I", "II", "III", "IV", "V"];
const titled = (name) => name.replace(/^ascension /i, "").replace(/(^|[\s-])(?!(?:of|the) )([a-z])/g, (_, before, letter) => before + letter.toUpperCase());
const named = (name, level) => (level > MOST ? `Ascended ${titled(name)}` : level ? `${name} (${NUMERALS[level]})` : name);
/** For I, II and so on: how often a try works in per cent, and how many times a group's own amount it takes. */
const CHANCES = [90, 75, 60, 45, 30], TIMES = [1, 2, 3, 4, 6], SHARDS = [1, 2, 3, 5, 8], SUPPLIES = [5, 10, 15, 20, 30];
/**
 * From the least to the best: `pays` for a sacrificed one, `tokens` for the first try, and how many times the shards and supplies.
 * The first is for Barrows, dragon gear and tools: half the price of the next, and it stops at III. What has more already keeps it.
 */
const GROUPS = [
  { pays: 10, tokens: 10, shards: 0.5, supplies: 0.5, most: 3 },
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
  ["dragon boots", "primordial boots"], ["dragon defender", "avernic defender"],
  ...["pickaxe", "axe", "harpoon"].map((tool) => [`dragon ${tool}`, `infernal ${tool}`]), ...["pickaxe", "axe", "felling axe", "harpoon"].map((tool) => [`dragon ${tool}`, `crystal ${tool}`]),
];

/** The tools that a level makes faster, and nothing else. */
const TOOLS = /^(dragon|infernal|crystal) (pickaxe|axe|felling axe|harpoon)$/;
const isTool = ({ family }) => TOOLS.test(family);
const BARROWS = /^(ahrim|dharok|guthan|karil|torag|verac)'s /;
/** Dragon weapons and armour that ask for level 60: not the gloves from a quest, nor the wand for hunting dragons. */
const DRAGON = /^dragon (?!hunter )/, DRAGON_LEVEL = 60;

/** Groups by name. What isn't here and counts is in the second. */
const BY_NAME = [
  [5, ["twisted bow", "scythe of vitur", "tumeken's shadow", /^(solgrim|skarn)'s/]],
  [4, [/^torva/, /^inquisitor's/, /^oathplate/, "kodai wand", "elysian spirit shield", "zaryte crossbow", "soulreaper axe", "ascension crossbows", "avernic treads", "confliction gauntlets", "necklace of rupture", "amulet of rancour", "obligator"]],
  [3, [
    /^masori (mask|body|chaps)/, /^justiciar/, /^ancestral/, /^virtus/, /^chaotic /, /^(eagle-eye|farseer) kiteshield/, /^(ultor|venator|magus|bellator) ring/, "osmumten's fang", "ghrazi rapier", "dragon hunter lance", "dragon hunter crossbow",
    "zaryte vambraces", "venator bow", "elder maul", "arcane spirit shield", "spectral spirit shield", "sanguinesti staff", "eye of ayak", "voidwaker", "nightmare staff", "noxious halberd", "bow of faerdhinen", "blade of saeldor",
    "avernic defender", "elidinis' ward", "ferocious gloves", "crimson kisten", "zorya's tome", "tonalztics of ralos", "arclight", "scorching bow", "purging staff", "dizana's quiver", "twinflame staff",
  ]],
  [2, [
    /godsword$/, /^armadyl (helmet|chestplate|chainskirt|crossbow)$/, /^bandos (chestplate|tassets|boots)$/, /^(statius|vesta|morrigan|zuriel)'s/, /^(blood|blue|eclipse) moon/, /^(berserker|archers|seers|warrior) ring/, /^crystal (helm|body|legs)/, "dragon claws", "burning claws", "dragon warhammer", "amulet of torture",
    "necklace of anguish", "tormented bracelet", "occult necklace", "ring of suffering", "brimstone ring", "primordial boots", "pegasian boots", "eternal boots", "webweaver bow", "ursine chainmace", "accursed sceptre", "toxic blowpipe", "trident",
    "staff of the dead", "abyssal bludgeon", "dragonfire shield", "dragonfire ward", "ancient wyvern shield", "twisted buckler", "dinh's bulwark", "serpentine helm", "heavy ballista", "zamorakian hasta", "blessed spirit shield",
  ]],
];
/** Raid drops, rings and amulets that ask for less than level 70 and count all the same. Those in the lists above do too. */
const ALSO = new Set(["amulet of fury", "lightbearer", "ring of the gods", "treasonous ring", "tyrannical ring"]);
/** What asks for level 70 and is still left out: what Daemonheim and other places lend, bits of old versions, capes for a skill, and what the last prestige brings: that has souls instead. */
const NEVER = /katagon|gorgonite|promethium|primal|celestial|sagittarian|spiritbloom|tyrannoleather|^runic |megaleather|^ecto|stegoleather|^(catalytic|doomcore|hexhunter|grave creeper|empowered|entgallow|corpsethorn)|^(saika|maoma|koriff)'s|\((beta|basic|attuned|perfected|deadman|last man standing)\)|corrupted|blighted|d'hide|^(ancient|armadyl|bandos|guthix|saradomin|zamorak) (chaps|coif|bracers)|broken|mangled| \d+\/10|^new crystal|crystal (bow|shield|halberd) full|cape\b|^slayer's staff|^dominion /i;
/** What a minigame lends for a while has the name of the real thing, but a price of next to nothing. */
const LENT = 100;
const LEVEL = 70, WEAPON = 3, AMMUNITION = 13, AMULET = 2, RING = 12;
/** The first group whose weapons can be ascended. */
const RISES = 3;
/** Those of them that no raid or boss has: they can't. */
const NO_BOSS = /^(chaotic |arclight|scorching bow|purging staff)/;

const matches = (family, list) => list.some((one) => (typeof one === "string" ? one === family : one.test(family)));
/**
 * What the ring makes of an item: null when it does nothing for it, or else its `group` and `kind`, and the `core` that ascends it, if one does. `item` is
 * { name, slot, level, bonuses, stacks, price }: the slot it is worn in, the highest level it asks for, its fourteen bonuses and what it is worth.
 */
function classify({ name, slot, level, bonuses, stacks, price }) {
  if (slot < 0 || slot === AMMUNITION || stacks || !bonuses?.some((bonus) => bonus > 0) || NEVER.test(name)) return null;
  const family = familyOf(name), found = BY_NAME.find(([, list]) => matches(family, list))?.[0];
  const least = found === undefined && (TOOLS.test(family) || BARROWS.test(family) || (DRAGON.test(family) && level >= DRAGON_LEVEL));
  if (least ? price <= LENT : found === undefined && !(level >= LEVEL) && !ALSO.has(family)) return null;
  const kind = kindOf(slot, bonuses);
  return { family, group: least ? 0 : found ?? 1, kind, ...(slot === WEAPON && found >= RISES && !NO_BOSS.test(family) && { core: OWN_CORE[family] ?? (STAFFS.has(family) ? "magic" : kind) }) };
}
/** Whatever it is best at. What only protects goes with melee. */
function kindOf(slot, bonuses) {
  if (slot === AMULET || slot === RING) return "jewellery";
  const melee = Math.max(bonuses[0], bonuses[1], bonuses[2], bonuses[10]), magic = Math.max(bonuses[3], bonuses[12] * 3), ranged = Math.max(bonuses[4], bonuses[11]);
  const best = Math.max(melee, magic, ranged);
  return best <= 0 || best === melee ? "melee" : best === ranged ? "ranged" : "magic";
}

/** The highest level something can be upgraded to. One that has more already keeps it. */
const mostFor = ({ group }) => GROUPS[group].most ?? MOST;

/** What the try from `level` to the next one takes and how often it works, or null at the top. */
function tryFor(thing, level) {
  if (level >= mostFor(thing)) return null;
  const { group, kind } = thing;
  const { tokens, shards, supplies } = GROUPS[group], { item, name, short, times } = KINDS[kind];
  return {
    chance: CHANCES[level],
    costs: [
      { id: TOKEN.item, name: TOKEN.name, short: TOKEN.short, need: tokens * TIMES[level] },
      { id: SHARD.item, name: SHARD.name, short: SHARD.short, need: Math.ceil(shards * SHARDS[level]) },
      { id: item, name, short, need: Math.ceil(SUPPLIES[level] * supplies * times) },
    ],
  };
}
/** What it takes to ascend something, or null for what can't be yet or ever: its core, and what the try for V took. It always works. */
function ascensionOf(thing, level) {
  if (!thing.core || level !== MOST) return null;
  const { item, name } = CORES[thing.core];
  return [{ id: item, name, short: name, need: 1 }, ...tryFor(thing, MOST - 1).costs];
}
/** What an upgrade adds to an item's own bonuses. What counts against its wearer stays as it is. */
const extra = (bonuses, level) => bonuses.map((bonus) => (bonus > 0 ? bonus * PER_LEVEL * (level > MOST ? MOST + WORTH : level) : 0));
/** Worn totals are whole numbers, but for magic damage, which has tenths. */
const MAGIC_DAMAGE = 12;
const rounded = (bonus, at) => (at === MAGIC_DAMAGE ? Math.round(bonus * 10) / 10 : Math.round(bonus));

/** An ascended weapon has room for two perks: small bonuses that stay forever, and never the same twice. What they add goes to these places among the fourteen bonuses. */
const PLACES = 2, PERK_TAKES = { stones: 1, shards: 20, charms: 100, tokens: 20_000 };
const perk = (key, name, gives, by, ...at) => ({ key, name, gives, by, at });
const SAME = [perk("defence", "Defence", "+15 to all five defences", 15, 5, 6, 7, 8, 9), perk("prayer", "Prayer", "+3 prayer bonus", 3, 13)];
const PERKS = {
  melee: [perk("accuracy", "Accuracy", "+10 stab, slash and crush attack", 10, 0, 1, 2), perk("power", "Strength", "+6 strength bonus", 6, 10), ...SAME],
  ranged: [perk("accuracy", "Accuracy", "+10 ranged attack", 10, 4), perk("power", "Ranged Strength", "+4 ranged strength", 4, 11), ...SAME],
  magic: [perk("accuracy", "Accuracy", "+10 magic attack", 10, 3), perk("power", "Magic Damage", "+2% magic damage", 2, MAGIC_DAMAGE), ...SAME],
};
const OWN_STYLE = { twisted: "ranged", vitur: "melee", tumeken: "magic" };
/** Which of the three lists of perks a weapon has, by its core. */
const styleOf = (thing) => (thing?.core ? OWN_STYLE[thing.core] ?? thing.core : null);
/** An item keeps its perks as words: "accuracy,prayer". */
function perksIn(words, style) {
  const keys = new Set(String(words ?? "").split(","));
  return [...keys].flatMap((key) => (PERKS[style] ?? []).filter((one) => one.key === key)).slice(0, PLACES);
}
/** What perks add to the fourteen bonuses. */
const flat = (perks) => Array.from({ length: 14 }, (_, at) => perks.reduce((sum, one) => sum + (one.at.includes(at) ? one.by : 0), 0));

/** How many times as fast a tool is with a level: 5% for each. */
const FASTER = 0.05;
const speedOf = (level) => 1 + FASTER * level;
/** A tool that needs `ticks` for a try, and by `chance` one less: how large that chance is for so many `times` as many tries. */
const sooner = (ticks, chance, times) => ticks - (ticks - chance) / times;

/** What costs less than this can't be given for tokens: anybody could buy it by the dozen. */
const LEAST = 50_000;
/** How many tokens an item brings, or 0. `price` is what the exchange asks for it. Dragon gear and tools bring none: shops sell some of it for coins. */
const paysFor = (kind, price) => (kind && price >= LEAST && (kind.group || BARROWS.test(kind.family)) ? GROUPS[kind.group].pays : 0);

/** How many tokens the tries that worked have taken so far. */
const spent = (group, level) => TIMES.slice(0, level).reduce((sum, times) => sum + times * GROUPS[group].tokens, 0);
/** What the mage gives back of them when he makes something plain again. */
const BACK = 0.75;
/** Barrows above III was upgraded when it still cost what the next group does. */
const givesBack = ({ group }, level) => Math.floor(spent(level > mostFor({ group }) ? group + 1 : group, level) * BACK);
/** The level something keeps when it turns into something of another group: never worth more tokens than went into it, nor above its highest. */
function carried(level, from, to) {
  if (from === to) return level;
  level = Math.min(level, MOST);
  let kept = Math.min(level, mostFor({ group: to }));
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

/** The raids and top bosses that have a core: how often one of the three kinds, and which of its own a raid has besides, by OWN. */
const FROM_RAID = 1 / 50, FROM_TOP = 1 / 150, OWN = 1 / 100, STONE_RAID = 1 / 40, STONE_TOP = 1 / 120, SHARED = ["melee", "ranged", "magic"];
const FROM = new Map([
  ...[["Chambers of Xeric", "twisted"], ["Chambers of Xeric: Challenge Mode", "twisted"], ["Theatre of Blood", "vitur"], ["Theatre of Blood: Hard Mode", "vitur"], ["Tombs of Amascut", "tumeken"], ["Tombs of Amascut: Expert Mode", "tumeken"], ["Fractured Archive"]].map(([boss, own]) => [boss, { shared: FROM_RAID, own, stone: STONE_RAID }]),
  ...["Nex", "The Nightmare", "Phosani's Nightmare", "Yama", "Sol Heredit"].map((boss) => [boss, { shared: FROM_TOP, stone: STONE_TOP }]),
]);
/** Which core a kill brings, or null. One roll decides, so never two. */
function coreFrom(boss, roll) {
  const from = FROM.get(boss);
  if (!from) return null;
  const { shared, own } = from, at = roll();
  if (at < shared) return SHARED[Math.floor((at / shared) * SHARED.length)];
  return own && at < shared + OWN ? own : null;
}

/** Whether a kill brings a perk stone: a roll of its own. */
const stoneFrom = (boss, roll) => FROM.has(boss) && roll() < FROM.get(boss).stone;

module.exports = { TOKEN, SHARD, CORES, STONE, PLACES, PERK_TAKES, PERKS, styleOf, perksIn, flat, MOST, ASCENDED, PER_LEVEL, NUMERALS, named, GROUPS, KINDS, HARDER, HARDEST, familyOf, classify, isTool, mostFor, tryFor, ascensionOf, extra, rounded, speedOf, sooner, paysFor, givesBack, carried, related, shardsFrom, coreFrom, stoneFrom };
