/** The Gilded Vein: when it breaks out and where, what work there does to it, and what the work is worth. No game code here. */
const EVERY = 2 * 3_600_000, LASTS = 15 * 60_000;
/** Gold in it: so much, and so much more for each who helps. */
const GOLD = 500, EACH = 250;
/**
 * One piece of work moves so much gold, every so many ticks. A click does so many pieces, so nobody works on for ever
 * without looking, and a job waits so many times for gold from the one before it.
 */
const PIECE = 10, TICKS = 4, RUN = 25, PATIENCE = 8;

/** The three jobs: what each takes the gold from, and what it makes of it. */
const JOBS = { mine: ["left", "ore"], smelt: ["ore", "bars"], carve: ["bars", "done"] };
/** What stands there, of the game's own objects: gold rocks around a heap of gold, a furnace and a worktable. */
const ROCKS = [[11370, -1, -1], [36206, 0, -1], [11371, 1, -1], [36206, -1, 0], [11370, 1, 0], [11371, -1, 1], [11370, 0, 1], [36206, 1, 1]];
const HEAP = 2095, FURNACE = 11010, TABLE = 43754;

/** A place in the open: the furnace west of the rocks and the table east of them. */
const open = (hint, x, y) => ({ hint, vein: [x, y], furnace: [x - 5, y - 1], table: [x + 4, y - 1], step: [x, y - 2] });
/**
 * Eight mines where no shooting star lands. `vein` is the middle of the rocks, `furnace` and `table` their south-west
 * tiles, and `step` where somebody goes who stands where one of them comes up.
 */
const SITES = [
  open("near a village where they wear horns on their heads", 3065, 3418),
  open("where pale stone is cut, east of a great city", 3366, 3487),
  open("in dead woods, west of a city with a sickness", 2467, 3269),
  open("by a quarry far down in the desert", 3165, 2882),
  open("far out in the desert, east of the river", 3455, 3044),
  { hint: "in the sand outside a camp where prisoners dig", vein: [3296, 2988], furnace: [3292, 2988], table: [3299, 2987], step: [3296, 2986] },
  { hint: "deep under a mountain, where short folk dig", vein: [3048, 9763], furnace: [3044, 9761], table: [3051, 9765], step: [3048, 9761] },
  { hint: "in the dark under a village on the edge of the wild", vein: [3137, 9870], furnace: [3140, 9869], table: [3135, 9873], step: [3137, 9872] },
];
/** Everything of one place: [{ id, x, y, size, job }…]. The heap in the middle has no job. */
function things({ vein: [x, y], furnace, table }) {
  return [
    ...ROCKS.map(([id, dx, dy]) => ({ id, x: x + dx, y: y + dy, size: 1, job: "mine" })),
    { id: HEAP, x, y, size: 1, job: null },
    { id: FURNACE, x: furnace[0], y: furnace[1], size: 2, job: "smelt" },
    { id: TABLE, x: table[0], y: table[1], size: 2, job: "carve" },
  ];
}

/** One look at the clock: "start", "end" or null. It waits while nobody is online, and there are never two. */
function look(state, now, online) {
  if (state.vein) return now >= state.vein.until || empty(state.vein) ? "end" : null;
  state.next ??= now + EVERY;
  return now >= state.next && online ? "start" : null;
}
/** It breaks out, somewhere else than last time. The next one is two hours on. */
function start(state, now, random = Math.random) {
  const others = SITES.map((_, i) => i).filter((i) => i !== state.last), site = others[Math.floor(random() * others.length)];
  Object.assign(state, { last: site, next: now + EVERY, vein: { site, until: now + LASTS, left: GOLD, ore: 0, bars: 0, done: 0, total: GOLD, work: {}, names: {} } });
}
/** Nothing left to mine, to smelt or to carve. */
const empty = ({ left, ore, bars }) => !left && !ore && !bars;
/** One piece of somebody's work. Answers how much gold it moved: 0 when there is none for this job. */
function work(vein, name, job) {
  const [from, to] = JOBS[job];
  if (!vein[from]) return 0;
  // Somebody new: the vein has more to give.
  if (!Object.hasOwn(vein.work, name)) {
    vein.work[name] = 0;
    vein.left += EACH;
    vein.total += EACH;
  }
  const moved = Math.min(PIECE, vein[from]);
  vein[from] -= moved;
  vein[to] += moved;
  vein.work[name]++;
  return moved;
}
/** Who worked: [{ name, pieces, part }], the most first. */
function workers({ work: all }) {
  const sum = Object.values(all).reduce((total, n) => total + n, 0) || 1;
  return Object.entries(all).sort((a, b) => b[1] - a[1]).map(([name, pieces]) => ({ name, pieces, part: pieces / sum }));
}

const COINS = 995, GOLD_ORE = 444, COAL = 453;
/** For each piece of work so many coins. One gold ore and one coal for so many pieces, and one gem. */
const PAYS = { coins: 300, ore: 4, gem: 20 };
/** Uncut sapphire, emerald, ruby and diamond, and how often each in a hundred. */
const GEMS = [[1623, 50], [1621, 30], [1619, 15], [1617, 5]];
/** The gold miner's outfit (vein/items.mjs), and one in so many who did at least so much finds a piece of it. */
const OUTFIT = [51070, 51071, 51072, 51073], ODDS = 40, LEAST = 20;

function gem(random) {
  let roll = random() * 100;
  return GEMS.find(([, often]) => (roll -= often) < 0)?.[0] ?? GEMS[0][0];
}
/** What so many pieces of work are worth: [[item, count]…]. */
function reward(pieces, random = Math.random) {
  if (pieces <= 0) return [];
  const things = new Map(), add = (id, count) => things.set(id, (things.get(id) ?? 0) + count);
  add(COINS, pieces * PAYS.coins);
  add(GOLD_ORE, Math.ceil(pieces / PAYS.ore));
  add(COAL, Math.ceil(pieces / PAYS.ore));
  const gems = Math.floor(pieces / PAYS.gem) + (random() * PAYS.gem < pieces % PAYS.gem ? 1 : 0);
  for (let i = 0; i < gems; i++) add(gem(random), 1);
  if (pieces >= LEAST && random() * ODDS < 1) add(OUTFIT[Math.floor(random() * OUTFIT.length)], 1);
  return [...things];
}

module.exports = { EVERY, LASTS, GOLD, EACH, PIECE, TICKS, RUN, PATIENCE, JOBS, SITES, HEAP, FURNACE, TABLE, COINS, GOLD_ORE, COAL, PAYS, GEMS, OUTFIT, ODDS, LEAST, things, look, start, empty, work, workers, reward };
