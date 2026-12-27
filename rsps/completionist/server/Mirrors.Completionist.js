/** The mirrors at the tomb of the Keeper of Light, as a puzzle: where the light goes, and when it is solved. Nothing here touches the game. */
/** Places in the puzzle are [column, row], from the south-west. The tomb lies east of it, beside row 1. */
const COLUMNS = 6, ROWS = 4, TOMB = [COLUMNS, 1];
const EAST = [1, 0], NORTH = [0, 1], WEST = [-1, 0], SOUTH = [0, -1];

/** Where the light goes from `from`, heading `way`, past mirrors that each lean one way (/, false) or the other (\, true). Answers the places it passes and whether it ends on the tomb. */
function trace(mirrors, leans, from, way) {
  const known = new Map(mirrors.map(([x, y], i) => [`${x},${y}`, i])), path = [from];
  let [x, y] = from, [dx, dy] = way;
  for (let i = 0; i < COLUMNS * ROWS * 4; i++) {
    x += dx; y += dy;
    path.push([x, y]);
    if (x === TOMB[0] && y === TOMB[1]) return { path, tomb: true };
    if (x < 0 || y < 0 || x >= COLUMNS || y >= ROWS) return { path, tomb: false };
    const mirror = known.get(`${x},${y}`);
    if (mirror !== undefined) [dx, dy] = leans[mirror] ? [-dy, -dx] : [dy, dx];
  }
  return { path, tomb: false };
}
const passes = (path, [x, y]) => path.some(([a, b]) => a === x && b === y);
/** The light of a round: its path, which crystals it lights, and whether that opens a seal. */
function shine({ from, way, crystals }, mirrors, leans) {
  const { path, tomb } = trace(mirrors, leans, from, way), lit = crystals.map((at) => passes(path, at));
  return { path, tomb, lit, solved: tomb && lit.every(Boolean) };
}

/** Where the mirrors stand, how they lean at first, and the three rounds: where the sun comes in, which way it goes, and the crystals its light has to cross. */
const MIRRORS = [[0, 3], [5, 0], [3, 2], [3, 0], [2, 0], [0, 0], [3, 3], [2, 1], [2, 2], [5, 1], [4, 3], [5, 2]];
const START = [..."010100000100"].map((lean) => lean === "1");
const ROUNDS = [
  { from: [3, -1], way: NORTH, crystals: [[4, 0]] },
  { from: [0, ROWS], way: SOUTH, crystals: [[4, 2], [1, 3]] },
  { from: [-1, 1], way: EAST, crystals: [[1, 3], [0, 2], [2, 3]] },
];

module.exports = { MIRRORS, START, ROUNDS, COLUMNS, ROWS, TOMB, EAST, NORTH, WEST, SOUTH, trace, shine };
