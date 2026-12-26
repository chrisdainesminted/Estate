/**
 * Prestige: with 99 in every skill a player starts them all over, three times at most. Each time
 * brings something of its own and a dot beside their name, and slows their XP a little. How much
 * slower is in `../modes/Choices.Modes`, by the rate they play.
 */
const NEEDED = 99, HITPOINTS = "Hitpoints";
const RANKS = [
  { times: "First", item: 51001, name: "Imp", examine: "Keeps your tools and runs to the bank for you.", line: "Keeps your tools, banks your finds." },
  // Nothing to hold: the imp itself gets better.
  { times: "Second", shows: 51001, name: "Stronger imp", line: "It sometimes finds you one more." },
  { times: "Third", pick: true, name: "Dominion weapon", line: "A longsword, a bow or a staff: your pick." },
];
const [{ item: IMP }] = RANKS;
/** The third time brings one of these, to pick. Each has a colour and a strength for the XP rate its owner plays. */
const WEAPONS = [
  { id: "longsword", name: "Dominion longsword", style: "Melee", about: "Hits every 1.2 seconds.<br>Goes with a shield.", items: { easy: 51003, normal: 51004, hard: 51005 } },
  { id: "bow", name: "Dominion bow", style: "Ranged", about: "Fires every 1.2 seconds on Rapid.<br>Never needs arrows.", items: { easy: 51006, normal: 51007, hard: 51008 } },
  { id: "staff", name: "Dominion staff", style: "Magic", about: "Casts every 1.2 seconds.<br>Never needs runes.", items: { easy: 51009, normal: 51010, hard: 51011 } },
];
const weaponOf = (id) => WEAPONS.find((weapon) => weapon.id === id) ?? null;
/** The weapon a thing is, in whichever colour, or null. */
const weaponFrom = (item) => WEAPONS.find(({ items }) => Object.values(items).includes(item)) ?? null;
/** A weapon's name says how good it is too: T1 on Easy, T2 on Normal, T3 on Hard. */
const TIERS = { easy: "T1", normal: "T2", hard: "T3" };
const tierName = (name, rate) => `${name} (${TIERS[rate] ?? TIERS.normal})`;
/** What a prestige brought somebody: `{ item, name, line }`. The second has no item, the third none until they have picked. */
function rewardOf(rank, { rate, weapon }) {
  const picked = rank.pick ? weaponOf(weapon) : null;
  return picked ? { item: picked.items[rate] ?? picked.items.normal, name: tierName(picked.name, rate), line: `${picked.style}, a hit every 1.2 seconds.` } : rank;
}

/** The level a skill starts from, by its name. */
const startOf = (skill) => (skill === HITPOINTS ? 10 : 1);
/** The skills still short of what it takes, lowest first. `levels` is [[name, level]…]. */
const short = (levels) => levels.filter(([, level]) => level < NEEDED).sort((a, b) => a[1] - b[1]);

/** Why somebody can't prestige now, or null when they can. */
function refusal({ rank, levels, worn, familiar, near }) {
  if (rank >= RANKS.length) return "You have prestiged as often as anybody can.";
  const left = short(levels);
  if (left.length) return `You need ${NEEDED} in every skill. ${left.length === 1 ? `Only ${left[0][0]} is` : `${left.length} skills are`} still to go.`;
  if (!near) return "Speak to King Roald in the temple at home to prestige.";
  if (worn) return "Take off everything you're wearing first. You won't have the levels for it.";
  if (familiar) return "Send your familiar away first.";
  return null;
}

/** What King Roald can replace: `{ lost }`, or `{ no }` with why he can't. `has(item)` says whether the player still has one, `room` how many more they can carry. */
function replacement({ rank, rate, weapon, near, has, room }) {
  if (!rank) return { no: "Each prestige brings an item of its own. You haven't earned one yet." };
  if (!near) return { no: "Speak to King Roald in the temple at home to get an item back." };
  const lost = RANKS.slice(0, rank).map((one) => rewardOf(one, { rate, weapon })).filter(({ item }) => item && !has(item));
  if (!lost.length) return { no: "You still have everything you earned. Look in your bank." };
  return room < lost.length ? { no: "Make some room in your inventory first." } : { lost };
}

module.exports = { RANKS, IMP, WEAPONS, NEEDED, weaponOf, weaponFrom, tierName, rewardOf, startOf, short, refusal, replacement };
