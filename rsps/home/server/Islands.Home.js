/**
 * Home: five islands in the sky, joined by bridges and by one that goes around in a circle, and where everything on them stands. Both the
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
const MAIN = { name: "main", x: 160, y: 138, r: 32, seed: 1 };
const TEMPLE = { name: "temple", x: 160, y: 207, r: 26, seed: 4 };
const WEST = { name: "west", x: 97, y: 138, r: 20, seed: 2 };
const EAST = { name: "east", x: 231, y: 138, r: 28, seed: 5 };
const SOUTH = { name: "south", x: 160, y: 69, r: 26, seed: 3 };
const ISLANDS = [MAIN, TEMPLE, WEST, EAST, SOUTH];

const on = (island, dx, dy) => [island.x + dx, island.y + dy];
/** Which way something looks: how far it is turned, and the game's number for a person who looks there. */
const FACING = { S: { turn: 0, person: 6, step: [0, -1] }, W: { turn: 1, person: 3, step: [-1, 0] }, N: { turn: 2, person: 1, step: [0, 1] }, E: { turn: 3, person: 4, step: [1, 0] } };

/** Turns a step in a thing's own directions (its front to the south) to how it stands. */
function turned([x, y], facing) {
  return { S: [x, y], W: [y, -x], N: [-x, -y], E: [-y, x] }[facing];
}

/** An exchange stand in each corner of the square: [middle, front, exchange clerk, banker]. */
const STANDS = [[-17, -14, "E", 2148, 1633], [17, -14, "W", 2149, 1634], [-17, 14, "E", 2150, 3089], [17, 14, "W", 2151, 1633]]
  .map(([dx, dy, facing, clerk, banker]) => ({ at: on(MAIN, dx, dy), facing, clerk, banker }));
/** In a stand's own directions: where each of the two is, and the counter in front of them. */
const CLERK = [-1, 0], BANKER = [1, 0], COUNTER = -1;
const BOOTHS = { exchange: 10061, bank: 10060 };

/** Stalls to steal from: baker's, silk, silver, gem. */
const STALLS = [[11730, -16, -8, "S"], [11729, -10, -8, "S"], [11734, -16, -16, "N"], [11731, -10, -16, "N"]].map(([id, dx, dy, facing]) => ({ id, at: on(EAST, dx, dy), facing }));

/** What a player can use, by the middle of where it stands. */
const POOL = { id: 29241, at: on(EAST, 0, 0) };
const ALTAR = { id: 409, at: on(EAST, 0, 11), facing: "S" };
const OCCULT = { id: 31858, at: on(EAST, 11, 0), facing: "W" };
/** The obelisk's south-west corner: the Summoning plugin puts it there. */
const OBELISK = on(EAST, -1, -12), PIKKUPSTIX = on(EAST, 4, -10);

const ARRIVAL = on(MAIN, 0, -11);
const TURAEL = on(MAIN, -6, 0), DURADEL = on(MAIN, 6, 0), JON = on(MAIN, 5, -7);
/** The board of the Daily Oath (oath/server), a notice board of the game's own, west of the portal. */
const BOARD = { id: 32655, at: on(MAIN, -9, -10), facing: "S" };
/** The Dominion Guide, beside where players arrive. */
const GUIDE = on(MAIN, 2, -9);

/**
 * The temple, in tiles from its middle: a raised floor that only its steps lead up to, a hall with
 * a wall of one tile around it, columns, and the great tree that grew through the hall.
 */
const HALL = {
  floor: { x: 12, south: -9, north: 11 }, steps: { x: 5, long: 5 }, walls: { x: 7, south: -3, north: 10 }, door: 1, tree: [0, 8],
  columns: [[-11, -8], [-7, -8], [-3, -8], [3, -8], [7, -8], [11, -8], ...[-3, 2, 7].flatMap((y) => [[-11, y], [11, y]])],
};
const HALL_AT = on(TEMPLE, 0, 3);
/** The shops' hall is such a building too, turned around, with low walls and no tree: its front looks north, to the square. */
const MARKET_AT = on(SOUTH, 0, -3);
/** A place in a hall's own directions, as a tile of the land. */
const inHall = (at, [dx, dy]) => (at === MARKET_AT ? [at[0] - dx, at[1] - dy] : [at[0] + dx, at[1] + dy]);
/** Shops: [keeper, shop, where in the hall, which way they look]. They stand along its walls, and one at the far end. */
const SHOPS = [
  [2882, 9001, 5, -1, "E"], [2871, 9002, 5, 2, "E"], [2883, 9003, 5, 5, "E"], [11434, 9004, 0, 7, "N"], [1791, 9005, -5, 5, "W"], [1789, 9006, -5, 2, "W"], [8682, 9007, -5, -1, "W"],
].map(([keeper, shop, dx, dy, facing]) => ({ keeper, shop, facing, keeperAt: inHall(MARKET_AT, [dx, dy]) }));
/** The bridge in a circle around the square, through the four other islands: how far out its middle lies. */
const CIRCLE = 60;
const KING = [HALL_AT[0], HALL_AT[1] + 5];

/**
 * What we made that players can use: [piece, its number, tile of its middle, tiles wide, front, name, what one can do].
 * Numbers go down from the portal's, as the game can't send higher ones.
 */
const usable = (piece, down, at, size, facing, name, ...options) => ({ piece, id: PORTAL - down, at, size, facing, name, options });
/** On the square, to the left of where players arrive, so that the way to the fountain stays open. */
const GATE = usable("portal", 0, on(MAIN, -5, -10), 3, "S", "Portal", "Teleport");
const STATION = usable("upgrading", 1, on(WEST, 0, 0), 5, "E", "Upgrading station", "Upgrade");
/** Who takes things for upgrade tokens floats beside it. */
const MAGE = on(WEST, 2, 5);
/** What trains a skill for as long as a player stays, around the pool. */
const ETERNAL = [
  usable("eternalPond", 2, on(EAST, -12, 8), 3, "S", "Eternal pond", "Fish"),
  usable("eternalTree", 3, on(EAST, 12, 12), 3, "S", "Eternal tree", "Chop"),
  usable("eternalRock", 4, on(EAST, 12, -12), 3, "S", "Eternal rock", "Mine"),
  usable("eternalStall", 5, on(EAST, -12, -12), 3, "N", "Eternal stall", "Steal-from"),
  usable("eternalFlame", 6, on(EAST, 0, 18), 3, "S", "Eternal flame", "Cook", "Burn"),
  usable("eternalAnvil", 7, on(EAST, 18, 0), 3, "W", "Eternal anvil", "Smith", "Craft"),
  usable("eternalRift", 8, on(EAST, 0, -18), 3, "N", "Eternal rift", "Craft-runes"),
];
/** The lid over the cave under the temple, beside the hall. King Roald opens it: the Completionist cape's quest goes on below. */
const HATCH = usable("hatch", 9, inHall(HALL_AT, [9, 0]), 3, "S", "Stone lid", "Climb-down");
const USABLE = [GATE, STATION, ...ETERNAL, HATCH];
const world = ([x, y]) => [ORIGIN[0] + x, ORIGIN[1] + y];
/** The whole of home, sky included. */
const ZONE = { minX: ORIGIN[0], maxX: ORIGIN[0] + TILES - 1, minY: ORIGIN[1], maxY: ORIGIN[1] + TILES - 1 };

module.exports = {
  SQUARES, TILES, SKY, PORTAL, MAIN, TEMPLE, WEST, EAST, SOUTH, ISLANDS, FACING, turned, STANDS, CLERK, BANKER, COUNTER, BOOTHS, SHOPS, STALLS,
  POOL, ALTAR, OCCULT, OBELISK, PIKKUPSTIX, ARRIVAL, TURAEL, DURADEL, JON, HALL, HALL_AT, MARKET_AT, inHall, CIRCLE, KING, ZONE, world, ETERNAL, GATE, STATION, HATCH, MAGE, USABLE, GUIDE, BOARD,
};
