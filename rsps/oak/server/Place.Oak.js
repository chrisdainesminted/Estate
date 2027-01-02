/** Where the Hollow Oak stands, and the numbers of everything that is its own. Both the server and what makes its looks (oak/tree.mjs) read this. */
/** The clearing is a copy of the Enchanted Valley, eight chunks wide from this corner. Places in it are counted from there. */
const CORNER = [3008, 4480], CHUNKS = 8;
/** The south-west tile of the oak, how wide it is, and where players arrive. */
const TREE = [26, 24], SIZE = 5, ARRIVAL = [28, 20];
/** The hollow trunk that leads in, in the Ent Dungeon, how wide it is and where players get back to. And the one that leads out. */
const TRUNK = [1593, 9896], WIDE = 3, OUTSIDE = [1594, 9899], WAY_OUT = [25, 17];
/** The oak asleep, in the three looks it has while it is cut down, and when it lies there; a root; the trunks; and the pet. */
const NPCS = { asleep: 40_020, tree: [40_021, 40_022, 40_023], fallen: 40_024, root: 40_025, trunk: 40_026, wayOut: 40_027 };
const PET = { item: 51_110, npc: 40_028, name: "Little oak", examine: "It is hollow, and quite proud of it.", called: "DOMINION_OAK" };
const MOVES = { stands: 35_040, wakes: 35_041, lies: 35_042, heaves: 35_043, falls: 35_044, rises: 35_045, sways: 35_046, breaks: 35_047, chips: 35_048 };
const EFFECTS = { crash: 14_030, branch: 14_031, chips: 14_032, root: 14_033 };

const middle = [TREE[0] + (SIZE - 1) / 2, TREE[1] + (SIZE - 1) / 2];
/** How far a tile is from the oak: nought is under it, one is beside it. */
const away = ([x, y]) => Math.max(0, Math.max(Math.abs(x - middle[0]), Math.abs(y - middle[1])) - (SIZE - 1) / 2);

module.exports = { CORNER, CHUNKS, TREE, SIZE, ARRIVAL, TRUNK, WIDE, OUTSIDE, WAY_OUT, NPCS, PET, MOVES, EFFECTS, middle, away };
