/**
 * The Dominion staff's own shape: two black branches wound round each other, twigs at the neck and
 * a crown of blades that go from black to the owner's colour at their tips. Made here from scratch.
 *
 * A place on the staff is [aside, forward, up], in the game's units (128 to a square) from the hand.
 */
const { cos, sin, PI, hypot } = Math;
/** Stand-ins for the colours, which each weapon paints over: two of bark, then a blade's from root to tip. */
export const BARK = [8001, 8002], BLADE = [8011, 8012, 8013, 8014];

const add = (a, b, by = 1) => a.map((n, i) => n + b[i] * by);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const size = hypot(...a) || 1; return a.map((n) => n / size); };

/** A closed shape through `rings` of points, each as many or just one. `colour(i)` is for the stretch after ring i. */
function solid(rings, colour, flat = false) {
  const points = rings.flat(), starts = [], faces = [];
  rings.reduce((at, ring) => { starts.push(at); return at + ring.length; }, 0);
  const at = (ring, i) => starts[ring] + (i % rings[ring].length);
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let i = 0; i < Math.max(rings[r].length, rings[r + 1].length); i++) {
      if (rings[r].length > 1) faces.push([at(r, i), at(r, i + 1), at(r + 1, i), colour(r)]);
      if (rings[r + 1].length > 1) faces.push([at(r, i + 1), at(r + 1, i + 1), at(r + 1, i), colour(r)]);
    }
  }
  for (let i = 1; i + 1 < rings[0].length; i++) faces.push([at(0, 0), at(0, i + 1), at(0, i), colour(0)]);
  const last = rings.length - 1;
  for (let i = 1; i + 1 < rings[last].length; i++) faces.push([at(last, 0), at(last, i), at(last, i + 1), colour(last - 1)]);
  return { points, faces, flat };
}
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

/** The whole staff, each point put through `place`, with every face looking outward. */
function build(place) {
  const points = [], faces = [], flat = [];
  for (const part of PARTS) {
    const put = part.points.map((point) => place(point).map(Math.round)), first = points.length;
    const volume = part.faces.reduce((sum, [a, b, c]) => sum + dot(put[a], cross(put[b], put[c])), 0);
    points.push(...put);
    for (const [a, b, c, colour] of part.faces) {
      faces.push([...(volume < 0 ? [a, c, b] : [a, b, c]).map((n) => n + first), colour]);
      flat.push(part.flat ? 1 : 0);
    }
  }
  return { points, faces, flat };
}

/** Writes a shape as one of the game's model files. `label` is the part of the body it moves with, if any. */
function write({ points, faces, flat }, label = null) {
  const short = (n) => [(n >> 8) & 255, n & 255], step = (n) => (n >= -64 && n < 64 ? [n + 64] : short(n + 49152));
  const each = (list, make) => list.flatMap((item, i) => make(item, i));
  const moved = points.map((point, i) => point.map((n, axis) => n - (points[i - 1]?.[axis] ?? 0)));
  const axes = [0, 1, 2].map((axis) => each(moved, (by) => (by[axis] ? step(by[axis]) : [])));
  const corners = faces.flatMap((face) => face.slice(0, 3)), turns = each(corners, (n, i) => step(n - (corners[i - 1] ?? 0)));
  const labels = label === null ? [] : points.map(() => label);
  return Uint8Array.from([
    ...moved.map((by) => by.reduce((flags, n, axis) => (n ? flags | (1 << axis) : flags), 0)), ...flat, ...faces.map(() => 1), ...labels,
    ...turns, ...faces.flatMap((face) => short(face[3])), ...axes.flat(), 0,
    ...short(points.length), ...short(faces.length), 0, 1, PRIORITY, 0, 0, 0, label === null ? 0 : 1, 0,
    ...[...axes, turns, [], labels].flatMap((bytes) => short(bytes.length)), 255, 253,
  ]);
}

/** What the game draws in front of what, and the label of a held weapon. Both as on its own staffs. */
const PRIORITY = 10, HELD = 50;
/** Where the hand is on a man and on a woman. The staff's top is to the back of the game's own space, and its crown is turned to face whoever stands in front. */
const held = (x, y) => write(build(([aside, forward, up]) => [x + forward, y - aside, -up]), HELD);
const slant = Math.SQRT1_2, MIDDLE = 14;
/** The three files, by name. In the bag it lies from corner to corner. */
export const MODELS = {
  drop: write(build(([aside, forward, up]) => [(up - MIDDLE - aside) * slant, forward, (up - MIDDLE + aside) * slant])),
  equip: held(-31, -95),
  "equip-female": held(-27, -90),
};
