/**
 * What a dungeon weapon or piece of armour does, worked out from its name. The 2010 files hold how
 * things look and the level they need, but no bonuses, so those follow one rule here: a tier's
 * level decides how good it is, and the kind of thing decides at what.
 *
 * The installer writes the bonuses into the store; the server sets levels and fighting styles.
 */
/** The level each of the eleven tiers asks for. */
const TIER_LEVELS = [1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 99];
const METALS = ["Novite", "Bathus", "Marmaros", "Kratonite", "Fractite", "Zephyrium", "Argonite", "Katagon", "Gorgonite", "Promethium", "Primal"];
const WOODS = ["Tangle gum", "Seeping elm", "Blood spindle", "Utuku", "Spinebeam", "Bovistrangler", "Thigat", "Corpsethorn", "Entgallow", "Grave creeper", "Sagittarian"];
const CLOTHS = ["Salve", "Wildercress", "Blightleaf", "Roseblood", "Bryll", "Duskweed", "Soulbell", "Ecto", "Runic", "Spiritbloom", "Celestial"];
const LEATHERS = ["Protoleather", "Subleather", "Paraleather", "Archleather", "Dromoleather", "Spinoleather", "Gallileather", "Stegoleather", "Megaleather", "Tyrannoleather", "Sagittarian"];

/** Where things are worn; hiding arms, hair or a jaw counts as a slot too. */
const HAT = 0, CAPE = 1, NECK = 2, HAND = 3, BODY = 4, SHIELD = 5, NO_ARMS = 6, LEGS = 7, NO_HAIR = 8, GLOVES = 9, FEET = 10, NO_JAW = 11, RING = 12, QUIVER = 13;
/** The store's numbers for each bonus. */
const STAT = {
  stab: 0, slash: 1, crush: 2, magic: 3, range: 4, noStab: 5, noSlash: 6, noCrush: 7, noMagic: 8, noRange: 9,
  strength: 10, prayer: 11, reach: 13, speed: 14, arrow: 189, spell: 299,
};

/** One-handed accuracy for a level. */
const accuracy = (level) => 6 + 1.2 * level;
const melee = (style, weapon, speed, sharpness = 1, force = 1, twoHands = false) => ({
  weapon, worn: twoHands ? [HAND, SHIELD] : [HAND], skill: "ATTACK",
  stats: (level) => ({ [style]: accuracy(level) * sharpness, strength: accuracy(level) * force, speed }),
});
const bow = (weapon, speed, reach, aim) => ({ weapon, worn: [HAND, SHIELD], skill: "RANGED", stats: (level) => ({ range: 8 + aim * level, speed, reach }) });
/** Armour: `share` of a full body's protection. */
const plate = (worn, share) => ({
  worn, skill: "DEFENCE",
  stats: (level) => {
    const guard = (8 + 1.2 * level) * share;
    return { noStab: guard, noSlash: guard * 0.98, noCrush: guard * 0.9, noRange: guard * 0.98, noMagic: -4 * share, magic: -22 * share, range: -10 * share };
  },
});
const leather = (worn, share) => ({
  worn, skill: "DEFENCE", also: "RANGED",
  stats: (level) => {
    const guard = (5 + 0.72 * level) * share;
    return { range: (4 + 0.3 * level) * share, magic: -12 * share, noStab: guard * 0.85, noSlash: guard * 0.75, noCrush: guard * 0.95, noMagic: guard * 1.1, noRange: guard };
  },
});
const cloth = (worn, share) => ({
  worn, skill: "DEFENCE", also: "MAGIC",
  stats: (level) => {
    const guard = (3 + 0.5 * level) * share;
    return { magic: (4 + 0.36 * level) * share, noStab: guard * 0.6, noSlash: guard * 0.6, noCrush: guard * 0.7, noMagic: (4 + 0.5 * level) * share };
  },
});
const staff = (magic, spell = 0) => ({ weapon: "STAFF", worn: [HAND], skill: "MAGIC", stats: (level) => ({ magic: 4 + 0.3 * level + magic, crush: 4 + 0.4 * level, strength: 4 + 0.4 * level, noMagic: 4 + 0.3 * level, spell, speed: 5, reach: 1 }) });

/** The ways a name can end, longest first where one ends in another. */
const KINDS = [
  [METALS, {
    battleaxe: melee("slash", "BATTLEAXE", 6, 1, 1.35), longsword: melee("slash", "LONGSWORD", 5, 1.02, 1.14), rapier: melee("stab", "SWORD", 4, 1, 1),
    dagger: melee("stab", "DAGGER", 4, 0.72, 0.7), warhammer: melee("crush", "WARHAMMER", 6, 1, 1.38), maul: melee("crush", "MAUL", 7, 1.5, 1.8, true),
    "2h sword": melee("slash", "TWO_HANDED_SWORD", 7, 1.5, 1.78, true), spear: melee("stab", "SPEAR", 5, 1.2, 1.24, true),
    hatchet: melee("slash", "BATTLEAXE", 5, 0.7, 0.75), pickaxe: melee("stab", "PICKAXE", 5, 0.7, 0.72),
    "full helm": plate([HAT, NO_HAIR, NO_JAW], 0.36), platebody: plate([BODY, NO_ARMS], 1), chainbody: plate([BODY], 0.8), platelegs: plate([LEGS], 0.62),
    plateskirt: plate([LEGS], 0.62), kiteshield: plate([SHIELD], 0.58), gauntlets: plate([GLOVES], 0.12), boots: plate([FEET], 0.14),
    arrows: { worn: [QUIVER], skill: "RANGED", stats: (level) => ({ arrow: 5 + level }) },
  }],
  [WOODS, {
    shortbow: bow("SHORTBOW", 4, 7, 1), longbow: bow("LONGBOW", 6, 9, 1.25), staff: { ...staff(0), anyone: true },
    arrows: { worn: [QUIVER], skill: "RANGED", stats: (level) => ({ arrow: 5 + level }) },
  }],
  [LEATHERS, {
    coif: leather([HAT, NO_HAIR], 0.36), body: leather([BODY, NO_ARMS], 1), chaps: leather([LEGS], 0.62), vambraces: leather([GLOVES], 0.3), boots: leather([FEET], 0.14),
  }],
  [CLOTHS, {
    hood: cloth([HAT, NO_HAIR], 0.36), "robe top": cloth([BODY, NO_ARMS], 1), "robe bottom": cloth([LEGS], 0.7), gloves: cloth([GLOVES], 0.25), shoes: cloth([FEET], 0.2),
  }],
];

const flat = (weapon, worn, needs, stats) => ({ weapon, worn, needs, stats });
const worn = (slot, needs, stats) => flat(null, Array.isArray(slot) ? slot : [slot], needs, stats);
const amulet = (level, stats) => worn(NECK, {}, stats);
const chaotic = (kind, name) => {
  const of = KINDS[0][1][kind];
  return (level, tokens) => flat(of.weapon, of.worn, { [of.skill]: level, DUNGEONEERING: tokens }, of.stats(name === "Chaotic" ? 82 : 47));
};
const book = (level, magic) => worn(SHIELD, { MAGIC: level }, { magic, noMagic: magic });

/** Things whose name says nothing about a tier. */
const SPECIAL = {
  "Water staff": () => rune(1, 0, 0), "Earth staff": () => rune(10, 1, 0), "Fire staff": () => rune(20, 1, 0), "Air staff": () => rune(30, 2, 0), "Catalytic staff": () => rune(40, 3, 0), "Catalytic warstaff": () => rune(99, 10, 150),
  "Empowered water staff": () => rune(50, 5, 50), "Empowered earth staff": () => rune(60, 6, 70), "Empowered fire staff": () => rune(70, 7, 90),
  "Empowered air staff": () => rune(80, 8, 110), "Empowered catalytic staff": () => rune(90, 9, 130), "Celestial catalytic staff": () => rune(99, 10, 150),
  "Doomcore staff": () => rune(83, 8, 120), "Magical blastbox": () => rune(30, 6, 80), "Celestial surgebox": () => rune(70, 12, 140),
  "Hexhunter bow": () => flat("SHORTBOW", [HAND, SHIELD], { RANGED: 98 }, { range: 112, speed: 5, reach: 9 }),
  "Flameburst defender": () => flat(null, [SHIELD], { DEFENCE: 33 }, { stab: 12, slash: 12, crush: 12, strength: 6, noStab: 16, noSlash: 16, noCrush: 16 }),
  "Frostbite dagger": () => flat("DAGGER", [HAND], { ATTACK: 36 }, { stab: 44, strength: 42, speed: 4 }),
  "Hailstorm dagger": () => flat("DAGGER", [HAND], { ATTACK: 68 }, { stab: 78, strength: 74, speed: 4 }),
  "Anti-dragon shield": () => worn(SHIELD, {}, { noStab: 7, noSlash: 9, noCrush: 8, noMagic: 2, noRange: 8 }),
  "Shadow silk hood": () => worn([HAT, NO_HAIR], { DEFENCE: 45 }, { noStab: 14, noSlash: 14, noCrush: 14, noRange: 14, magic: 4 }),
  "Absorption boots": () => worn(FEET, { RANGED: 57 }, { noStab: 8, noSlash: 8, noCrush: 8, noMagic: 8, noRange: 8 }),
  "Grounding boots": () => worn(FEET, { RANGED: 57 }, { noStab: 11, noSlash: 11, noCrush: 11, noMagic: 11, noRange: 11 }),
  "Protector's ward": () => worn(SHIELD, { DEFENCE: 65 }, { noStab: 40, noSlash: 40, noCrush: 40, noMagic: 20, noRange: 40 }),
  "Guardian's ward": () => worn(SHIELD, { DEFENCE: 94 }, { noStab: 52, noSlash: 52, noCrush: 52, noMagic: 28, noRange: 52 }),
  "Seeker's charm": () => worn(NECK, {}, { magic: 12, noMagic: 10 }), "Blood necklace": () => worn(NECK, {}, { strength: 8, stab: 8, slash: 8, crush: 8, range: 8, magic: 8 }),
  "Twisted bird skull necklace": () => worn(NECK, { PRAYER: 30, DUNGEONEERING: 30 }, { prayer: 3 }), "Split dragontooth necklace": () => worn(NECK, { PRAYER: 60, DUNGEONEERING: 60 }, { prayer: 4 }),
  "Demon horn necklace": () => worn(NECK, { PRAYER: 90, DUNGEONEERING: 90 }, { prayer: 5 }),
  "Silver precision bracelet": () => worn(GLOVES, { DEFENCE: 15 }, { range: 5 }), "Golden precision bracelet": () => worn(GLOVES, { DEFENCE: 45 }, { range: 10 }),
  "Sunstriker boots": () => worn(FEET, { DEFENCE: 21 }, { range: 5 }), "Marksman boots": () => worn(FEET, { DEFENCE: 48 }, { range: 9 }),
  "Incantor's boots": () => worn(FEET, { DEFENCE: 28 }, { magic: 5 }), "Sorcerer's boots": () => worn(FEET, { DEFENCE: 54 }, { magic: 9 }),
  "Sapphire amulet": () => amulet(1, { magic: 6, noMagic: 6 }), "Emerald amulet": () => amulet(1, { noStab: 8, noSlash: 8, noCrush: 8, noRange: 8 }),
  "Ruby amulet": () => amulet(1, { strength: 9 }), "Diamond amulet": () => amulet(1, { stab: 9, slash: 9, crush: 9, range: 9, magic: 9, strength: 7 }),
  "Ring of kinship": () => worn(RING, {}, {}), "Dungeoneering cape": () => worn(CAPE, { DUNGEONEERING: 99 }, guard(9)), "Dungeoneering cape (t)": () => worn(CAPE, { DUNGEONEERING: 99 }, guard(9)),
  "Dungeoneering hood": () => worn([HAT, NO_HAIR], { DUNGEONEERING: 99 }, {}), "Dungeoneering master cape": () => worn(CAPE, { DUNGEONEERING: 120 }, guard(12)),
  "Summoning cape": () => worn(CAPE, { SUMMONING: 99 }, guard(9)), "Summoning cape (t)": () => worn(CAPE, { SUMMONING: 99 }, guard(9)), "Summoning hood": () => worn([HAT, NO_HAIR], { SUMMONING: 99 }, {}),
  // The rewards, for use anywhere in the world.
  "Chaotic rapier": () => chaotic("rapier", "Chaotic")(80, 80), "Chaotic longsword": () => chaotic("longsword", "Chaotic")(80, 80), "Chaotic maul": () => chaotic("maul", "Chaotic")(80, 80),
  "Chaotic staff": () => ({ ...rune(80, 15, 20), needs: { MAGIC: 80, DUNGEONEERING: 80 } }),
  "Chaotic crossbow": () => flat("CROSSBOW", [HAND], { RANGED: 80, DUNGEONEERING: 80 }, { range: 104, speed: 6, reach: 7 }),
  "Chaotic kiteshield": () => worn(SHIELD, { DEFENCE: 80, DUNGEONEERING: 80 }, { noStab: 63, noSlash: 65, noCrush: 61, noMagic: -4, noRange: 63, strength: 6, magic: -8, range: -4 }),
  "Eagle-eye kiteshield": () => worn(SHIELD, { DEFENCE: 80, DUNGEONEERING: 80 }, { range: 14, noStab: 45, noSlash: 47, noCrush: 43, noMagic: 45, noRange: 49, arrow: 4 }),
  "Farseer kiteshield": () => worn(SHIELD, { DEFENCE: 80, DUNGEONEERING: 80 }, { magic: 20, noStab: 45, noSlash: 47, noCrush: 43, noMagic: 45, noRange: 49, spell: 20 }),
  "Gravite rapier": () => chaotic("rapier", "Gravite")(45, 45), "Gravite longsword": () => chaotic("longsword", "Gravite")(45, 45), "Gravite 2h sword": () => chaotic("2h sword", "Gravite")(45, 45),
  "Gravite staff": () => ({ ...rune(45, 10, 10), needs: { MAGIC: 45, DUNGEONEERING: 45 } }),
  "Gravite shortbow": () => flat("SHORTBOW", [HAND, SHIELD], { RANGED: 45, DUNGEONEERING: 45 }, { range: 59, speed: 4, reach: 7 }),
  "Law staff": () => ({ ...rune(45, 7, 0), needs: { MAGIC: 45, DUNGEONEERING: 45 } }), "Nature staff": () => ({ ...rune(53, 8, 0), needs: { MAGIC: 53, DUNGEONEERING: 53 } }),
  "Tome of frost": () => book(48, 10), "Mercenary's gloves": () => worn(GLOVES, { RANGED: 73, DUNGEONEERING: 73 }, { range: 13, arrow: 2 }),
  "Arcane pulse necklace": () => worn(NECK, { MAGIC: 30, DUNGEONEERING: 30 }, { magic: 6, spell: 50 }), "Arcane blast necklace": () => worn(NECK, { MAGIC: 50, DUNGEONEERING: 50 }, { magic: 9, spell: 70 }),
  "Arcane stream necklace": () => worn(NECK, { MAGIC: 70, DUNGEONEERING: 70 }, { magic: 13, spell: 100 }),
  "Ring of vigour": () => worn(RING, { ATTACK: 62, DUNGEONEERING: 62 }, {}), "Anti-poison totem": () => worn(SHIELD, { HERBLORE: 70, DUNGEONEERING: 60 }, { noMagic: 8 }),
  "Maple longbow (sighted)": () => flat("LONGBOW", [HAND, SHIELD], { RANGED: 30, DUNGEONEERING: 45 }, { range: 34, speed: 6, reach: 9 }),
  "Magic longbow (sighted)": () => flat("LONGBOW", [HAND, SHIELD], { RANGED: 55, DUNGEONEERING: 45 }, { range: 74, speed: 6, reach: 9 }),
};
function rune(level, magic, spell) { return { ...staff(magic, spell), needs: { MAGIC: level }, stats: staff(magic, spell).stats(level) }; }
function guard(by) { return { noStab: by, noSlash: by, noCrush: by, noMagic: by, noRange: by }; }

/** The name without "(b)", "(p++)" and the like, and with the odd ones put right. */
const plain = (name) => name.trim().replace(/( \((b|p\+*|broken)\))+$/, "")
  .replace(/^Ectohood/, "Ecto hood").replace(/^Ectorobe/, "Ecto robe").replace(/^Ectogloves/, "Ecto gloves").replace(/^Ectoshoes/, "Ecto shoes")
  .replace(/^Galleather/, "Gallileather");

/**
 * What a named thing does, or null if it isn't worn:
 * { tier, kind, worn, weapon, needs: { SKILL: level }, stats: { stab: 7, ... } }
 */
function gear(name) {
  const base = plain(name);
  if (SPECIAL[base]) return { tier: null, kind: base, ...SPECIAL[base]() };
  for (const [tiers, kinds] of KINDS) {
    const tier = tiers.findIndex((word) => base.startsWith(`${word} `));
    const kind = tier >= 0 ? base.slice(tiers[tier].length + 1) : null;
    if (!kinds[kind]) continue;
    const { worn, weapon = null, skill, also, anyone, stats } = kinds[kind];
    const level = TIER_LEVELS[tier];
    return { tier, kind, worn, weapon, needs: { [skill]: anyone ? 1 : level, ...(also ? { [also]: level } : {}) }, stats: stats(level) };
  }
  return null;
}

/** The bonuses as the store wants them, or null. */
function storeStats(found) {
  if (!found) return null;
  const out = {};
  for (const [stat, value] of Object.entries(found.stats)) if (Math.round(value)) out[STAT[stat]] = Math.round(value);
  return out;
}

module.exports = { TIER_LEVELS, METALS, WOODS, CLOTHS, LEATHERS, STAT, gear, storeStats, plain };
