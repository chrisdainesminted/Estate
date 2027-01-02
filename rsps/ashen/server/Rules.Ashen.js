/**
 * The Ashen Outposts: three burnt ruins in the Wilderness. Where they stand, what stands in them, what their chests
 * hold and what one gathers there. No game code here: the server and what makes their land (ashen/land.mjs) read it.
 */
const EVERY = 10 * 60_000, SHARD_CHANCE = 1 / 5;
/** Ore, logs and fish that come as bank notes out here: gold, mithril and adamantite ore, yew logs, raw sharks. */
const GATHERED = [444, 447, 449, 1515, 383];
const COINS = 995, COIN_RANGE = [2000, 6000];
/** One of these beside the coins, as bank notes: [item, how many]. Sharks, prayer potions, super restores. */
const SUPPLIES = [[385, 5], [2434, 2], [3024, 2]];
const FISHING_SPOT = 40_033;

/** What the objects are, by the game's own numbers, and how each is placed: 10 a thing, 0 a wall, 22 flat on the ground. */
const THINGS = {
  gold: 11370, mithril: 11372, adamant: 11374, yew: 8532, chest: 14986,
  burnt: 14738, dead: 1384, stump: 1359, fire: 26185, embers: 714, bones: 659, corpse: 664, skull: 736, stones: 14556, rubble: 34663,
  pillar: 18261, pillar2: 18262, broken: 1866, sacks: 12393, table: 12388, cart: 35891, crates: 27369, wreck: 26333,
};
/** The ground decorations that lie scattered about. */
const SCORCH = [35908, 35909, 5982, 5983];
/** Walls: whole, and broken off to one side or the other. */
const WALLS = { grey: [14543, 14545, 14547], temple: [14622, 14623, 14625], camp: [14543, 14545, 14547] };
/** Which side of its tile a wall stands on, by the number it is turned. */
const SIDE = { W: 0, N: 1, E: 2, S: 3 };

/** A run of wall along one side. `bits`: a letter for each tile, "#" whole, "<" and ">" broken off, "." gone. */
const wall = (x, y, side, bits) => [...bits].map((bit, i) => ({ x: x + (side === "N" || side === "S" ? i : 0), y: y + (side === "E" || side === "W" ? i : 0), kind: "#<>".indexOf(bit), rotation: SIDE[side] }))
  .filter(({ kind }) => kind >= 0);

/**
 * Each outpost is 15 tiles wide and 13 deep from its south-west tile `at`; all places in it are counted from there.
 * `arrive`: where the teleport puts somebody, a few steps outside. `face`: how the chest is turned, so that its front
 * looks at the open side (0 north, 1 east, 2 south, 3 west). `pool`: [x, y, wide, deep] of its water, `spots` the
 * fishing spots in it. `skeletons`: where they stand. `floor`: a stone floor, [x, y, wide, deep].
 */
const SITES = [
  {
    key: "ditch", name: "Ashen Ditch", at: [3112, 3557], level: 6, arrive: [3131, 3562], npc: 40_030, walls: "grey", face: 2,
    pool: [9, 1, 5, 4], spots: [[9, 2], [12, 4]], skeletons: [[5, 7], [9, 7], [6, 3]],
    things: {
      yew: [[1, 9], [10, 9]], gold: [[3, 2], [5, 1]], mithril: [[1, 4], [1, 6]], adamant: [[8, 11], [6, 10]], chest: [[7, 9]],
      burnt: [[0, 12], [14, 12], [0, 0]], dead: [[14, 0], [14, 7]], stump: [[13, 6], [5, 12]], fire: [[7, 5], [3, 8]], embers: [[10, 6]],
      bones: [[6, 6], [11, 7]], corpse: [[3, 4]], skull: [[8, 2]], stones: [[4, 10], [12, 0], [2, 1]], rubble: [[10, 8]],
    },
    wall: [...wall(4, 11, "N", "<.#>.."), ...wall(0, 2, "W", ">##<.#>"), ...wall(2, 0, "S", "<##>.#"), ...wall(14, 1, "E", "#>"), ...wall(14, 9, "E", "<#"), ...wall(6, 4, "W", "#>")],
  },
  {
    key: "temple", name: "Ashen Temple", at: [3205, 3641], level: 16, arrive: [3199, 3645], npc: 40_031, walls: "temple", face: 3,
    pool: [4, 0, 5, 3], spots: [[4, 1], [7, 2]], skeletons: [[8, 5], [10, 7], [6, 7]], floor: [3, 3, 10, 8],
    things: {
      yew: [[0, 9], [11, 0]], gold: [[1, 2], [2, 1]], mithril: [[12, 11], [13, 10]], adamant: [[7, 10], [5, 10]], chest: [[11, 6]],
      pillar: [[4, 8], [10, 8], [4, 4]], pillar2: [[7, 8], [10, 4]], broken: [[7, 4]],
      burnt: [[14, 12], [0, 0]], dead: [[4, 12]], fire: [[11, 8], [11, 4]], embers: [[5, 6]], bones: [[9, 6], [3, 9]], corpse: [[12, 3]],
      skull: [[6, 5]], stones: [[3, 12], [14, 6]], rubble: [[9, 11], [3, 3]],
    },
    wall: [...wall(3, 11, "N", "<#>.<##>"), ...wall(13, 2, "E", "<##.#.##>"), ...wall(2, 3, "S", ">.."), ...wall(10, 3, "S", "<##"), ...wall(3, 8, "W", "<#>"), ...wall(3, 3, "W", "#>")],
  },
  {
    key: "camp", name: "Ashen Camp", at: [3004, 3700], level: 24, arrive: [2998, 3706], npc: 40_032, walls: "camp", face: 3,
    pool: [2, 0, 5, 3], spots: [[3, 2], [6, 1]], skeletons: [[7, 7], [9, 5], [9, 9]],
    things: {
      yew: [[3, 9], [11, 9]], gold: [[10, 1], [12, 2]], mithril: [[13, 5], [13, 8]], adamant: [[6, 11], [8, 11]], chest: [[11, 6]],
      cart: [[10, 3]], table: [[3, 5]], sacks: [[5, 8]], crates: [[12, 6], [8, 0]], wreck: [[2, 11]],
      burnt: [[0, 12], [14, 0], [14, 12]], dead: [[0, 1]], stump: [[9, 12]], fire: [[7, 5], [2, 7]], embers: [[8, 6], [5, 4]],
      bones: [[6, 6], [9, 3]], corpse: [[6, 9]], skull: [[3, 3]], rubble: [[12, 12]],
    },
    wall: [...wall(1, 3, "W", "<#>"), ...wall(1, 7, "W", "<."), ...wall(4, 12, "N", "#>"), ...wall(10, 12, "N", "<"), ...wall(14, 2, "E", "##>.<##"), ...wall(8, 0, "S", "<###>")],
  },
];

const WIDE = 15, DEEP = 13;
/** Which outpost a tile of the world is in, with one tile to spare around it: fishers stand at the edge. */
const siteAt = (x, y, z = 0) => (z ? undefined : SITES.find(({ at: [ax, ay] }) => x >= ax - 1 && x <= ax + WIDE && y >= ay - 1 && y <= ay + DEEP));
const world = ({ at: [ax, ay] }, [x, y]) => [ax + x, ay + y];

/** Is this tile of an outpost in its pool? */
const inPool = ({ pool: [px, py, wide, deep] }, x, y) => x >= px && x < px + wide && y >= py && y < py + deep;
/** Which corner of a pool tile is in the air, so that the pool comes out round: 0 south-west and on with the clock backwards. */
const poolCorner = ({ pool: [px, py, wide, deep] }, x, y) => {
  const west = x === px, east = x === px + wide - 1, south = y === py, north = y === py + deep - 1;
  return south && west ? 0 : south && east ? 1 : north && east ? 2 : north && west ? 3 : undefined;
};

/** What one opening of a chest gives: coins, one kind of supply, and now and then a rune shard. */
function loot(roll = Math.random) {
  const below = (n) => Math.floor(roll() * n), [least, most] = COIN_RANGE;
  return { coins: least + below(most - least + 1), supply: SUPPLIES[below(SUPPLIES.length)], shard: roll() < SHARD_CHANCE };
}
/** How long until a chest is full again: 0 when it is. `opened`: when it last was. */
const wait = (opened, now) => Math.max(0, (opened ?? -EVERY) + EVERY - now);

module.exports = { EVERY, SHARD_CHANCE, GATHERED, COINS, COIN_RANGE, SUPPLIES, FISHING_SPOT, THINGS, SCORCH, WALLS, SITES, WIDE, DEEP, siteAt, world, inPool, poolCorner, loot, wait };
