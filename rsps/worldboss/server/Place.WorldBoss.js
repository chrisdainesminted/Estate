/**
 * The Fallen throne, the island where Solgrim fights, and where everything on it is. Both the server and the scripts that
 * make it (worldboss/throne.mjs) read this. Tiles are counted from the south-west corner of its map square.
 */
const SQUARE = { x: 82, y: 60 }, MIDDLE = [32, 32];
/** The island for home's own rock (home/pieces.mjs): how far its coast is from its middle, and how far one can walk. */
const ISLAND = { x: MIDDLE[0], y: MIDDLE[1], r: 17, seed: 5, name: "throne" }, EDGE = 14.6;
/** The gold rings in the floor, by how far from the middle they are. Whoever stands on one is safe from the Eclipse. */
const RINGS = [6.4, 10.6], RING_WIDE = 1.1, FLOOR = 12.1;
/** Pillars all around: which way from the middle in degrees against the clock from the east, how tall, and whether it still has its gold. */
const PILLARS = [[6, 8.5, true], [32, 5, false], [58, 8.5, true], [83, 3, false], [109, 8.5, true], [134, 6, false], [160, 8.5, true], [186, 3, false], [211, 5, false], [237, 6, false], [303, 3, false], [329, 6, false]]
  .map(([angle, tall, gold]) => ({ at: [MIDDLE[0] + Math.round(Math.cos((angle * Math.PI) / 180) * 12.6), MIDDLE[1] + Math.round(Math.sin((angle * Math.PI) / 180) * 12.6)], tall, gold }));
/** Where players arrive: in the south, where there are no pillars. */
const ARRIVAL = [32, 19];
/** The sky over it, and the one of the Eclipse. */
const SKY = 1_700_002, ECLIPSE = 1_700_003;
const SOLGRIM = 40_002, SOLGRIM_SIZE = 9;
/** The lights of his fight. */
const EFFECTS = { burst: 14_005, blaze: 14_006, flame: 14_007, star: 14_008, bolt: 14_009, shadow: 14_010, glint: 14_011 };
/** His Eclipse: up as one of the game's movements has it, a wait in the dark (in steps of 20 ms), and down as another. */
const FLIGHT = { id: 35_030, up: 7906, down: 7908, wait: 44 };

const base = [SQUARE.x * 64, SQUARE.y * 64];
const world = ([x, y]) => [base[0] + x, base[1] + y];
const ZONE = { minX: base[0], maxX: base[0] + 63, minY: base[1], maxY: base[1] + 63 };
/** How far the middle of a tile is from the middle of the island, in tiles. */
const far = (x, y) => Math.hypot(x - MIDDLE[0], y - MIDDLE[1]);
const onRing = (x, y) => RINGS.some((ring) => Math.abs(far(x, y) - ring) <= RING_WIDE / 2 + 0.2);
const walkable = (x, y) => far(x, y) <= EDGE && !PILLARS.some(({ at }) => at[0] === x && at[1] === y);

module.exports = { SQUARE, MIDDLE, ISLAND, EDGE, RINGS, RING_WIDE, FLOOR, PILLARS, ARRIVAL, SKY, ECLIPSE, SOLGRIM, SOLGRIM_SIZE, EFFECTS, FLIGHT, ZONE, world, far, onRing, walkable };
