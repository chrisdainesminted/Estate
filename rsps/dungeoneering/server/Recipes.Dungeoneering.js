/**
 * Everything that can be made on a floor: what goes in, the tool, the level and the experience.
 * Item numbers are the 2010 ones, and so are the levels and experience. A recipe is
 * { skill, id, amount, level, xp, uses: [[id, amount]], tool, also }.
 */
const Goods = require("./Goods.Dungeoneering");

const { GEAR, TOOLS, RUNES, STAFFS, EMPOWERED } = Goods;
const TIERS = Array.from({ length: 10 }, (_, tier) => tier);
/** Every tier starts ten levels above the last, and `offset` tells its things apart; the first starts at 1. */
const at = (tier, offset = 0) => Math.max(1, tier * 10 + offset);
const recipe = (skill, id, level, xp, uses, more = {}) => ({ skill, id, amount: 1, level, xp, uses, ...more });

// ---- metal ----

const SMELT_XP = [7, 13, 19, 25, 32, 38, 44, 51, 57, 63];
const smelt = TIERS.map((tier) => recipe("SMITHING", Goods.bar(tier), at(tier), SMELT_XP[tier], [[Goods.ore(tier), 1]]));

/** What a bar becomes: [bars, levels above the tier's first, experience on top of the metal's own]. */
const FORGED = {
  weapons: {
    dagger: [1, 0, 0], hatchet: [1, 2, 1], pickaxe: [1, 2, 1], rapier: [2, 3, 3], warhammer: [2, 3, 3], longsword: [2, 4, 4], battleaxe: [2, 5, 5],
    spear: [4, 7, 14], greatsword: [4, 8, 16], maul: [4, 8, 16], arrowheads: [1, 0, 0],
  },
  armour: { gauntlets: [1, 1, 0], boots: [1, 1, 0], helm: [2, 5, 5], chainbody: [3, 6, 9], kiteshield: [3, 6, 9], platelegs: [3, 7, 10], plateskirt: [3, 7, 10], platebody: [5, 9, 22] },
};
const ARROWHEADS = (tier) => 17885 + 5 * tier;
/** tier -> { weapons, armour }: recipes by the bar they take. */
const smith = TIERS.map((tier) => Object.fromEntries(Object.entries(FORGED).map(([group, things]) => [group, Object.entries(things).map(([kind, [bars, offset, extra]]) => (
  recipe("SMITHING", kind === "arrowheads" ? ARROWHEADS(tier) : GEAR[kind](tier), at(tier, offset), bars * (10 + 9 * tier) + extra, [[Goods.bar(tier), bars]], { tool: TOOLS.hammer, amount: kind === "arrowheads" ? 20 : 1 })
))])));

// ---- cloth and leather ----

const SPIN_XP = [2, 3, 3, 4, 5, 6, 7, 9, 10, 12];
const spin = TIERS.map((tier) => recipe("CRAFTING", Goods.cloth(tier), at(tier), SPIN_XP[tier], [[Goods.textile(tier), 1]]));

/** [pieces, levels above the tier's first, experience at the first tier, and what each tier adds]. */
const SEWN = { gloves: [1, 0, 12, 8.55], shoes: [1, 2, 14, 8.5], hood: [2, 4, 31, 17], robeBottom: [3, 6, 52, 25.55], robeTop: [5, 8, 96, 42.55] };
const STITCHED = { vambraces: [1, 1, 13, 8.5], leatherBoots: [1, 3, 14, 8.55], coif: [2, 5, 33, 17], chaps: [3, 7, 54, 25.55], leatherBody: [5, 9, 99, 42.55] };
const sewing = (kinds, from) => TIERS.map((tier) => Object.entries(kinds).map(([kind, [pieces, offset, first, step]]) => (
  recipe("CRAFTING", GEAR[kind](tier), at(tier, offset), Math.round(first + step * tier), [[from(tier), pieces], [TOOLS.thread, 1]], { tool: TOOLS.needle }))));
const sew = sewing(SEWN, Goods.cloth), stitch = sewing(STITCHED, Goods.hide);

// ---- wood ----

const SHORTBOW_XP = [5, 9, 15, 23, 33, 45, 59, 75, 93, 113], LONGBOW_XP = [5, 10, 17, 26, 37, 51, 67, 86, 106, 129];
const STAFF_XP = [9, 16, 27, 41, 59, 81, 106, 135, 167, 203], TRAP_XP = [12, 21, 36, 55, 79, 108, 141, 180, 223, 271];
const UNSTRUNG = { shortbow: (tier) => 17702 + 2 * tier, longbow: (tier) => 17722 + 2 * tier };
const PLAIN_STAFF = (tier) => 16977 + 2 * tier, TRAP = (tier) => 17756 + 2 * tier;
const carve = TIERS.map((tier) => {
  const from = [[Goods.branch(tier), 1]], tool = { tool: TOOLS.knife };
  return [
    recipe("FLETCHING", TOOLS.shaft, 1, 5, from, { ...tool, amount: 15 }),
    recipe("FLETCHING", UNSTRUNG.shortbow(tier), at(tier, 1), SHORTBOW_XP[tier], from, tool), recipe("FLETCHING", UNSTRUNG.longbow(tier), at(tier, 6), LONGBOW_XP[tier], from, tool),
    recipe("FLETCHING", TRAP(tier), at(tier, 3), TRAP_XP[tier], from, tool), recipe("FLETCHING", PLAIN_STAFF(tier), at(tier, 8), STAFF_XP[tier], from, tool),
  ];
});
const ARROW_LEVELS = [1, 11, 22, 33, 44, 55, 66, 77, 88, 99], ARROW_XP = [1, 2, 5, 7, 10, 12, 15, 17, 20, 22];
/** Two things in the pack that go together. `loose`: a part of the batch will do. */
const joined = [
  recipe("FLETCHING", TOOLS.headless, 1, 15, [[TOOLS.shaft, 15], [TOOLS.feather, 15]], { amount: 15, loose: true }),
  ...TIERS.map((tier) => recipe("FLETCHING", Goods.arrows(tier), ARROW_LEVELS[tier], ARROW_XP[tier] * 15, [[TOOLS.headless, 15], [ARROWHEADS(tier), 15]], { amount: 15, loose: true })),
  ...TIERS.map((tier) => recipe("FLETCHING", GEAR.shortbow(tier), at(tier, 1), SHORTBOW_XP[tier], [[UNSTRUNG.shortbow(tier), 1], [TOOLS.bowstring, 1]])),
  ...TIERS.map((tier) => recipe("FLETCHING", GEAR.longbow(tier), at(tier, 6), LONGBOW_XP[tier], [[UNSTRUNG.longbow(tier), 1], [TOOLS.bowstring, 1]])),
];

// ---- potions ----

const HERB_LEVELS = [3, 4, 8, 34, 37, 41, 67, 70, 74], CLEAN_XP = [2.1, 3.2, 4, 7.2, 7.7, 8.6, 12.7, 13.1, 13.8];
const clean = HERB_LEVELS.map((level, herb) => recipe("HERBLORE", Goods.clean(herb), level, CLEAN_XP[herb], [[Goods.grimy(herb), 1]]));
const unfinished = (herb) => 17538 + 2 * herb;
const [DUST, CLAW, MOSS, WHISKEY] = [17530, 17532, 17534, 17536];
/** kind: [which of the strength's three herbs, what goes in after it, then level and experience weak, plain and strong]. */
const BREWS = {
  magic: [0, DUST, [3, 36, 69], [21, 79, 155]], ranged: [1, DUST, [5, 38, 71], [34, 83, 160]], melee: [1, CLAW, [7, 40, 73], [37, 86, 164]], defence: [2, DUST, [9, 42, 75], [41, 89, 170]],
  restore: [2, MOSS, [12, 45, 78], [47, 93, 173]], cure: [2, WHISKEY, [15, 48, 81], [53, 98, 178]], rejuvenation: [2, CLAW, [18, 51, 84], [57, 105, 189]], poison: [0, WHISKEY, [21, 54, 87], [61, 114, 205]],
  gatherer: [0, MOSS, [24, 57, 90], [65, 123, 234]], artisan: [1, MOSS, [27, 60, 93], [68, 131, 253]], naturalist: [0, CLAW, [30, 63, 96], [72, 139, 279]], survivalist: [1, WHISKEY, [33, 66, 99], [75, 147, 315]],
};
/** The weak ones have an antipoison among them, so they count on two further after it. */
const WEAK = { magic: 17556, ranged: 17558, melee: 17560, defence: 17562, restore: 17564, cure: 17568, rejuvenation: 17570, poison: 17572, gatherer: 17574, artisan: 17576, naturalist: 17578, survivalist: 17580 };
const potion = (kind, strength) => (strength === 0 ? WEAK[kind] : 17582 + 24 * (strength - 1) + 2 * Object.keys(BREWS).indexOf(kind));
const brewed = Object.entries(BREWS).flatMap(([kind, [herb, extra, levels, xps]]) => [0, 1, 2].map((strength) => (
  recipe("HERBLORE", potion(kind, strength), levels[strength], xps[strength], [[unfinished(herb + 3 * strength), 1], [extra, 1]]))));
const mixed = HERB_LEVELS.map((level, herb) => recipe("HERBLORE", unfinished(herb), level, 0, [[Goods.clean(herb), 1], [TOOLS.water, 1]]));

// ---- runes ----

/** rune: [level, experience an essence, then the levels at which an essence gives one rune more]. */
const RUNE_TABLE = {
  elemental: { air: [1, 0.1, 11, 22, 34, 44, 55, 66, 77, 88, 99], water: [5, 0.12, 19, 38, 57, 76, 95], earth: [9, 0.13, 26, 52, 78], fire: [14, 0.14, 35, 70] },
  combat: { mind: [2, 0.11, 14, 28, 42, 56, 70, 84, 98], chaos: [35, 0.17, 74], death: [65, 0.2, 74], blood: [77, 0.21] },
  other: { body: [20, 0.15, 46, 92], cosmic: [27, 0.16, 59], astral: [40, 0.174, 82], nature: [44, 0.18, 91], law: [54, 0.19] },
};
const ESSENCE_AT_ONCE = 10;
/** `more(level)` is how many runes an essence gives. The experience is ten times 2010's, for ten essence at a time. */
const imbue = Object.fromEntries(Object.entries(RUNE_TABLE).map(([group, runes]) => [group, Object.entries(runes).map(([name, [level, xp, ...steps]]) => (
  recipe("RUNECRAFTING", RUNES[name], level, Math.round(xp * 1000) / 10, [[TOOLS.essence, ESSENCE_AT_ONCE]], { amount: ESSENCE_AT_ONCE, more: (now) => 1 + steps.filter((step) => now >= step).length })))]));

const STAFF_LEVELS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 99], IMBUE_XP = [5.5, 12, 20.5, 29, 39.5, 51, 63.5, 76, 90.5, 106];
const IMBUED = [...["water", "earth", "fire", "air"].map((name) => STAFFS[name]), 17013, ...["water", "earth", "fire", "air"].map((name) => EMPOWERED[name]), 17015];
/** `plain`: any of these wooden staffs will do. */
const imbueStaff = IMBUED.map((id, index) => recipe("RUNECRAFTING", id, STAFF_LEVELS[index], IMBUE_XP[index], [], { also: "MAGIC", plain: TIERS.slice(index).map(PLAIN_STAFF) }));

// ---- familiars ----

/** species: [first pouch, levels above the tier's first, what goes in with the charm]. */
const FAMILIARS = {
  bloodrager: [17935, 1, (tier) => [Goods.ore(tier), 1]], stormbringer: [17945, 3, (tier) => [Goods.textile(tier), 1]], hoardstalker: [17955, 5, (tier) => [Goods.hide(tier), 1]],
  skinweaver: [17965, 9, (tier) => [Goods.cookedFish(tier), 2]], worldbearer: [17975, 7, (tier) => [Goods.tornBag(tier), 1]], deathslinger: [17985, 2, (tier) => [Goods.branch(tier), 2]],
};
const INFUSE_XP = [5, 19.5, 43, 68.5, 99.5, 157, 220, 325, 517.5, 810];
const SHARDS = [6, 9, 19, 37, 47, 59, 71, 85, 95, 117];
const charmFor = (tier) => Goods.CHARMS[tier < 3 ? 0 : tier < 6 ? 1 : tier < 8 ? 2 : 3];
const infuse = Object.values(FAMILIARS).flatMap(([first, offset, extra]) => TIERS.map((tier) => (
  recipe("SUMMONING", first + tier, tier * 10 + offset, INFUSE_XP[tier], [[TOOLS.pouch, 1], [charmFor(tier), 1], [TOOLS.shard, SHARDS[tier]], extra(tier)]))));
/** Any pouch can be turned into ten scrolls for the familiar it holds. */
const SCROLLS = { bloodrager: 18027, deathslinger: 18037, stormbringer: 18047, hoardstalker: 18057, worldbearer: 18067, skinweaver: 18077 };
const scrolls = Object.entries(FAMILIARS).flatMap(([name, [first, offset]]) => TIERS.map((tier) => recipe("SUMMONING", SCROLLS[name] + tier, tier * 10 + offset, 0.1 * (tier + 1), [[first + tier, 1]], { amount: 10 })));

// ---- gathering and food ----

const GATHER = {
  ore: { skill: "MINING", id: Goods.ore, xp: [15, 27.5, 41, 56.5, 71, 85, 100.5, 117, 131, 148] },
  tree: { skill: "WOODCUTTING", id: Goods.branch, xp: [35, 60, 85, 115, 145, 175, 210, 245, 285, 330] },
  plant: { skill: "FARMING", id: Goods.textile, xp: [6.1, 9.2, 12.8, 17.4, 23.5, 31.6, 42.2, 55.8, 72.9, 94] },
  fish: { skill: "FISHING", id: Goods.rawFish, xp: [9, 27, 45, 63, 81, 99, 117, 135, 153, 171] },
};
const CHEST_XP = [25.5, 57, 115, 209, 331.5, 485, 661.5, 876, 1118.5, 1410];
const FIRE_XP = [25, 44, 65.6, 88.3, 112.6, 138.5, 166, 195.1, 225.8, 258.1];
const COOK_XP = [22, 41, 61, 82, 103, 124, 146, 168, 191, 215];
/** crop: [seed, level, experience a pick, what grows, how it is called]. In the order their patches come. */
const CROPS = [
  [17823, 1, 1.3, 17817, "cave potato"], [17824, 34, 3.5, 17819, "gissel mushroom"], [17825, 68, 5.7, 17821, "edicap mushroom"], [17826, 7, 15, 17494, "sagewort"], [17827, 18, 18.1, 17496, "valerian"],
  [17828, 29, 21.9, 17498, "aloe"], [17829, 40, 27.1, 17500, "wormwood"], [17830, 51, 34.4, 17502, "magebane"], [17831, 62, 44.5, 17504, "featherfoil"], [17832, 73, 58.1, 17506, "winter's grip"],
  [17833, 84, 75.9, 17508, "lycopus"], [17834, 95, 98.6, 17510, "buckthorn"],
].map(([seed, level, xp, gives, name]) => ({ seed, level, xp, gives, name }));

const POTATO = 17817, GISSEL = 17819, EDICAP = 17821, BAKED = 18093;
/** What goes on a baked potato: a mushroom, a fish, or a fish on top of a mushroom. */
const topped = [
  recipe("COOKING", 18095, 1, 10, [[BAKED, 1], [GISSEL, 1]]), recipe("COOKING", 18097, 1, 10, [[BAKED, 1], [EDICAP, 1]]),
  ...TIERS.flatMap((tier) => [[BAKED, 18099], [18095, 18119], [18097, 18139]].map(([on, first]) => recipe("COOKING", first + 2 * tier, 1, 10, [[on, 1], [Goods.cookedFish(tier), 1]]))),
];
/** raw -> { id, burnt, level, xp }. */
const COOK = new Map([
  ...TIERS.map((tier) => [Goods.rawFish(tier), { id: Goods.cookedFish(tier), burnt: Goods.BURNT_FISH + 2 * tier, level: at(tier), xp: COOK_XP[tier] }]),
  [POTATO, { id: BAKED, burnt: null, level: 1, xp: 9 }],
]);

/** How much each food heals. */
const HEALS = new Map([
  ...TIERS.map((tier) => [Goods.cookedFish(tier), Goods.FISH_HEALS[tier]]),
  [POTATO, 1], [GISSEL, 1], [EDICAP, 2], [BAKED, 2], [18095, 4], [18097, 6], [TOOLS.banana, 2],
  ...TIERS.flatMap((tier) => [[18099 + 2 * tier, Goods.FISH_HEALS[tier] + 2], [18119 + 2 * tier, Goods.FISH_HEALS[tier] + 4], [18139 + 2 * tier, Goods.FISH_HEALS[tier] + 6]]),
]);
const BONE_XP = new Map([[Goods.BONES.normal, 4.5], [Goods.BONES.bat, 5.3], [Goods.BONES.big, 15], [Goods.BONES.dragon, 72], [18830, 180]]);

/** Which recipe two things in the pack make, whichever is used on the other. */
const pairs = new Map();
for (const one of [...joined, ...mixed, ...brewed, ...topped]) { const [a, b] = one.uses.map(([id]) => id); pairs.set(`${a}+${b}`, one).set(`${b}+${a}`, one); }
const together = (a, b) => pairs.get(`${a}+${b}`) ?? null;

module.exports = {
  TIERS, at, smelt, smith, spin, sew, stitch, carve, joined, clean, mixed, brewed, imbue, imbueStaff, infuse, scrolls, topped, together, potion, BREWS, FAMILIARS, GATHER, CHEST_XP, FIRE_XP, CROPS, COOK, HEALS, BONE_XP, ESSENCE_AT_ONCE,
};
