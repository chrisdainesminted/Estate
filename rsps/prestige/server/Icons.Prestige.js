/** The diamond before a prestiged player's name in the chat: bronze, silver or gold. Drawn here, dot by dot. */

/** The game lets a world send its own chat pictures, numbered up to 255. */
const FIRST = 200;
/** `#` edge, then the stone's facets from light to dark. */
const DIAMOND = [
  "..#######..",
  ".#1122233#.",
  "#112222333#",
  "#444444444#",
  "#112223344#",
  ".#1122334#.",
  "..#12234#..",
  "...#234#...",
  "....#3#....",
  ".....#.....",
];
const EDGE = [24, 16, 8];
const COLOURS = [
  { 1: [255, 206, 158], 2: [226, 146, 84], 3: [184, 104, 52], 4: [138, 74, 34] },
  { 1: [255, 255, 255], 2: [212, 222, 232], 3: [160, 174, 188], 4: [116, 130, 146] },
  { 1: [255, 246, 176], 2: [255, 214, 72], 3: [222, 162, 28], 4: [170, 114, 14] },
];

/** Every picture, as the game sends them. The bare column at the end keeps the name off the stone. */
const ROWS = COLOURS.map((colours, i) => {
  const width = DIAMOND[0].length + 1, dots = DIAMOND.flatMap((row) => [...row, "."].flatMap((dot) => (dot === "." ? [0, 0, 0, 0] : [...(colours[dot] ?? EDGE), 255])));
  return { frame: FIRST + i, width, height: DIAMOND.length, rgba: Buffer.from(dots).toString("base64") };
});
/** The number of the picture for somebody who has prestiged `times` times. */
const iconOf = (times) => FIRST + times - 1;
const isOurs = (icon) => icon >= FIRST && icon < FIRST + ROWS.length;

module.exports = { ROWS, iconOf, isOurs };
