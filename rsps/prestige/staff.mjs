/**
 * The Dominion staff's own shape: two black branches wound round each other, twigs at the neck and
 * a crown of blades that go from black to the owner's colour at their tips. Made here from scratch.
 *
 * A place on the staff is [aside, forward, up], in the game's units (128 to a square) from the hand.
 */
import { add, build, cross, solid, unit, write } from "./shape.mjs";

const { cos, sin, PI } = Math;
/** Stand-ins for the colours, which each weapon paints over: two of bark, then a blade's from root to tip. */
export const BARK = [8001, 8002], BLADE = [8011, 8012, 8013, 8014];

/** A branch along a line, as thick as `sizes` says at each of its points. One of 0 is a tip. */
function branch(line, sizes, sides = 4, colour = (i) => BARK[i % 2]) {
  return solid(line.map((point, i) => {
    if (!sizes[i]) return [point];
    const along = unit(add(line[Math.min(i + 1, line.length - 1)], line[Math.max(i - 1, 0)], -1));
    const a = unit(cross(along, Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(along, a);
    return Array.from({ length: sides }, (_, s) => add(add(point, a, sizes[i] * cos((2 * PI * s) / sides)), b, sizes[i] * sin((2 * PI * s) / sides)));
  }), colour);
}

const FROM = -54, TO = 46, STEPS = 17;
/** One of the two branches of the shaft. They part below the hand and again under the crown. */
function strand(turn) {
  const line = [], sizes = [];
  for (let i = 0; i <= STEPS; i++) {
    const up = FROM + ((TO - FROM) * i) / STEPS, part = 1.9 + 4.6 * Math.exp(-(((up + 32) / 10) ** 2)) + 5.6 * Math.exp(-(((up - 26) / 9) ** 2));
    const angle = turn + ((up + 32) * PI) / 29;
    line.push([part * cos(angle), part * 0.8 * sin(angle), up]);
    sizes.push(up < -44 ? 2.2 : up > 14 ? 3.4 : 2.7);
  }
  return branch(line, sizes, 5);
}

const TWIGS = [
  [[[-2, 1, 40], [-10, 3, 45], [-14, 4, 53], [-11, 4, 61], [-16, 5, 70]], [3, 2.6, 2.2, 1.6, 0]],
  [[[-11, 4, 60], [-7, 5, 65], [-9, 6, 71]], [1.5, 1.1, 0]],
  [[[-2, -1, 36], [-14, -3, 38], [-20, -4, 45], [-26, -4, 46]], [2.8, 2.2, 1.6, 0]],
  [[[2, -1, 39], [13, -2, 42], [20, -3, 50], [27, -3, 50], [32, -4, 45]], [3, 2.6, 2, 1.5, 0]],
  [[[13, -2, 42], [20, -1, 38], [21, 0, 30]], [1.9, 1.4, 0]],
  [[[1, 2, 38], [3, 10, 43], [1, 14, 51], [4, 13, 58]], [2.6, 2.1, 1.6, 0]],
  [[[-1, -2, 38], [-3, -10, 42], [-1, -14, 49], [-5, -14, 56]], [2.6, 2.1, 1.6, 0]],
];

/** The crown's middle, up from the hand, and how far its opening is from that to a side and to the top. */
const CROWN = 58, WIDE = 12, HIGH = 17;
const onRim = (degrees, by = 1) => [WIDE * by * sin((degrees * PI) / 180), 0, CROWN + HIGH * by * cos((degrees * PI) / 180)];
/** The blades to each side: where on the rim, how far they lean from straight up, and their length. */
const FAN = [[25, 7, 37], [66, 21, 36], [105, 41, 31]];
/** How far along a blade each of its rings is, how wide, how thick, and how far it bends in to the middle. The last is the tip. */
const EDGE = [[0, 3.2, 2, 0], [0.34, 5.2, 2.3, -0.6], [0.56, 5.4, 1.9, -0.4], [0.78, 3.9, 1.3, 1.6], [1, 0, 0, 5]];
function blade([degrees, degreesOver, length], way) {
  const lean = (degreesOver * way * PI) / 180, out = [sin(lean), 0, cos(lean)], side = [cos(lean), 0, -sin(lean)], root = onRim(degrees * way);
  return solid(EDGE.map(([along, wide, thick, bend]) => {
    const middle = add(add(root, out, length * along), side, -bend * way);
    return wide ? [add(middle, side, wide), add(middle, [0, 1, 0], thick), add(middle, side, -wide), add(middle, [0, 1, 0], -thick)] : [middle];
  }), (i) => BLADE[i], true);
}
/** What the blades grow from: a cup under the crown, thick at its foot and open at the top. */
function cup() {
  const line = Array.from({ length: 11 }, (_, i) => onRim(80 + 20 * i, i % 10 ? 1 : 1.12));
  return branch(line, [0, 2.4, 3, 3.6, 4.6, 5.4, 4.6, 3.6, 3, 2.4, 0], 4, () => BLADE[0]);
}
/** The foot: an open diamond with a point to each side and a long one below. */
const FOOT = [1, -1].flatMap((way) => [
  [[[0, 0, -50], [way * 6, 0, -58], [0, 0, -67]], [2.2, 2.4, 2.4]],
  [[[way * 5, 0, -58], [way * 13, 0, -54]], [2.8, 0]],
]).concat([[[[0, 0, -64], [0, 0, -68], [0, 0, -84]], [2.4, 3.6, 0]]]);

const PARTS = [strand(0), strand(PI), ...[...TWIGS, ...FOOT].map(([line, sizes]) => branch(line, sizes)), cup(), ...FAN.flatMap((one) => [blade(one, 1), blade(one, -1)])];

/** The label of a held weapon, as on the game's own staffs. */
const HELD = 50;
/** Where the hand is on a man and on a woman. The staff's top is to the back of the game's own space, and its crown is turned to face whoever stands in front. */
const held = (x, y) => write(build(PARTS, ([aside, forward, up]) => [x + forward, y - aside, -up]), HELD);
const slant = Math.SQRT1_2, MIDDLE = 14;
/** The three files, by name. In the bag it lies from corner to corner. */
export const MODELS = {
  drop: write(build(PARTS, ([aside, forward, up]) => [(up - MIDDLE - aside) * slant, forward, (up - MIDDLE + aside) * slant])),
  equip: held(-31, -95),
  "equip-female": held(-27, -90),
};
