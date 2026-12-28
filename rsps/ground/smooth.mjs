// Turns land that was painted tile by tile into land with soft edges. All of our maps go through here.
import { FILED, GROUNDS } from "./grounds.mjs";

const ORDER = Object.keys(GROUNDS);

/** The part of a tile that its upper ground covers, for each shape the game knows, not turned. South-west is 0,0. */
const SHAPES = [
  [[0, 0], [1, 0], [1, 1], [0, 1]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [0.5, 1], [0, 1]], [[1, 0], [1, 1], [0.5, 1]],
  [[0, 0], [1, 0], [1, 1], [0.5, 1]], [[0, 0], [1, 0], [0.5, 1], [0, 1]], [[0, 0], [0.5, 0], [0.5, 1], [0, 1]], [[0, 0], [0.5, 0], [0, 0.5]],
  [[0.5, 0], [1, 0], [1, 1], [0, 1], [0, 0.5]], [[0, 0], [0.25, 0.5], [0.5, 0.75], [1, 1], [0, 1]], [[0, 0], [1, 0], [1, 1], [0.5, 0.75], [0.25, 0.5]], [[0, 0], [1, 0], [0.75, 0.25], [0.25, 0.25]],
];
/** Turned by a quarter, with the clock. */
const turn = (shape) => shape.map(([x, y]) => [y, 1 - x]);
const covers = (shape, x, y) => shape.reduce((inside, [ax, ay], i) => {
  const [bx, by] = shape[(i + 1) % shape.length];
  return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !inside : inside;
}, false);

/** Two places on each side of a tile, which the tile next to it looks at too, so that edges run on from one to the other. */
const SIDES = [0.25, 0.75].flatMap((t) => [[t, 0], [t, 1], [0, t], [1, t]]);
const INNER = [1, 3, 5, 7].flatMap((x) => [1, 3, 5, 7].map((y) => [x / 8, y / 8]));
const inward = (v) => (v === 0 ? 0.02 : v === 1 ? 0.98 : v);
const CHOICES = SHAPES.flatMap((shape, number) => [0, 1, 2, 3].slice(0, number ? 4 : 1).map((rotation) => {
  let turned = shape;
  for (let i = 0; i < rotation; i++) turned = turn(turned);
  return { shape: number * 4 + rotation, sides: SIDES.map(([x, y]) => covers(turned, inward(x), inward(y))), inner: INNER.map(([x, y]) => covers(turned, x + 0.01, y + 0.013)) };
}));
const NONE = { shape: -1, sides: SIDES.map(() => false), inner: INNER.map(() => false) };

/** A patch smaller than this many tiles is taken for a slip of the brush, and gets the ground around it. */
const SMALL = 7;
function tidy(at, wide, deep) {
  const seen = new Set(), key = (x, y) => x * deep + y;
  for (let x = 0; x < wide; x++) for (let y = 0; y < deep; y++) {
    const name = at(x, y)?.ground;
    if (!name || seen.has(key(x, y))) continue;
    const patch = [[x, y]], around = new Map();
    let keep = false;
    seen.add(key(x, y));
    for (const [a, b] of patch) {
      if (at(a, b).firm || at(a, b).cut !== undefined) keep = true;
      for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) {
        const other = at(c, d)?.ground;
        if (!other) continue;
        if (other !== name) around.set(other, (around.get(other) ?? 0) + 1);
        else if (!seen.has(key(c, d))) { seen.add(key(c, d)); patch.push([c, d]); }
      }
    }
    // Water says where one can't walk, so nothing turns into it, and it stays water.
    around.delete("water");
    const most = [...around].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!keep && name !== "water" && patch.length < SMALL && most) for (const [a, b] of patch) at(a, b).ground = most;
  }
}

/** How far one tile's ground reaches into the next, in tiles. */
const SOFT = 0.62;

/**
 * `at(x, y)` gives a tile, or nothing. What it is painted with is in `ground`, by a name from grounds.mjs. A tile with
 *   `firm`  keeps its ground to its very edge, as a floor in a building does;
 *   `cut`   has one corner in the air: 0 south-west, 1 south-east, 2 north-east, 3 north-west.
 * Fills in what the game stores: underlay, overlay and shape.
 */
export function smooth(at, wide, deep = wide) {
  tidy(at, wide, deep);
  const ground = (x, y) => at(x, y)?.ground;
  /** How much of each ground there is around a place, from 0 to 1. Where there is no land counts for nothing. */
  const around = (x, y) => {
    const found = new Map(), fx = Math.floor(x), fy = Math.floor(y);
    let all = 0;
    for (let i = fx - 2; i <= fx + 2; i++) for (let j = fy - 2; j <= fy + 2; j++) {
      const name = ground(i, j);
      if (!name) continue;
      const weight = Math.exp(-((x - i - 0.5) ** 2 + (y - j - 0.5) ** 2) / (2 * SOFT * SOFT));
      found.set(name, (found.get(name) ?? 0) + weight);
      all += weight;
    }
    for (const [name, sum] of found) found.set(name, sum / all);
    return found;
  };
  const only = (tile, name) => {
    const { under, over } = FILED[name];
    if (under === undefined) Object.assign(tile, { overlay: over + 1, shape: 0 }); else tile.underlay = under + 1;
  };
  for (let x = 0; x < wide; x++) for (let y = 0; y < deep; y++) {
    const tile = at(x, y);
    if (!tile?.ground) continue;
    if (tile.cut !== undefined) { Object.assign(tile, { overlay: FILED[tile.ground].over + 1, shape: 4 + [2, 1, 0, 3][tile.cut] }); continue; }
    const near = new Set();
    if (!tile.firm) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const name = ground(x + i, y + j); if (name) near.add(name); }
    if (near.size < 2) { only(tile, tile.ground); continue; }
    const look = (places) => places.map(([dx, dy]) => around(x + dx, y + dy)), sides = look(SIDES), inner = look(INNER);
    // From the top down: the first ground that covers a part of the tile lies on whatever there is most of besides.
    let done = false;
    for (const name of [...near].sort((a, b) => ORDER.indexOf(b) - ORDER.indexOf(a))) {
      const is = (found) => (found.get(name) ?? 0) > 0.5, wantSides = sides.map(is), wantInner = inner.map(is);
      const wrong = (choice) => choice.sides.reduce((sum, value, i) => sum + (value !== wantSides[i] ? 4 : 0), 0) + choice.inner.reduce((sum, value, i) => sum + (value !== wantInner[i] ? 1 : 0), 0);
      const best = [NONE, ...CHOICES].reduce((a, b) => (wrong(b) < wrong(a) ? b : a));
      if (best === NONE) continue;
      if (best.shape === 0) only(tile, name);
      else {
        const rest = new Map();
        for (const found of inner) for (const [other, much] of found) if (other !== name && FILED[other].under !== undefined) rest.set(other, (rest.get(other) ?? 0) + much);
        const under = [...rest].sort((a, b) => b[1] - a[1])[0]?.[0];
        if (under) Object.assign(tile, { overlay: FILED[name].over + 1, shape: best.shape, underlay: FILED[under].under + 1 }); else only(tile, name);
      }
      done = true;
      break;
    }
    if (!done) only(tile, tile.ground);
  }
}
