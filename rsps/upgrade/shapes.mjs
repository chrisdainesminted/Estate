/** The upgrade token's and the rune shard's own shapes, to go with the ring of rune stones at home. Made here from scratch. */
import { build, solid, write } from "../prestige/shape.mjs";

const { cos, sin, PI } = Math;
/** The game writes a colour as one number: hue (0-63), how strong (0-7), how light (0-127). */
const hsl = (hue, strong, light) => (hue << 10) | (strong << 7) | light;
const BLACK = hsl(45, 1, 15), METAL = hsl(45, 1, 27), EDGE = hsl(46, 2, 48), LIT = hsl(49, 7, 88), HOT = hsl(48, 6, 112);
const DEEP = hsl(49, 7, 50), GLOW = hsl(49, 7, 84), PALE = hsl(48, 5, 108);

const round = (sides, size, up) => Array.from({ length: sides }, (_, i) => { const at = (2 * PI * i) / sides; return [size * sin(at), size * cos(at), up]; });
/** A flat piece with the corners [aside, along] in order round it, from `low` to `high`. */
const piece = (colour, low, high, ...corners) => solid([low, high].map((up) => corners.map(([aside, along]) => [aside, along, up])), () => colour, true);
/** It lies on the ground with its face up. */
const model = (parts) => write(build(parts, ([aside, along, up]) => [aside, -up, along]));

/** A black stone with six sides: its hoops, as [size, up, colour of what follows], and the light that comes through its cracks. */
const HOOPS = [[48, 0, BLACK], [54, 5, METAL], [52, 13, EDGE], [44, 19, BLACK], [0, 19, BLACK]];
export const TOKEN = model([
  solid(HOOPS.map(([size, up]) => (size ? round(6, size, up) : [[0, 0, up]])), (i) => HOOPS[i][2], true),
  piece(LIT, 18, 21, [-6, 44], [1, 46], [7, 18], [-3, 4], [6, -14], [-2, -46], [-9, -44], [-4, -14], [-13, 5], [-3, 20]),
  piece(HOT, 18, 22, [-9, 6], [-3, 4], [-34, -22], [-38, -16]),
  piece(LIT, 18, 21, [3, 18], [5, 11], [36, 18], [35, 24]),
  piece(LIT, 18, 21, [2, -8], [5, -15], [30, -30], [31, -24]),
]);

/** Three crystals grown together: [aside, how tall, how wide, how far it leans]. */
export const SHARD = model([[0, 50, 15, 0], [-19, 28, 10, 0.5], [18, 32, 11, -0.45]].map(([x, tall, wide, lean]) => {
  const put = ([a, b, c]) => [x + a * cos(lean) - b * sin(lean), a * sin(lean) + b * cos(lean) - 8, c + 12], hoop = (r, along) => round(5, r, 0).map(([a, b]) => put([a, along, b]));
  return solid([[put([0, -tall * 0.75, 0])], hoop(wide, -tall * 0.45), hoop(wide * 0.9, tall * 0.55), [put([0, tall, 0])]], (i) => [DEEP, GLOW, PALE][i], true);
}));
