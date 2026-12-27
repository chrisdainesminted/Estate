/** The keepers' three runes: a dark stone each, with a sign of its own that glows. Made here from scratch. */
import { build, solid, write } from "../prestige/shape.mjs";
import { hsl } from "../home/shape.mjs";

const { cos, sin, PI } = Math;
const SIDE = 10, EDGE = [48, 45, 49, 46, 44, 49, 47, 45, 49, 46];
const hoop = (by, up) => EDGE.map((edge, i) => { const turn = (2 * PI * (i + 0.5)) / SIDE; return [edge * by * sin(turn) * 0.86, edge * by * cos(turn) * 1.08, up]; });
const LOW = 15, HIGH = 21;
/** A flat piece of a sign, its corners [aside, along] in order round it. */
const piece = (colour, ...corners) => solid([LOW, HIGH].map((up) => corners.map(([aside, along]) => [aside, along, up])), () => colour, true);
/** A line from one place to another, `wide` to each side. */
const line = (colour, [x, y], [a, b], wide = 4) => { const far = Math.hypot(a - x, b - y), dx = (-(b - y) / far) * wide, dy = ((a - x) / far) * wide; return piece(colour, [x + dx, y + dy], [a + dx, b + dy], [a - dx, b - dy], [x - dx, y - dy]); };
const stone = (hue, sign) => write(build([
  solid([hoop(0.9, 0), hoop(1, 7), hoop(0.94, 14), hoop(0.8, 18), [[0, 0, 18]]], (i) => hsl(hue, 1, [18, 26, 38, 24][i]), true), ...sign,
], ([aside, along, up]) => [aside, -up, along]));

const GREEN = hsl(20, 7, 74), PALE_GREEN = hsl(19, 6, 104), RED = hsl(0, 7, 56), PALE_RED = hsl(1, 7, 82), SAND = hsl(7, 7, 74), PALE_SAND = hsl(8, 6, 104);
const ring = (colour, size, wide, count = 8) => Array.from({ length: count }, (_, i) => { const at = (n) => [size * sin((2 * PI * n) / count), size * cos((2 * PI * n) / count)]; return line(colour, at(i), at(i + 1), wide); });
export const RUNE_MODELS = [
  // Life: a leaf on its stem.
  [1510007, "life", stone(22, [piece(GREEN, [0, 34], [13, 20], [17, 4], [9, -14], [0, -20], [-9, -14], [-17, 4], [-13, 20]), line(GREEN, [0, -18], [0, -34], 3), ...[[14, 4], [2, -8]].flatMap(([y, x]) => [line(PALE_GREEN, [0, y - 8], [9 + x / 3, y + 2], 1.6), line(PALE_GREEN, [0, y - 8], [-9 - x / 3, y + 2], 1.6)]), line(PALE_GREEN, [0, -18], [0, 26], 1.8)])],
  // Blood: a drop, and two more beside it.
  [1510008, "blood", stone(63, [piece(RED, [0, 34], [15, 4], [15, -10], [0, -22], [-15, -10], [-15, 4]), piece(PALE_RED, [0, 14], [6, 0], [0, -12], [-6, 0]), line(RED, [-24, -2], [-20, -24], 3), line(RED, [24, -2], [20, -24], 3)])],
  // Light: the sun over a line of sand.
  [1510009, "light", stone(6, [...ring(SAND, 15, 3.5).map((part) => ({ ...part, points: part.points.map(([x, y, z]) => [x, y + 6, z]) })), piece(PALE_SAND, [0, 13], [7, 6], [0, -1], [-7, 6]), line(SAND, [-24, -24], [24, -24], 4), line(SAND, [0, 28], [0, 36], 3)])],
].map(([id, name, bytes]) => ({ id, file: `dominion-runes/${name}.dat`, bytes }));
