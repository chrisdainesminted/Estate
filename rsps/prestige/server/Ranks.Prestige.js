/**
 * Prestige: with 99 in every skill a player starts them all over, three times at most. Each time
 * brings something of its own and a dot beside their name, and slows their XP a little. How much
 * slower is in `../modes/Choices.Modes`, by the rate they play.
 */
const NEEDED = 99, HITPOINTS = "Hitpoints";
/** The second time brings one of these, to pick. Each has the colour of the XP rate its owner plays, and works the same in all three. */
const BOONS = [
  { id: "ring", name: "Loot ring", style: "Combat", about: "Sends what your kills drop<br>straight to your bank.", line: "Sends what your kills drop to your bank.", items: { easy: 51012, normal: 51013, hard: 51014 } },
  { id: "gloves", name: "Quick gloves", style: "Skilling", about: "Chop, mine and fish<br>half again as fast.", line: "Chop, mine and fish half again as fast.", items: { easy: 51015, normal: 51016, hard: 51017 } },
  { id: "gem", name: "Slayer gem", style: "Slayer", about: "Choose your tasks, skip<br>them free, and teleport<br>to the monster.", line: "Choose, skip and teleport to your tasks.", items: { easy: 51018, normal: 51019, hard: 51020 } },
];
/** For the king, who swaps one of those for another. Any boss may drop it, once in so many kills. */
const SEAL = { item: 51021, name: "Royal seal", examine: "King Roald would swap your ring, gloves or gem for another for this.", oneIn: 1000 };
/** The third time brings one of these, to pick. Each has a colour and a strength for the XP rate its owner plays. */
const WEAPONS = [
  { id: "longsword", name: "Dominion longsword", style: "Melee", about: "Hits every 1.2 seconds.<br>Goes with a shield.", items: { easy: 51003, normal: 51004, hard: 51005 } },
  { id: "bow", name: "Dominion bow", style: "Ranged", about: "Fires every 1.2 seconds on Rapid.<br>Never needs arrows.", items: { easy: 51006, normal: 51007, hard: 51008 } },
  { id: "staff", name: "Dominion staff", style: "Magic", about: "Casts every 1.2 seconds.<br>Never needs runes.", items: { easy: 51009, normal: 51010, hard: 51011 } },
];
for (const weapon of WEAPONS) weapon.line = `${weapon.style}, a hit every 1.2 seconds.`;
/** What each time brings. One with a `choice` brings the pick of a few things. */
const RANKS = [
  { times: "First", item: 51001, name: "Imp", examine: "Keeps your tools and runs to the bank for you.", line: "Keeps your tools, banks your finds." },
  { times: "Second", choice: BOONS, name: "Ring, gloves or gem", line: "For combat, skilling or Slayer: your pick." },
  { times: "Third", choice: WEAPONS, name: "Dominion weapon", line: "A longsword, a bow or a staff: your pick." },
];
const [{ item: IMP }] = RANKS;
/** Which of a time's things somebody picked, or null. `picks` is each time's answer, by its place in RANKS. */
const pickedOf = (rank, picks) => RANKS[rank].choice?.find(({ id }) => id === picks?.[rank]) ?? null;
/** The ring, gloves, gem or weapon a thing is, in whichever colour, or null. */
const thingFrom = (item) => [...BOONS, ...WEAPONS].find(({ items }) => Object.values(items).includes(item)) ?? null;
/** A name says which rate it's for too: T1 on Easy, T2 on Normal, T3 on Hard. */
const TIERS = { easy: "T1", normal: "T2", hard: "T3" };
const tierName = (name, rate) => `${name} (${TIERS[rate] ?? TIERS.normal})`;
/** What a prestige brought somebody: `{ item, name, line }`. No item yet where they still have to pick. */
function rewardOf(rank, { rate, picks }) {
  const picked = pickedOf(rank, picks);
  return picked ? { item: picked.items[rate] ?? picked.items.normal, name: tierName(picked.name, rate), line: picked.line } : RANKS[rank];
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
function replacement({ rank, rate, picks, near, has, room }) {
  if (!rank) return { no: "Each prestige brings an item of its own. You haven't earned one yet." };
  if (!near) return { no: "Speak to King Roald in the temple at home to get an item back." };
  const lost = RANKS.slice(0, rank).map((_, i) => rewardOf(i, { rate, picks })).filter(({ item }) => item && !has(item));
  if (!lost.length) return { no: "You still have everything you earned. Look in your bank." };
  return room < lost.length ? { no: "Make some room in your inventory first." } : { lost };
}

module.exports = { RANKS, IMP, BOONS, SEAL, WEAPONS, NEEDED, pickedOf, thingFrom, tierName, rewardOf, startOf, short, refusal, replacement };
