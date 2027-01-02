/** What the world bosses leave behind and who gets it. Nothing here touches the game, so it can be tested alone. */
const SOLGRIM = {
  key: "solgrim", name: "Solgrim", under: "Solgrim's throne", found: "in the sun vault", colour: "b08000",
  gear: [
    { item: 51040, name: "Solgrim's helm", examine: "Horns from the black dragon himself." },
    { item: 51041, name: "Solgrim's platebody", examine: "Black scales, with the last of the sun in them." },
    { item: 51042, name: "Solgrim's platelegs", examine: "Black scales, down to the knee." },
    { item: 51043, name: "Solgrim's boots", examine: "They leave no footprints in the dark." },
    { item: 51044, name: "Solgrim's gauntlets", examine: "His claws, or near enough." },
    { item: 51045, name: "Solgrim's spear", examine: "A spear and a shield, and half a sun on each." },
  ],
  pet: { item: 51046, npc: 40_003, name: "Little Solgrim", examine: "He sleeps most of the day as well.", called: "DOMINION_SOLGRIM" },
  // What the casket underneath sometimes has in it: one to keep, to open or to sell.
  casket: { item: 51047, name: "Solgrim's casket", examine: "A black and gold chest from under his throne. Something in it shines." },
  // The colour is that of the title in the chat, dark enough for its pale ground.
  title: { name: "Sunbreaker", kills: 25, colour: "8a5a00" },
};
/** The beast of the Wilderness. */
const SKARN = {
  key: "skarn", name: "Skarn", under: "Skarn's cave", found: "in the chained crypt", colour: "a01010",
  gear: [
    { item: 51048, name: "Skarn's mask", examine: "Horned like the beast, with eyes that never close." },
    { item: 51049, name: "Skarn's body", examine: "Bone plates over cloth that was once another colour." },
    { item: 51050, name: "Skarn's chaps", examine: "Bone and leather, both from somebody else." },
    { item: 51051, name: "Skarn's boots", examine: "Made to run a long way after somebody." },
    { item: 51052, name: "Skarn's vambraces", examine: "They keep the string off. The blood was there already." },
    { item: 51053, name: "Skarn's bow", examine: "It makes its own arrows. Best not to ask out of what." },
  ],
  pet: { item: 51054, npc: 40_006, name: "Little Skarn", examine: "He has only a very small chain.", called: "DOMINION_SKARN" },
  casket: { item: 51055, name: "Skarn's casket", examine: "A chest of bone and blood from under his cave. Something in it rattles." },
  title: { name: "Untamed", kills: 25, colour: "b00000" },
};
const BOSSES = [SOLGRIM, SKARN], bossOf = (key) => BOSSES.find((boss) => boss.key === key);

/** So much damage lets somebody open the casket underground. */
const NEED = 500;
/**
 * One in so many, the same for everybody: a casket to keep, from the one underground; a piece of his gear, from one of
 * those; and his pet, which comes by itself as he dies.
 */
const ODDS = { casket: 25, gear: 5, pet: 500 };
/** The best three get the kill: enough of those make the title. */
const BEST = 3;
/** What everybody who did enough finds underground as well, every time. */
const ALWAYS = { shards: 3, tokens: 50 };
const COINS = 995;
/** By name: [what, least, most]. As bank notes where there is one. */
const SUPPLIES = [
  ["Shark", 40, 80], ["Manta ray", 25, 50], ["Super restore(4)", 8, 16], ["Super combat potion(4)", 5, 10], ["Saradomin brew(4)", 8, 16], ["Dragon bones", 40, 80],
  ["Runite bar", 20, 40], ["Runite ore", 20, 40], ["Magic logs", 80, 160], ["Grimy ranarr weed", 15, 30], ["Uncut dragonstone", 8, 16], ["Blood rune", 400, 800], ["Rune platebody", 4, 8], ["Dragon arrow", 60, 120],
];
/** What always lies in the one underground, and in one of those to keep: so many coins, and so many supplies, each so many times as much. */
const CHEST = { coins: [150_000, 400_000], kinds: 2, times: 1 }, HOARD = { coins: [1_500_000, 3_000_000], kinds: 4, times: 4 };

/** Who helped enough: [{ name, damage, top }], the most damage first. `top` are the best three. */
const helpers = (damage) => [...damage].filter(([, done]) => done >= NEED).sort((a, b) => b[1] - a[1]).map(([name, done], i) => ({ name, damage: done, top: i < BEST }));
const luck = (one, random) => random() * one < 1;
function lying({ coins, kinds, times }, random) {
  const between = ([least, most]) => Math.round(least + random() * (most - least)), left = [...SUPPLIES], things = [];
  for (let i = 0; i < kinds; i++) { const [[name, ...range]] = left.splice(Math.floor(random() * left.length), 1); things.push([name, between(range) * times]); }
  return { coins: between(coins), things };
}
/** What somebody finds underground: { shards, tokens, coins, things: [[name, count]…], casket }. `random` answers from 0 up to 1. */
const chest = (random = Math.random) => ({ casket: luck(ODDS.casket, random), ...ALWAYS, ...lying(CHEST, random) });
/** What is in a boss's casket to keep: { coins, things, gear }, with the number of a piece of his gear or null. Any of his gear can be in it. */
const hoard = ({ gear }, random = Math.random) => ({ gear: luck(ODDS.gear, random) ? gear[Math.floor(random() * gear.length)].item : null, ...lying(HOARD, random) });
const petDrops = (random = Math.random) => luck(ODDS.pet, random);

/** The five who did the most, for the list on the screen: [{ name, damage, part, beside }]: `part` of all damage, and `beside` the best. */
const SHOWN = 5;
function top(damage) {
  const all = [...damage].sort((a, b) => b[1] - a[1]), sum = all.reduce((total, [, done]) => total + done, 0) || 1;
  return all.slice(0, SHOWN).map(([name, done]) => ({ name, damage: done, part: done / sum, beside: done / (all[0][1] || 1) }));
}

module.exports = { SHOWN, top, SOLGRIM, SKARN, BOSSES, bossOf, NEED, ODDS, BEST, ALWAYS, COINS, SUPPLIES, CHEST, HOARD, helpers, chest, hoard, petDrops };
