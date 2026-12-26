/** The dot before a prestiged player's name in the chat: bronze, silver or gold. */

/** The game lets a world send its own chat pictures, numbered up to 255. */
const FIRST = 200;
/** `#` edge, `1` the shine, `2` the metal. The bare rows and columns keep it level with the letters and off the name. */
const DOT = [
  ".###..",
  "#122#.",
  "#222#.",
  "#222#.",
  ".###..",
  "......",
  "......",
];
const COLOURS = [
  { "#": [92, 48, 20], 1: [255, 200, 150], 2: [205, 124, 62] },
  { "#": [84, 94, 106], 1: [255, 255, 255], 2: [196, 206, 218] },
  { "#": [120, 78, 8], 1: [255, 246, 176], 2: [250, 200, 48] },
];

/** Every picture, as the game sends them. */
const ROWS = COLOURS.map((colours, i) => ({
  frame: FIRST + i, width: DOT[0].length, height: DOT.length,
  rgba: Buffer.from(DOT.flatMap((row) => [...row].flatMap((dot) => (colours[dot] ? [...colours[dot], 255] : [0, 0, 0, 0])))).toString("base64"),
}));
/** The number of the picture for somebody who has prestiged `times` times. */
const iconOf = (times) => FIRST + times - 1;
const isOurs = (icon) => icon >= FIRST && icon < FIRST + ROWS.length;

module.exports = { ROWS, iconOf, isOurs };
