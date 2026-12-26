/**
 * Prestige: with 99 in every skill a player starts them all over, three times at most. Each time
 * gives a rank to show beside their name and points for the shop, and slows their XP a little.
 * How much slower is in `../modes/Choices.Modes`, by the rate they play.
 */
const NEEDED = 99, HITPOINTS = "Hitpoints";
const RANKS = [
  { name: "Warden", times: "First", points: 100, cape: 51001 },
  { name: "Overlord", times: "Second", points: 200, cape: 51002 },
  { name: "Sovereign", times: "Third", points: 300, cape: 51003 },
];

/** What the shop has: `item` is one of the game's names, `id` one of ours. Things sold by the lot come as bank notes where they don't stack. */
const REWARDS = [
  ...RANKS.map(({ name, cape }, i) => ({ id: cape, name: `${name}'s cape`, price: 25 * (i + 1), rank: i + 1 })),
  { item: "RED_PARTYHAT", price: 250 }, { item: "YELLOW_PARTYHAT", price: 250 }, { item: "BLUE_PARTYHAT", price: 250 },
  { item: "GREEN_PARTYHAT", price: 250 }, { item: "PURPLE_PARTYHAT", price: 250 }, { item: "WHITE_PARTYHAT", price: 250 },
  { item: "SANTA_HAT", price: 150 },
  { item: "RED_HALLOWEEN_MASK", price: 100 }, { item: "GREEN_HALLOWEEN_MASK", price: 100 }, { item: "BLUE_HALLOWEEN_MASK", price: 100 },
  { item: "PRAYER_POTION_4_", amount: 50, price: 10 }, { item: "SUPER_RESTORE_4_", amount: 50, price: 15 }, { item: "SARADOMIN_BREW_4_", amount: 50, price: 15 },
  { item: "SUPER_COMBAT_POTION_4_", amount: 25, price: 15 }, { item: "SHARK", amount: 200, price: 10 }, { item: "DRAGON_BONES", amount: 200, price: 15 },
  { charm: "gold", amount: 500, price: 5 }, { charm: "green", amount: 300, price: 10 }, { charm: "crimson", amount: 200, price: 15 }, { charm: "blue", amount: 150, price: 20 },
];

/** The level a skill starts from, by its name. */
const startOf = (skill) => (skill === HITPOINTS ? 10 : 1);
/** The skills still short of what it takes, lowest first. `levels` is [[name, level]…]. */
const short = (levels) => levels.filter(([, level]) => level < NEEDED).sort((a, b) => a[1] - b[1]);

/** Why somebody can't prestige now, or null when they can. */
function refusal({ rank, levels, worn, familiar, near }) {
  if (rank >= RANKS.length) return "You have prestiged as often as anybody can.";
  const left = short(levels);
  if (left.length) return `You need ${NEEDED} in every skill. ${left.length === 1 ? `Only ${left[0][0]} is` : `${left.length} skills are`} still to go.`;
  if (!near) return "Speak to King Roald at home to prestige.";
  if (worn) return "Take off everything you're wearing first. You won't have the levels for it.";
  if (familiar) return "Send your familiar away first.";
  return null;
}

/** Why somebody can't have a reward, or null. */
function cantBuy({ rank, points, room }, reward) {
  if (rank < (reward.rank ?? 1)) return reward.rank > 1 ? `That cape is for the rank of ${RANKS[reward.rank - 1].name}.` : "Prestige once to use this shop.";
  if (points < reward.price) return "You don't have enough prestige points.";
  return room ? null : "You don't have room for that.";
}

module.exports = { RANKS, REWARDS, NEEDED, startOf, short, refusal, cantBuy };
