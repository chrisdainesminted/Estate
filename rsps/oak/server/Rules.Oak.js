/** The Hollow Oak in numbers: who may fight it, how much work it is, what a branch does and what one gets. No game code. */
const NEEDS = { WOODCUTTING: 60, FIREMAKING: 50 }, MOST = 3;
/** What happens, in order: its bark is cut three times, and its roots burn in between. */
const PARTS = [
  { job: "chop", says: "Chop its bark!" },
  { job: "burn", says: "Its roots feed it. Burn them!" },
  { job: "chop", says: "The bark is soft again. Chop it!" },
  { job: "burn", says: "More roots! Burn them all!" },
  { job: "chop", says: "It is nearly down. Chop!" },
];
/** Pieces of bark and roots for each player, in each part. */
const BARK = 18, ROOTS = 4;
/** Ticks between two tries, and between two falls of branches: fewer, the further the fight is. */
const TRY = { chop: 4, burn: 3 }, FALLS = [12, 11, 10, 9, 8];
/** Ticks from the warning on the floor to the branch, how far from its middle it hits, and the part of somebody's full health it takes. */
const WARNING = 4, REACH = 1, HURTS = [0.14, 0.2];
/** Experience for a piece of bark and for a root, and how much work each is when the reward is shared out. */
const XP = { chop: 95, burn: 160 }, WORK = { chop: 1, burn: 2 };
/** All the work of one player in a whole fight, when everybody does the same. */
const FAIR = PARTS.reduce((sum, { job }) => sum + (job === "chop" ? BARK : ROOTS * WORK.burn), 0);

const ceil = (n) => Math.ceil(n - 1e-9), limit = (n, least, most) => Math.max(least, Math.min(most, n));
/** The chance of each try: better with levels, and a better axe (bronze is 0, rune 6 and dragon 7). */
const chopChance = (level, tier) => limit(0.4 + (level - NEEDS.WOODCUTTING) * 0.007 + tier * 0.02, 0.1, 0.9);
const burnChance = (level) => limit(0.5 + (level - NEEDS.FIREMAKING) * 0.008, 0.1, 0.9);
/** How much there is in a part for so many players. */
const amount = (part, players) => (PARTS[part].job === "chop" ? BARK : ROOTS) * players;
/** What is left when there are fewer players than before. */
const fewer = (left, before, now) => (before > 0 ? ceil((left * now) / before) : left);
/** How much of the whole oak is left, from 1 to 0: every part counts by its work. */
function health(part, left, players) {
  const worth = (i, n) => n * WORK[PARTS[i].job];
  let all = 0, still = 0;
  for (let i = 0; i < PARTS.length; i++) { const one = worth(i, amount(i, players)); all += one; still += i > part ? one : i === part ? worth(i, left) : 0; }
  return still / all;
}

const LOGS = { oak: 1521, yew: 1515 }, NEST = 22_798;
/** Seeds, by how many in a hundred: acorn, willow, maple, yew and magic. */
const SEEDS = [[5312, 45], [5313, 30], [5314, 17], [5315, 6], [5316, 2]];
/** For a fair share of the work. Less work is fewer logs and less luck, and below `LEAST` of it there is nothing. */
const OAK = 20, YEW = 6, NEST_CHANCE = 0.25, PET_ODDS = 300, LEAST = 0.25, BEST = 1.5;
/** What so much work gives once the oak is down: { things: [[item, count]…], pet }. */
function reward(work, random = Math.random) {
  const share = Math.min(BEST, work / FAIR);
  if (share < LEAST) return { things: [], pet: false };
  const things = [[LOGS.oak, Math.round(OAK * share)], [LOGS.yew, Math.round(YEW * share)]];
  if (random() < share) {
    let roll = random() * 100;
    things.push([SEEDS.find(([, part]) => (roll -= part) < 0)[0], 1]);
  }
  if (random() < NEST_CHANCE * share) things.push([NEST, 1]);
  return { things, pet: random() < 1 / PET_ODDS };
}

module.exports = { NEEDS, MOST, PARTS, BARK, ROOTS, TRY, FALLS, WARNING, REACH, HURTS, XP, WORK, FAIR, LOGS, NEST, SEEDS, PET_ODDS, LEAST, chopChance, burnChance, amount, fewer, health, reward };
