/**
 * Home: five islands in the sky, joined by bridges, and where everything on them stands. Both the
 * server and the script that makes the land (home/land.mjs) read this, so they can't disagree.
 * Places are tiles from the south-west corner of the land; `world` turns one into a real tile.
 */
/** The land's first map square, and how many it is wide and high. The game has nothing here. */
const SQUARES = { x: 70, y: 60, size: 5 };
const TILES = SQUARES.size * 64;
const ORIGIN = [SQUARES.x * 64, SQUARES.y * 64];
const SKY = 1_700_001;
/** The portal's own number: the highest that the game can still send in a message. */
const PORTAL = 65_534;

/** Middle tile, radius, and a number that shapes the coast. */
const MAIN = { name: "main", x: 160, y: 138, r: 43, seed: 1 };
const TEMPLE = { name: "temple", x: 160, y: 229, r: 34, seed: 4 };
const WEST = { name: "west", x: 76, y: 138, r: 26, seed: 2 };
const EAST = { name: "east", x: 244, y: 138, r: 26, seed: 5 };
const SOUTH = { name: "south", x: 160, y: 60, r: 21, seed: 3 };
const ISLANDS = [MAIN, TEMPLE, WEST, EAST, SOUTH];

const on = (island, dx, dy) => [island.x + dx, island.y + dy];
/** Which way something looks: how far it is turned, and the game's number for a person who looks there. */
const FACING = { S: { turn: 0, person: 6, step: [0, -1] }, W: { turn: 1, person: 3, step: [-1, 0] }, N: { turn: 2, person: 1, step: [0, 1] }, E: { turn: 3, person: 4, step: [1, 0] } };

/** Turns a step in a thing's own directions (its front to the south) to how it stands. */
function turned([x, y], facing) {
  return { S: [x, y], W: [y, -x], N: [-x, -y], E: [-y, x] }[facing];
}

/** An exchange stand in each corner of the square: [middle, front, exchange clerk, banker]. */
const STANDS = [[-22, -18, "E", 2148, 1633], [22, -18, "W", 2149, 1634], [-22, 18, "E", 2150, 3089], [22, 18, "W", 2151, 1633]]
  .map(([dx, dy, facing, clerk, banker]) => ({ at: on(MAIN, dx, dy), facing, clerk, banker }));
/** In a stand's own directions: where each of the two is, and the counter in front of them. */
const CLERK = [-1, 0], BANKER = [1, 0], COUNTER = -1;
const BOOTHS = { exchange: 10061, bank: 10060 };

/** Shops: [keeper, shop, south-west corner of the stall, front]. */
const SHOPS = [
  [2882, 9001, -15, -9, "E"], [2871, 9002, -17, -1, "E"], [2883, 9003, -15, 7, "E"], [11434, 9004, -8, 14, "S"], [1791, 9005, 1, 15, "S"], [1789, 9006, -8, -16, "N"], [8682, 9007, 1, -17, "N"],
].map(([keeper, shop, dx, dy, facing]) => {
  const at = on(WEST, dx, dy), behind = { S: [0, 2], N: [0, -1], W: [2, 0], E: [-1, 0] }[facing];
  return { keeper, shop, at, facing, keeperAt: [at[0] + behind[0], at[1] + behind[1]] };
});
/** Stalls to steal from: baker's, silk, silver, gem. */
const STALLS = [[11730, 10, 10, "S"], [11729, 15, 7, "S"], [11734, 10, -11, "N"], [11731, 15, -8, "N"]].map(([id, dx, dy, facing]) => ({ id, at: on(WEST, dx, dy), facing }));

/** What a player can use, by the middle of where it stands. */
const POOL = { id: 29241, at: on(EAST, 0, 0) };
const ALTAR = { id: 409, at: on(EAST, 0, 14), facing: "S" };
const OCCULT = { id: 31858, at: on(EAST, 14, 0), facing: "W" };
/** The obelisk's south-west corner: the Summoning plugin puts it there. */
const OBELISK = on(EAST, -1, -15), PIKKUPSTIX = on(EAST, 4, -13);
const PORTAL_AT = on(SOUTH, 0, -5);
const TUTOR = on(SOUTH, 6, -2);

const ARRIVAL = on(MAIN, 0, -14);
const TURAEL = on(MAIN, -8, 0), DURADEL = on(MAIN, 8, 0), JON = on(MAIN, 5, -8);

/**
 * The temple, in tiles from its middle: a raised floor that only its steps lead up to, a hall with
 * a wall of one tile around it, columns, and the great tree that grew through the hall.
 */
const HALL = {
  floor: { x: 12, south: -9, north: 11 }, steps: { x: 5, long: 5 }, walls: { x: 7, south: -3, north: 10 }, door: 1, tree: [0, 8],
  columns: [[-11, -8], [-7, -8], [-3, -8], [3, -8], [7, -8], [11, -8], ...[-3, 2, 7].flatMap((y) => [[-11, y], [11, y]])],
};
const HALL_AT = on(TEMPLE, 0, 3);
const KING = [HALL_AT[0], HALL_AT[1] + 5];

const world = ([x, y]) => [ORIGIN[0] + x, ORIGIN[1] + y];
/** The whole of home, sky included. */
const ZONE = { minX: ORIGIN[0], maxX: ORIGIN[0] + TILES - 1, minY: ORIGIN[1], maxY: ORIGIN[1] + TILES - 1 };

module.exports = {
  SQUARES, TILES, SKY, PORTAL, MAIN, TEMPLE, WEST, EAST, SOUTH, ISLANDS, FACING, turned, STANDS, CLERK, BANKER, COUNTER, BOOTHS, SHOPS, STALLS,
  POOL, ALTAR, OCCULT, OBELISK, PIKKUPSTIX, PORTAL_AT, TUTOR, ARRIVAL, TURAEL, DURADEL, JON, HALL, HALL_AT, KING, ZONE, world,
};
