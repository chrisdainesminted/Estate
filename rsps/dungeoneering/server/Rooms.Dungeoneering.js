/**
 * Where each dungeon room is on the 2010 map, and where its doors are. Rooms are 16 x 16 tiles
 * and stand side by side in chunks of 8 tiles; the five themes repeat the same rooms further north.
 *
 * Directions count clockwise from the west, so turning a room once adds 1.
 */
const WEST = 0, NORTH = 1, EAST = 2, SOUTH = 3;
const STEP = [[-1, 0], [0, 1], [1, 0], [0, -1]];
const LETTER = { W: WEST, N: NORTH, E: EAST, S: SOUTH };
const sides = (letters) => [...letters].map((letter) => LETTER[letter]);

const FROZEN = 0, ABANDONED = 1, FURNISHED = 2, OCCULT = 3, WARPED = 4;
const THEMES = ["Frozen", "Abandoned", "Furnished", "Occult", "Warped"];

/** The theme of a floor, 1 to 60. */
function themeOf(floor) {
  if (floor <= 11) return FROZEN;
  if (floor <= 17) return ABANDONED;
  if (floor <= 29) return FURNISHED;
  if (floor <= 35) return ABANDONED;
  if (floor <= 47) return OCCULT;
  return WARPED;
}

/** chunk x -> "chunk y, doors, where a key lies" for every ordinary room, in the frozen theme. */
const NORMAL = {
  8: "240 S 3,7 | 242 SW 3,12 | 244 NS 3,12 | 246 NSW 4,13 | 248 NSWE 3,12 | 256 S 12,12 | 258 SW 12,12 | 260 NS 11,6 | 262 NSW 12,6 | 264 NSWE 12,12",
  10: "240 S 3,3 | 242 SW 7,12 | 244 NS 2,4 | 246 NSW 2,12 | 248 NSWE 2,12 | 256 S 8,12 | 258 SW 12,2 | 260 NS 3,4 | 262 NSW 7,8 | 264 NSWE 5,10",
  12: "240 S 3,7 | 242 SW 11,7 | 244 NS 3,12 | 246 NSW 10,7 | 248 NSWE 10,7 | 256 S 9,7 | 258 SW 3,6 | 260 NS 4,10 | 262 NSW 9,7 | 264 NSWE 3,6",
  14: "240 S 7,10 | 256 S 4,13 | 258 SW 12,9 | 260 NS 12,13 | 262 NSW 7,7 | 264 NSWE 11,13",
  16: "240 S 7,10 | 256 S 4,12 | 258 SW 7,11 | 260 NS 4,3 | 262 NSW 7,8 | 264 NSWE 7,7",
  18: "240 S 7,10 | 260 NS 5,12 | 264 NSWE 3,12",
  20: "240 S 9,13 | 258 SW 11,9",
  22: "240 S 8,9 | 256 S 7,10 | 258 SW 11,10 | 260 NS 7,8 | 262 NSW 7,7 | 264 NSWE 7,7",
  24: "242 SW 7,7 | 258 SW 12,10 | 264 NSWE 7,7",
  26: "242 SW 9,9", 28: "246 NSW 11,8", 30: "244 NS 3,6", 32: "244 NS 3,12", 34: "242 SW 12,12", 36: "248 NSWE 2,13", 38: "246 NSW 12,10",
  40: "244 NS 3,12", 42: "244 NS 7,7", 44: "244 NS 7,7", 46: "244 NS 7,7", 48: "244 NS 7,7", 50: "244 NS 7,7",
  52: "240 S 7,11", 54: "240 S 8,11", 56: "240 S 3,10", 58: "240 S 3,12", 60: "240 S 9,12",
  62: "240 S 12,12 | 242 SW 13,11 | 244 NS 2,3 | 246 NSW 13,11 | 248 NSWE 2,3",
  64: "240 S 2,12 | 242 SW 7,12 | 244 NS 13,12 | 246 NSW 7,7 | 248 NSWE 7,7",
  66: "240 S 8,10 | 242 SW 12,12 | 244 NS 3,4 | 246 NSW 12,12 | 248 NSWE 3,3",
  68: "240 S 3,7 | 242 SW 12,8 | 244 NS 5,8 | 246 NSW 5,8",
  70: "240 S 8,12 | 242 SW 11,10 | 244 NS 8,7 | 246 NSW 8,7",
  72: "240 S 12,7 | 242 SW 9,12 | 244 NS 10,8 | 246 NSW 11,8 | 248 NSWE 8,5",
  74: "240 S 4,10 | 242 SW 3,6 | 244 NS 7,5 | 246 NSW 3,7 | 248 NSWE 2,6",
  76: "240 S 8,7 | 242 SW 11,9 | 244 NS 7,7 | 246 NSW 7,7 | 248 NSWE 7,11",
  78: "240 S 3,4 | 242 SW 12,12 | 244 NS 12,12 | 246 NSW 12,3 | 248 NSWE 2,3",
};
const NORMAL_ROOMS = Object.entries(NORMAL).flatMap(([x, list]) => list.split(" | ").map((room) => {
  const [y, doors, spot] = room.split(" ");
  return { kind: "normal", chunkX: Number(x), chunkY: Number(y), perTheme: 48, doors: sides(doors), key: spot.split(",").map(Number) };
}));

const START_ROOMS = [[632, "WNES"], [624, "S"], [626, "WS"], [630, "WNS"]]
  .map(([chunkY, doors]) => ({ kind: "start", chunkX: 14, chunkY, perTheme: 16, doors: sides(doors), key: [7, 1] }));

/** The way in is always the south door. Each puzzle has a room for each of these sets of doors. */
const PUZZLE_DOORS = ["SW", "SE", "SN", "SNW", "SEW", "SEN", "SENW"];
/** puzzle -> its chunk x and where a key lies in each of its seven rooms (one spot when it's always the same). */
const PUZZLES = {
  crystals: [12, "13,5"], maze: [20, "7,8"], tiles: [24, "1,3 1,12 1,3 14,11 14,11 1,9 1,3"],
  camp: [26, "6,14 10,2 14,6 5,12 13,10 3,5 13,10"], ferret: [32, "2,1"], levers: [38, "1,5 10,14 1,5 10,14 1,5 10,14 1,5"],
  statues: [42, "1,3"], roots: [50, "9,10 6,7 13,12 12,12 3,6 2,11 3,11"], poltergeist: [52, "1,10 2,10 3,5 2,4 13,4 2,12 3,4"],
  ghost: [60, "2,3 3,5 3,5 2,2 3,3 2,2 4,3"], flow: [66, "3,3 2,12 2,2 4,2 3,3 2,2 2,2"],
  recess: [68, "2,3 2,3 2,3 2,3 2,3 2,5 2,3"], sliding: [76, "1,2 13,7 1,2 13,7 1,2 13,7 1,2"],
  monoliths: [8, "4,4 4,4 4,4 4,4 4,4 4,4 4,5"], collapse: [10, "7,1"], ghosts: [14, "1,2 3,10 1,3 1,3 1,3 1,3 3,3"], threeStatues: [16, "8,7"], follow: [18, "7,6"],
  themed: [22, "8,1 8,1 8,1 1,8 14,8 14,8 8,14"], tenStatues: [28, "7,8"], lodestone: [30, "10,1"], grooves: [34, "11,11"], agility: [36, "4,2"],
  barrels: [40, "6,11"], trap: [44, "7,7 8,7 7,7 7,7 7,8 7,7 8,6"], construct: [46, "8,6"], hoardstalker: [48, "7,8"], keystone: [54, "9,7 6,2 10,2 6,2 6,2 6,2 9,2"],
  grapple: [56, "6,2 2,2 5,1 7,2 6,1 13,1 6,1"], pondskaters: [58, "2,2 2,2 14,8 1,6 13,7 2,2 13,2"], planks: [62, "6,1 6,1 6,1 6,1 7,2 6,1 6,1"],
  statueBridge: [64, "13,2 9,2 4,1 6,1 9,2 8,2 9,1"], winch: [70, "6,1 1,3 9,1 9,2 8,2 6,1 8,2"], mercenary: [72, "12,13 3,11 2,13 4,4 4,2 3,4 2,3"],
  exiles: [74, "4,2 3,12 2,3 2,3 2,12 3,12 5,2"], ferrets: [78, "1,3 14,4 2,13 2,2 3,5 2,2 1,6"],
};
const PUZZLE_ROOMS = Object.entries(PUZZLES).flatMap(([puzzle, [chunkX, spots]]) => PUZZLE_DOORS.map((doors, i) => {
  const keys = spots.split(" ");
  return { kind: "puzzle", puzzle, chunkX, chunkY: 528 + 2 * i, perTheme: 16, doors: sides(doors), key: (keys[i] ?? keys[0]).split(",").map(Number) };
}));

/** boss -> the lowest floor it lives on, its room, and where it stands in it. */
const BOSS_ROOMS = {
  [FROZEN]: {
    astea: [1, 30, 624, 8, 12], behemoth: [1, 28, 624, 5, 10], icyBones: [1, 24, 626, 7, 11],
    icefiend: [3, 26, 626, 7, 11], planeFreezer: [6, 26, 624, 7, 11], bloodchiller: [9, 24, 624, 5, 10],
  },
  [ABANDONED]: {
    skinweaver: [12, 30, 640, 5, 2], geomancer: [12, 24, 640, 6, 8], bulwark: [12, 24, 642, 5, 10],
    cursebearer: [15, 26, 640, 6, 8], shadowForger: [30, 28, 640, 6, 6], pummeller: [33, 26, 642, 6, 8],
  },
  [FURNISHED]: {
    rammernaut: [18, 26, 656, 7, 7], stomp: [18, 30, 656, 6, 9], riftsplitter: [18, 28, 656, 6, 6],
    lexicus: [20, 26, 658, 8, 7], sagittare: [23, 24, 658, 6, 6], nightGazer: [26, 24, 656, 6, 6],
  },
  [OCCULT]: {
    trio: [36, 24, 672, 5, 6], runebound: [36, 26, 674, 6, 8], gravecreeper: [36, 28, 672, 5, 5],
    necrolord: [39, 30, 672, 7, 10], fleshSpoiler: [42, 24, 674, 8, 7], thunderous: [45, 26, 672, 5, 5],
  },
  [WARPED]: {
    gulega: [48, 26, 688, 8, 8], dreadnaut: [48, 28, 688, 7, 5], blink: [48, 24, 688, 5, 6],
    hopeDevourer: [51, 30, 688, 8, 6], worldGorger: [54, 26, 690, 5, 6], warmonger: [57, 24, 690, 6, 9],
  },
};

/** Rooms with a simpler start hall for the lower complexities stand to the west of the full one. */
const startShift = (complexity) => (complexity >= 5 ? 0 : complexity <= 2 ? -6 : -2 * (5 - complexity));

/** The south-west chunk of a room in a theme. */
function chunkOf(room, theme, complexity) {
  return [room.chunkX + (room.kind === "start" ? startShift(complexity) : 0), room.chunkY + (room.perTheme ?? 0) * theme];
}

/** Every way to turn one of `rooms` so that its doors are on exactly these sides. */
function fitting(rooms, wanted) {
  const key = [...wanted].sort().join("");
  const out = [];
  for (const room of rooms) {
    if (room.doors.length !== wanted.length) continue;
    for (let turn = 0; turn < 4; turn++) {
      if (room.doors.map((side) => (side + turn) & 3).sort().join("") === key) out.push({ room, turn });
    }
  }
  return out;
}

/** Where the south-west tile of something `width` x `height` in a room ends up once the room is turned. */
function turnTile(x, y, turn, width = 1, height = 1) {
  switch (turn & 3) {
    case 0: return [x, y];
    case 1: return [y, 15 - x - (width - 1)];
    case 2: return [15 - x - (width - 1), 15 - y - (height - 1)];
    default: return [15 - y - (height - 1), x];
  }
}

module.exports = {
  WEST, NORTH, EAST, SOUTH, STEP, FROZEN, ABANDONED, FURNISHED, OCCULT, WARPED, THEMES,
  NORMAL_ROOMS, START_ROOMS, PUZZLES, PUZZLE_ROOMS, BOSS_ROOMS, themeOf, chunkOf, fitting, turnTile,
};
