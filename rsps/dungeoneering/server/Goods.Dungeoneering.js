/** Which item is which: every kind of dungeon thing by its tier, from 0. All numbers are the 2010 ones. */
const { TIER_LEVELS } = require("./Gear.Dungeoneering");

const row = (first, step = 2) => (tier) => first + step * tier;
/** Metal gear goes up to tier 10 (primal), and so does everything else that is worn. */
const GEAR = {
  battleaxe: row(15753), gauntlets: row(16273), pickaxe: row(16295), longbow: row(16317), boots: row(16339), hatchet: row(16361), longsword: row(16383), maul: row(16405),
  platelegs: row(16669), plateskirt: row(16647), helm: row(16691), chainbody: row(16713), hood: row(16735), dagger: row(16757, 8), robeBottom: row(16845), shortbow: row(16867), greatsword: row(16889),
  shoes: row(16911), rapier: row(16935), warhammer: row(17019), coif: row(17041), spear: row(17063, 8), gloves: row(17151), leatherBody: row(17173), vambraces: row(17195), robeTop: row(17217),
  platebody: row(17239), leatherBoots: row(17297), chaps: row(17319), kiteshield: row(17341),
};
const arrows = row(16427, 5);
/** Elemental staffs: water, earth, fire, air each in a plain and a better form, then the catalytic ones. */
const STAFFS = { water: 16997, earth: 17001, fire: 17005, air: 17009 };
const EMPOWERED = { water: 16999, earth: 17003, fire: 17007, air: 17011 };

const RUNES = { air: 17780, water: 17781, earth: 17782, fire: 17783, mind: 17784, chaos: 17785, death: 17786, blood: 17787, body: 17788, cosmic: 17789, astral: 17790, nature: 17791, law: 17792, soul: 17793 };
const FISH = ["heim crab", "red-eye", "dusk eel", "giant flatfish", "short-finned eel", "web snipper", "bouldabass", "salve eel", "blue crab", "cave moray"];
const rawFish = row(17797), cookedFish = row(18159), BURNT_FISH = 18179;
/** How much each fish heals, on this world's scale. */
const FISH_HEALS = [2, 5, 7, 10, 12, 15, 17, 20, 22, 25];

const ore = row(17630), bar = row(17650), branch = row(17682), textile = row(17448), cloth = row(17468), hide = row(17424);
const grimy = row(17494), clean = row(17512), seed = (tier) => 17823 + tier, tornBag = row(17995);
const TOOLS = { pickaxe: 16295, shield: 16933, coins: 18201, tinderbox: 17678, hatchet: 16361, rod: 17794, essence: 17776, knife: 17754, hammer: 17883, needle: 17446, thread: 17447, feather: 17796, vial: 17490, water: 17492, bowstring: 17752, chisel: 17444, shaft: 17742, headless: 17747, ashes: 17680, banana: 18199, pouch: 18015, shard: 18016 };
const CHARMS = [18017, 18018, 18019, 18020];
const BONES = { normal: 17670, bat: 17672, big: 17674, dragon: 17676, ashes: 17680 };
const GATESTONE = 17489, GROUP_GATESTONE = 18829, KINSHIP = 15707;

/** The best tier, from 0, that a level allows. */
const tierOf = (level) => TIER_LEVELS.reduce((best, needed, tier) => (level >= needed ? tier : best), 0);
/** The best tier of raw materials, which stop a step below primal. */
const materialTier = (level) => Math.min(9, tierOf(level));

module.exports = { GEAR, arrows, STAFFS, EMPOWERED, RUNES, FISH, FISH_HEALS, rawFish, cookedFish, BURNT_FISH, ore, bar, branch, textile, cloth, hide, grimy, clean, seed, tornBag, TOOLS, CHARMS, BONES, GATESTONE, GROUP_GATESTONE, KINSHIP, tierOf, materialTier };
