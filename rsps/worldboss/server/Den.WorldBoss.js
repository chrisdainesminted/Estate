/**
 * Skarn's cave, where all its mouths lead, the chained crypt underneath, and the places in the Wilderness where a mouth can open. Both the server
 * and the scripts that make them (worldboss/den.mjs, worldboss/crypt.mjs) read this. It has the names of Place.WorldBoss.js, which says what they mean.
 */
const SQUARE = { x: 86, y: 60 }, MIDDLE = [32, 32], EDGE = 14.4;
const NPC = 40_004, RAGING = 40_005, SIZE = 9;
/** The lights of his fight. */
const EFFECTS = { bolt: 14_012, burst: 14_013, erupt: 14_015, mark: 14_016, chain: 14_017 };
/** A crack is drawn in pieces that each go two tiles on: every way one can lead, and the light that shows it. */
const CRACKS = [[2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [-1, 2], [-2, 2], [-2, 1]];
CRACKS.forEach((_, i) => { EFFECTS[`crack:${i}`] = 14_018 + i; });
/** The way out is a short tunnel to the south. */
const ARRIVAL = [32, 18], TUNNEL = 1, OUT_AT = [32, 14];
/** Fire and bones by the wall, where nobody can walk: [x, y]. */
const FIRES = [[21, 24], [43, 24], [19, 35], [45, 35], [26, 44], [38, 44]], HEAPS = [[24, 21], [41, 21], [18, 30], [46, 29], [22, 41], [42, 41], [32, 46]];

/** The crypt: a square hall, so far from its middle to its walls. The stairs up are in the north. */
const VAULT = { x: 88, y: 60 }, ROOM = 8.6, STAIRS_AT = [36, 39], BELOW = [36, 36], ABOVE = [32, 26], PILLARS = [[26, 30], [38, 30], [26, 37], [38, 37]], TORCHES = [[28, 28], [36, 28], [28, 36]];
const LID = 65_495, THINGS = { opening: 65_496, stairs: 65_497, casket: 65_498, opened: 65_499 }, MOUTH = 65_494, OUT = 65_493;
/** What his casket says to somebody who can't open it. */
const STUCK = "The skull stares back at you, and nothing moves.";

/**
 * Where a mouth can open: `at` is the south-west one of its nine tiles, and `step` where one stands in front of it, to the south. `hint` ends "The ground
 * shakes …": enough to know which way to go, and then one has to look.
 */
const MOUTHS = [
  [[3157, 3668], "near old graves"],
  [[3020, 3650], "under the walls of a dark fortress"],
  [[3236, 3640], "near a ruined temple"],
  [[3034, 3704], "by the bandits' tents"],
  [[3237, 3749], "where giants left their bones"],
  [[2968, 3753], "near a forgotten cemetery"],
  [[3071, 3859], "close to the lava"],
  [[3288, 3880], "near the demons' ruins"],
  [[2960, 3916], "where the ground is frozen"],
  [[3285, 3921], "by the rogues' castle"],
  [[2988, 3562], "just past the ditch"],
  [[3170, 3889], "among the spiders"],
].map(([[x, y], hint]) => ({ at: [x, y], step: [x + 1, y - 1], hint }));

const base = [SQUARE.x * 64, SQUARE.y * 64], vaultBase = [VAULT.x * 64, VAULT.y * 64];
const world = ([x, y]) => [base[0] + x, base[1] + y], below = ([x, y]) => [vaultBase[0] + x, vaultBase[1] + y];
const zone = ([x, y]) => ({ minX: x, maxX: x + 63, minY: y, maxY: y + 63 }), ZONE = zone(base), VAULT_ZONE = zone(vaultBase);
const far = (x, y) => Math.hypot(x - MIDDLE[0], y - MIDDLE[1]), among = (list, x, y) => list.some(([a, b]) => a === x && b === y);
const inTunnel = (x, y) => Math.abs(x - MIDDLE[0]) <= TUNNEL && y > OUT_AT[1] + 1 && y < MIDDLE[1];
const walkable = (x, y) => (far(x, y) <= EDGE || inTunnel(x, y)) && !among([...FIRES, ...HEAPS], x, y);
const inVault = (x, y) => Math.max(Math.abs(x - MIDDLE[0]), Math.abs(y - MIDDLE[1])) <= ROOM - 0.9 && !among([...PILLARS, ...TORCHES], x, y);

module.exports = { SQUARE, MIDDLE, EDGE, NPC, RAGING, SIZE, EFFECTS, CRACKS, ARRIVAL, TUNNEL, OUT_AT, FIRES, HEAPS, VAULT, ROOM, STAIRS_AT, BELOW, ABOVE, PILLARS, TORCHES, LID, THINGS, MOUTH, OUT, STUCK, MOUTHS, ZONE, VAULT_ZONE, world, below, far, walkable, inVault };
