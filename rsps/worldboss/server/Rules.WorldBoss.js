/** What Solgrim leaves behind and who gets it. Nothing here touches the game, so it can be tested alone. */
const GEAR = [
  { item: 51040, name: "Solgrim's helm", examine: "Horns from the black dragon himself." },
  { item: 51041, name: "Solgrim's platebody", examine: "Black scales, with the last of the sun in them." },
  { item: 51042, name: "Solgrim's platelegs", examine: "Black scales, down to the knee." },
  { item: 51043, name: "Solgrim's boots", examine: "They leave no footprints in the dark." },
  { item: 51044, name: "Solgrim's gauntlets", examine: "His claws, or near enough." },
  { item: 51045, name: "Solgrim's spear", examine: "A spear and a shield, and half a sun on each." },
];
const PET = { item: 51046, npc: 40_003, name: "Little Solgrim", examine: "He sleeps most of the day as well." };

/** One in so many for somebody who did a fair share of the damage: any of the gear, and the pet. */
const ODDS = { gear: 40, pet: 500 };
/** The best three have so many times the chance. */
const BEST = { count: 3, times: 1.5 };
/** Whoever did less than this part of a fair share gets nothing: they only came to look. */
const LEAST = 0.05;
const COINS = 995;
/** Everybody's own: so many coins, and two of these. As bank notes where there is one. By name: [what, least, most]. */
const COMMON = { coins: [150_000, 400_000], rolls: 2, things: [
  ["Shark", 40, 80], ["Manta ray", 25, 50], ["Super restore(4)", 8, 16], ["Super combat potion(4)", 5, 10], ["Saradomin brew(4)", 8, 16], ["Dragon bones", 40, 80],
  ["Runite bar", 20, 40], ["Runite ore", 20, 40], ["Magic logs", 80, 160], ["Grimy ranarr weed", 15, 30], ["Uncut dragonstone", 8, 16], ["Blood rune", 400, 800], ["Rune platebody", 4, 8], ["Dragon arrow", 60, 120],
] };

/**
 * Who gets loot: [{ name, damage, share, top, luck }], the most damage first. A fair share is all the damage over all who
 * helped. `share` is how much of it somebody did, at most 1, and `luck` what their chance of something special is multiplied with.
 */
function helpers(damage) {
  const all = [...damage].map(([name, done]) => ({ name, damage: done })).sort((a, b) => b.damage - a.damage), fair = all.reduce((sum, { damage: done }) => sum + done, 0) / (all.length || 1);
  return all.map((one, i) => { const share = Math.min(1, one.damage / fair), top = i < BEST.count; return { ...one, share, top, luck: share * (top ? BEST.times : 1) }; }).filter(({ share }) => share >= LEAST);
}
/** What one of them gets: { coins, things: [[name, count]], gear, pet }. `random` answers from 0 up to 1. */
function lootFor({ share, luck }, random = Math.random) {
  const between = ([least, most]) => Math.max(1, Math.round((least + random() * (most - least)) * share)), things = [];
  for (let i = 0; i < COMMON.rolls; i++) { const [name, ...range] = COMMON.things[Math.floor(random() * COMMON.things.length)]; things.push([name, between(range)]); }
  return { coins: between(COMMON.coins), things, gear: random() < luck / ODDS.gear ? GEAR[Math.floor(random() * GEAR.length)] : null, pet: random() < luck / ODDS.pet };
}

/** The five who did the most, for the list on the screen: [{ name, damage, part, beside }]: `part` of all damage, and `beside` the best. */
const SHOWN = 5;
function top(damage) {
  const all = [...damage].sort((a, b) => b[1] - a[1]), sum = all.reduce((total, [, done]) => total + done, 0) || 1;
  return all.slice(0, SHOWN).map(([name, done]) => ({ name, damage: done, part: done / sum, beside: done / (all[0][1] || 1) }));
}

module.exports = { SHOWN, top, GEAR, PET, ODDS, BEST, LEAST, COINS, COMMON, helpers, lootFor };
