/**
 * The pictures of the icons, as the game sends them to its players. The game page draws a `shape` itself, as sharp as
 * the screen allows (see icons/edits.mjs); `rgba` is made of dots, as the game's own are.
 */

/** The game lets a world send its own chat pictures, numbered up to 255. */
const DOTS = 200;
/** The dot of a prestige. `#` edge, `1` the shine, `2` the metal. The bare rows and columns keep it level with the letters and off the name. */
const DOT = [
  ".###..",
  "#122#.",
  "#222#.",
  "#222#.",
  ".###..",
  "......",
  "......",
];
const METALS = [
  { "#": [92, 48, 20], 1: [255, 200, 150], 2: [205, 124, 62] },
  { "#": [84, 94, 106], 1: [255, 255, 255], 2: [196, 206, 218] },
  { "#": [120, 78, 8], 1: [255, 246, 176], 2: [250, 200, 48] },
];
const dots = METALS.map((metal, i) => ({
  frame: DOTS + i, width: DOT[0].length, height: DOT.length,
  rgba: Buffer.from(DOT.flatMap((row) => [...row].flatMap((dot) => (metal[dot] ? [...metal[dot], 255] : [0, 0, 0, 0])))).toString("base64"),
}));

/** The Veteran's wings, on a sheet 100 wide and 66 high: the V they join in, and the three feathers of the left one. */
const SHEET = { width: 100, height: 66 };
const V = [[0, 0], [33, 19], [50, 48], [67, 19], [100, 0], [98, 6], [93, 12], [72, 24], [50, 66], [28, 24], [7, 12], [2, 6]];
const FEATHERS = [
  [[5, 14.5], [26, 26], [31, 35], [17, 30], [9, 22]],
  [[12, 28.5], [33, 38], [37, 46], [24, 42.5], [16, 36]],
  [[23, 44.5], [38.5, 49], [42, 56], [32, 54.5], [26, 50]],
];
const WINGS = [V, ...FEATHERS, ...FEATHERS.map((feather) => feather.map(([x, y]) => [SHEET.width - x, y]))];
const near = (n) => Math.round(n * 100) / 100;
/** The wings `width` wide, standing on the line of the letters, with `gap` free after them. */
function wings(frame, width, fill, gap = 0) {
  const size = width / SHEET.width, height = Math.ceil(SHEET.height * size);
  return { frame, width: width + gap, height, shape: WINGS.map((points) => ({ fill, points: points.map(([x, y]) => [near(x * size), near(height - (SHEET.height - y) * size)]) })) };
}
/** A round coin: rings of [colour, how far from the middle], and where its middle is. */
const coin = (frame, rings) => ({ frame, width: 22, height: 22, shape: rings.map(([fill, far, x = 11, y = 11]) => ({ fill, points: Array.from({ length: 32 }, (_, i) => [near(x + far * Math.cos((i * Math.PI) / 16)), near(y + far * Math.sin((i * Math.PI) / 16))]) })) });
const hex = (rgb) => `#${rgb.map((part) => part.toString(16).padStart(2, "0")).join("")}`;

const SHUT = "#4f473d", SHUT_EDGE = "#3a332b";
/** Darker before a name, where they lie on the pale chat, than on the dark page. */
const ROWS = [
  ...dots,
  wings(203, 19, "#56647e", 3), wings(204, 19, "#dc8600", 3),
  wings(210, 32, SHUT), wings(211, 32, "#c4ccd8"), wings(212, 32, "#f6b21c"),
  coin(213, [[SHUT_EDGE, 9], [SHUT, 7.5]]),
  ...METALS.map((metal, i) => coin(214 + i, [[hex(metal["#"]), 9], [hex(metal[2]), 7.5], [hex(metal[1]), 2.2, 8, 8]])),
];

module.exports = { DOTS, ROWS };
