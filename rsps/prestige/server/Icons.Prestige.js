/** What stands before a prestiged player's name in the chat: a moon, and their title in small letters. Drawn here, dot by dot. */
const { RANKS } = require("./Ranks.Prestige");

/** The game lets a world send its own chat pictures, numbered up to 255 and at most this wide. */
const FIRST = 200, EACH = 4, WIDEST = 32, HEIGHT = 12;
const EDGE = [24, 16, 8];
/** Light and shade for each rank: bronze, silver, gold. */
const COLOURS = [[[232, 150, 86], [168, 92, 44]], [[232, 238, 244], [150, 164, 178]], [[255, 222, 96], [214, 152, 28]]];
const LETTERS = {
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"], O: [".##.", "#..#", "#..#", "#..#", "#..#", "#..#", ".##."], S: [".###", "#...", "#...", ".##.", "...#", "...#", "###."],
  a: ["....", "....", ".##.", "...#", ".###", "#..#", ".###"], d: ["...#", "...#", ".###", "#..#", "#..#", "#..#", ".###"], e: ["....", "....", ".##.", "#..#", "####", "#...", ".###"],
  g: ["....", "....", ".###", "#..#", "#..#", "#..#", ".###", "...#", ".##."], i: ["#", ".", "#", "#", "#", "#", "#"], l: ["#", "#", "#", "#", "#", "#", "#"],
  n: ["....", "....", "###.", "#..#", "#..#", "#..#", "#..#"], o: ["....", "....", ".##.", "#..#", "#..#", "#..#", ".##."], r: ["...", "...", "#.#", "##.", "#..", "#..", "#.."],
  v: [".....", ".....", "#...#", "#...#", ".#.#.", ".#.#.", "..#.."],
};

/** Colours the dots `lit(x, y)` and puts a dark edge around them. */
function paint(width, lit, [light, shade]) {
  const dots = Buffer.alloc(width * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < width; x++) {
    const on = lit(x, y), edge = !on && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => lit(x + dx, y + dy));
    if (on || edge) dots.set([...(on ? (y < 6 ? light : shade) : EDGE), 255], (y * width + x) * 4);
  }
  return { width, height: HEIGHT, dots };
}
const inside = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
/** A crescent with a star between its horns. */
const moon = (x, y) => (inside(x, y, 5.5, 5.5, 4.7) && !inside(x, y, 8, 4.3, 4)) || (Math.abs(x - 9) + Math.abs(y - 4) <= 1);

function word(text) {
  const lit = new Set();
  let at = 1;
  for (const letter of text) {
    LETTERS[letter].forEach((row, y) => [...row].forEach((dot, x) => { if (dot === "#") lit.add(`${at + x},${y + 2}`); }));
    at += LETTERS[letter][0].length + 1;
  }
  return { width: at + 2, lit: (x, y) => lit.has(`${x},${y}`) };
}
/** Cuts a picture into pieces the game takes. */
function pieces({ width, dots }) {
  const cut = [];
  for (let from = 0; from < width; from += WIDEST) {
    const wide = Math.min(WIDEST, width - from), piece = Buffer.alloc(wide * HEIGHT * 4);
    for (let y = 0; y < HEIGHT; y++) dots.copy(piece, y * wide * 4, (y * width + from) * 4, (y * width + from + wide) * 4);
    cut.push({ width: wide, height: HEIGHT, dots: piece });
  }
  return cut;
}

const PICTURES = RANKS.map(({ name }, i) => {
  const title = word(name);
  return [paint(13, moon, COLOURS[i]), ...pieces(paint(title.width, title.lit, COLOURS[i]))].map((picture, n) => ({ frame: FIRST + i * EACH + n, ...picture }));
});
/** Every picture, as the game sends them. */
const ROWS = PICTURES.flat().map(({ frame, width, height, dots }) => ({ frame, width, height, rgba: dots.toString("base64") }));
/** The numbers of a rank's pictures, in order; none without a rank. */
const iconsOf = (rank) => (PICTURES[rank - 1] ?? []).map(({ frame }) => frame);
const isOurs = (icon) => icon >= FIRST && icon < FIRST + RANKS.length * EACH;

module.exports = { ROWS, PICTURES, iconsOf, isOurs, EACH, WIDEST };
