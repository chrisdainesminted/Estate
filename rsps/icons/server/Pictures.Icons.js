/**
 * The pictures of the icons, as the game sends them to its players, who take numbers up to 255. The game page draws a `shape` itself, as sharp as
 * the screen allows (see icons/edits.mjs).
 */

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

/** As `wideAt` of icons/crisp.ts, by which the game page makes a picture smaller. */
const wideAt = (shape, height) => 2 * Math.round((height * shape - 1) / 2) + 1;
/** A PNG of `icons/art`, which the game page has too, by its shape (width for each height): `height` high, with `gap` free after it. */
const painted = (frame, name, shape, height, gap = 0) => ({ frame, width: wideAt(shape, height) + gap, height, picture: `/icons/${name}.png` });
const NARROW = 274 / 320, WIDE = 320 / 307, WINGS_WIDE = 100 / 66;
/** A prestige has a pair of wings for each time: the fewer, the wider for its height. */
const PRESTIGES = [293 / 320, 284 / 320, NARROW];

/** Before a name an icon is as tall as a capital letter, and a dot more above and below. */
const NAME = 12;

const SHUT = "#4f473d";
/** Darker before a name, where they lie on the pale chat, than on the dark page. */
const ROWS = [
  wings(210, 32, SHUT), ...["silver", "gold"].flatMap((metal, i) => [painted(203 + i, `veteran-${metal}-chat`, WINGS_WIDE, NAME, 2), painted(211 + i, `veteran-${metal}`, WINGS_WIDE, 21)]),
  painted(213, "prestige-not-yet", NARROW, 28),
  ...[["blue", 200, 214], ["red", 221, 227], ["gold", 224, 230]].flatMap(([gem, first, large]) => PRESTIGES.flatMap((shape, i) => [painted(first + i, `prestige-${i + 1}-${gem}`, shape, NAME, 2), painted(large + i, `prestige-${i + 1}-${gem}`, shape, 28)])),
  ...["boss-slayer", "achiever"].flatMap((name, i) => [painted(205 + i, name, WIDE, NAME, 2), painted(217 + 2 * i, `${name}-not-yet`, WIDE, 28), painted(218 + 2 * i, name, WIDE, 28)]),
];

module.exports = { ROWS };
