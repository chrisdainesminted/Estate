/**
 * The pictures of the icons, as the game sends them to its players. The game page draws a `shape` itself, as sharp as
 * the screen allows (see icons/edits.mjs).
 */

/** The first prestige's gem. The game lets a world send its own chat pictures, numbered up to 255. */
const GEMS = 200;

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

/** A gem as somebody sees it who has prestiged once, twice, three times: its edge, and its faces from the top left to the bottom right. */
const STONES = [
  ["#4a1d0b", "#ffb45c", "#ffd79a", "#d9481f", "#f5772e"],
  ["#1c2f5c", "#7cccff", "#cdeeff", "#2f6fe0", "#559ff5"],
  ["#4d1450", "#ff93cc", "#ffd3ea", "#bd3ac9", "#f067ad"],
];
/** How the gem is cut, as parts of its height: half its width, and where it is widest. */
const CUT = { half: 0.27, waist: 0.54, heart: 0.63 };
/** A gem `height` high with an edge `edge` wide, in a picture `width` wide, with `gap` free after it. */
function gem(frame, height, [rim, ...faces], edge, { width = Math.ceil(2 * CUT.half * height), gap = 0 } = {}) {
  const half = CUT.half * height, up = CUT.waist * height, down = height - up, x = width / 2;
  // The faces end `edge` inside the outline: how far that is along the middle, and where the sides then meet.
  const top = (edge * Math.hypot(half, up)) / half, low = (edge * Math.hypot(half, down)) / half;
  const side = (up - top + down - low) / ((up + down) / half), y = top + (side * up) / half;
  const at = (dx, dy) => [near(x + dx), near(dy)];
  const T = at(0, top), B = at(0, height - low), L = at(-side, y), R = at(side, y), M = at(0, CUT.heart * height);
  // Each face lies over the one before, so that nothing shines through where they meet.
  return { frame, width: width + gap, height, shape: [
    { fill: rim, points: [at(0, 0), at(half, up), at(0, height), at(-half, up)] },
    { fill: faces[0], points: [T, R, B, L] }, { fill: faces[1], points: [T, R, B] },
    { fill: faces[2], points: [L, M, R, B] }, { fill: faces[3], points: [M, R, B] },
  ] };
}

/** A PNG of `icons/art`, 320 wide and 307 or 308 high, which the game page has too: `height` high, with `gap` free after it. */
const painted = (frame, name, height, gap = 0) => ({ frame, width: Math.ceil((height * 320) / 307) + gap, height, picture: `/icons/${name}.png` });

const SHUT = "#4f473d", NOT_YET = ["#3a332b", "#5a5146", "#645a4e", "#463f36", "#4f473d"];
/** Darker before a name, where they lie on the pale chat, than on the dark page. */
const ROWS = [
  ...STONES.map((stone, i) => gem(GEMS + i, 13, stone, 0.55, { width: 8, gap: 3 })),
  wings(203, 19, "#56647e", 3), wings(204, 19, "#dc8600", 3),
  wings(210, 32, SHUT), wings(211, 32, "#c4ccd8"), wings(212, 32, "#f6b21c"),
  ...[NOT_YET, ...STONES].map((stone, i) => gem(213 + i, 22, stone, 0.7)),
  ...["boss-slayer", "achiever"].flatMap((name, i) => [painted(205 + i, name, 14, 2), painted(217 + 2 * i, `${name}-not-yet`, 28), painted(218 + 2 * i, name, 28)]),
];

module.exports = { GEMS, ROWS };
