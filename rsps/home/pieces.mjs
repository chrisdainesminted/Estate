// The pieces home is built from: old, sunlit stone with vines, moss and grass on it.
import { hsl, random, Shape, TILE } from "./shape.mjs";

const at = (...tiles) => tiles.map((tile) => tile * TILE);
export const GOLD = hsl(8, 3, 70), BRIGHT = hsl(8, 1, 92);
const DARK = hsl(7, 1, 44), TRUNK = hsl(5, 3, 42), WOOD = hsl(5, 3, 46);
export const stone = (r) => (r > 0.8 ? hsl(14, 3, 64) : hsl(8, 1, 82 + r * 10));
export const rock = (r, deep) => (deep < 1.4 ? hsl(6, 4, 40 + r * 10) : r > 0.86 ? hsl(14, 4, 46) : hsl(7, 1 + (r > 0.5), 52 + r * 18));
const grass = (r) => hsl(16, 5, 48 + r * 12);
const leaf = (r) => hsl(r > 0.6 ? 13 : 16, 5, 42 + r * 20);
export const vine = (r) => hsl(r > 0.7 ? 17 : 15, 5, 34 + r * 22);
const cloudy = (r) => hsl(6, 3, 112 + r * 12);

/** Whether a point (a corner between tiles, from the island's middle tile's corner) lies on an island. */
export function inside(island, x, y) {
  const dx = x - island.x - 0.5, dy = y - island.y - 0.5, angle = Math.atan2(dy, dx), s = island.seed;
  return Math.hypot(dx, dy) < island.r * (1 + 0.055 * Math.sin(3 * angle + s) + 0.04 * Math.sin(5 * angle + 2 * s) + 0.03 * Math.sin(9 * angle + 3 * s));
}
/** A tile's corners that lie on the island: south-west, south-east, north-east, north-west. */
export const cornersOn = (island, x, y) => [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].map(([a, b]) => inside(island, a, b));

/** The rock that hangs under an island, from its own coast. Four models, one for each quarter, as one would be too large. `colours`: its own rock and vines. */
export function underside(island, colours = { rock, vine, top: -6 }) {
  const next = random(island.seed + 2), size = Math.ceil(island.r * 1.15) + 1, key = (x, y) => x * 999 + y;
  const land = [];
  for (let x = island.x - size; x <= island.x + size; x++) for (let y = island.y - size; y <= island.y + size; y++) if (inside(island, x, y)) land.push([x, y]);
  const full = (x, y) => cornersOn(island, x, y).every(Boolean);
  const coast = land.filter(([x, y]) => ![[0, 0], [-1, 0], [0, -1], [-1, -1]].every(([a, b]) => full(x + a, y + b)));
  const onCoast = new Set(coast.map(([x, y]) => key(x, y)));
  const deep = new Map(land.map(([x, y]) => {
    if (onCoast.has(key(x, y))) return [key(x, y), 0];
    const in_ = Math.min(...coast.map(([a, b]) => Math.hypot(a - x, b - y)));
    const lumps = Math.sin(x * 0.9 + island.seed) * Math.sin(y * 0.8 + island.seed * 2) * Math.min(2.4, in_ * 0.35);
    return [key(x, y), Math.max(0, 1.1 + in_ * 0.72 + lumps + (next() - 0.35) * Math.min(3.4, 0.7 + in_ * 0.4))];
  }));
  const quarters = Array.from({ length: 4 }, () => ({ shape: new Shape(), points: new Map() }));
  const quarterOf = (x, y) => quarters[(x >= island.x ? 1 : 0) + (y >= island.y ? 2 : 0)];
  const place = (x, y) => at(x - island.x - 0.5, deep.get(key(x, y)) ?? 0, y - island.y - 0.5);
  const triangle = (quarter, ...corners) => {
    const depth = corners.reduce((sum, [x, y]) => sum + deep.get(key(x, y)), 0) / 3;
    if (depth < 0.01) return;
    const points = corners.map(([x, y]) => {
      if (!quarter.points.has(key(x, y))) quarter.points.set(key(x, y), quarter.shape.point(...place(x, y)));
      return quarter.points.get(key(x, y));
    });
    quarter.shape.away(...points, colours.rock(next(), depth), [0, -400, 0]);
  };
  for (let x = island.x - size; x <= island.x + size; x++) for (let y = island.y - size; y <= island.y + size; y++) {
    const corners = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], there = cornersOn(island, x, y), quarter = quarterOf(x, y);
    const count = there.filter(Boolean).length;
    if (count === 3) triangle(quarter, ...corners.filter((_, i) => there[i]));
    if (count < 4) continue;
    const [a, b, c, d] = next() < 0.5 ? corners : [...corners.slice(1), corners[0]];
    triangle(quarter, a, b, c);
    triangle(quarter, a, c, d);
  }
  for (const [x, y] of coast) {
    if (next() < 0.45) continue;
    const angle = Math.atan2(y - island.y, x - island.x), [px, , pz] = place(x, y);
    quarterOf(x, y).shape.strand(px + Math.cos(angle) * 14, colours.top, pz + Math.sin(angle) * 14, [-Math.sin(angle), Math.cos(angle)], (1.5 + next() * 5.5) * TILE, 12 + next() * 17, () => colours.vine(next()), next);
  }
  return quarters.map(({ shape }) => shape.model());
}

/** How many tiles wide a bridge can be walked on. */
export const BRIDGE_WIDTH = 5;
/** A stone bridge from south to north, an arch below it and what is left of a wall on each side. */
export function bridge(length, seed) {
  const next = random(seed), shape = new Shape(), half = (length * TILE) / 2, wide = (BRIDGE_WIDTH / 2 + 0.4) * TILE;
  const arch = (z) => 70 + 330 * Math.abs(z / half) ** 3, gone = () => next() < 0.28;
  for (let row = 0; row < length * 2; row++) {
    const z1 = -half + row * 64, z2 = z1 + 64, middle = (z1 + z2) / 2, colour = hsl(8, 1, 70 + next() * 13);
    for (let part = 0; part < 6; part++) {
      const x1 = -wide + (part * wide) / 3, x2 = x1 + wide / 3;
      shape.quad([[x1, -5, z1], [x2, -5, z1], [x2, -5, z2], [x1, -5, z2]], part % 5 ? colour : GOLD, [0, 500, middle]);
    }
    shape.quad([[-wide, arch(z1), z1], [wide, arch(z1), z1], [wide, arch(z2), z2], [-wide, arch(z2), z2]], DARK, [0, -900, middle]);
    for (const x of [-wide, wide]) {
      shape.quad([[x, -5, z1], [x, -5, z2], [x, arch(z2), z2], [x, arch(z1), z1]], stone(next()), [0, 0, middle]);
      if (!gone()) shape.box([x - 14, -95, z1], [x + 14, -5, z2], stone(next()), BRIGHT);
    }
  }
  for (let along = 0; along <= length; along += 3) for (const x of [-wide, wide]) {
    if (gone()) continue;
    const z = Math.max(20 - half, Math.min(half - 20, along * TILE - half));
    shape.box([x - 26, -135, z - 26], [x + 26, 0, z + 26], stone(next()));
    shape.lathe(x, z, [[-190, 0], [-160, 30], [-135, 20]], 6, stone(1));
  }
  return shape.model();
}

/**
 * A piece of the bridge that goes around in a circle, `far` tiles from its middle: from one angle to
 * another, against the clock from the east, as seen from the tile it stands on. An arch under each piece.
 */
export function arc(far, from, to, [atX, atZ], seed) {
  const next = random(seed), shape = new Shape(), rows = 8, wide = 3.2;
  const place = (out, angle, y) => [Math.cos(angle) * (far + out) * TILE - atX * TILE, y, Math.sin(angle) * (far + out) * TILE - atZ * TILE];
  const angleAt = (row) => from + ((to - from) * row) / rows, under = (row) => 330 - 270 * Math.sqrt(Math.max(0, 1 - (row / rows * 2 - 1) ** 2));
  /** A block that follows the bend: from one distance to another, one row to the next. */
  const block = (out1, out2, a, b, high, low, colour, top) => {
    const ring = (y) => [[out1, a], [out2, a], [out2, b], [out1, b]].map(([out, angle]) => shape.point(...place(out, angle, y)));
    const [up, down] = [ring(high), ring(low)], middle = place((out1 + out2) / 2, (a + b) / 2, (high + low) / 2);
    shape.quad(up, top, middle);
    for (let i = 0; i < 4; i++) shape.quad([up[i], up[(i + 1) % 4], down[(i + 1) % 4], down[i]], colour, middle);
  };
  for (let row = 0; row < rows; row++) {
    const a = angleAt(row), b = angleAt(row + 1), colour = hsl(8, 1, 70 + next() * 13), middle = place(0, (a + b) / 2, 0);
    for (let part = 0; part < 6; part++) {
      const x1 = -wide + (part * wide) / 3, x2 = x1 + wide / 3;
      shape.quad([place(x1, a, -5), place(x2, a, -5), place(x2, b, -5), place(x1, b, -5)], part % 5 ? colour : GOLD, [middle[0], 500, middle[2]]);
    }
    shape.quad([place(-wide, a, under(row)), place(wide, a, under(row)), place(wide, b, under(row + 1)), place(-wide, b, under(row + 1))], DARK, [middle[0], -900, middle[2]]);
    for (const side of [-wide, wide]) {
      shape.quad([place(side, a, -5), place(side, b, -5), place(side, b, under(row + 1)), place(side, a, under(row))], stone(next()), middle);
      if (next() > 0.25) block(side - 0.11, side + 0.11, a, b, -95, -5, stone(next()), BRIGHT);
      if (next() < 0.4) { const [x, , z] = place(side * 1.02, (a + b) / 2, 0); shape.strand(x, -5, z, [-Math.sin(a), Math.cos(a)], (1 + next() * 3.4) * TILE, 9 + next() * 12, () => vine(next()), next); }
    }
  }
  // A pier between two arches, and a post on each side above it.
  const step = (to - from) / rows;
  block(-wide + 0.1, wide - 0.1, from - step / 2, from + step / 2, 200, 470, stone(next()), DARK);
  for (const side of [-wide, wide]) {
    const [x, , z] = place(side, from, 0);
    shape.box([x - 26, -135, z - 26], [x + 26, 0, z + 26], stone(next()));
    shape.lathe(x, z, [[-190, 0], [-160, 30], [-135, 20]], 6, stone(1));
  }
  return shape.model();
}

/** Water that pours over an edge, towards the south, with a lip that lies over the edge. `texture` is the moving picture of water. */
export function waterfall(width, height, seed, texture) {
  const next = random(seed), shape = new Shape(), columns = 8, rows = 10;
  const grid = Array.from({ length: rows + 1 }, (_, row) => Array.from({ length: columns + 1 }, (_, column) => {
    const down = Math.max(0, row - 1) / (rows - 1), shift = () => (row > 1 ? (next() - 0.5) * 16 : 0);
    return shape.point((column / columns - 0.5) * width * TILE * (1 + down * 0.35) + shift(), row > 1 ? (down * down * 0.72 + down * 0.28) * height * TILE : 2, row ? -40 - Math.sqrt(down) * 150 + shift() : 70);
  }));
  const picture = [shape.point(0, 0, 0), shape.point(2 * TILE, 0, 0), shape.point(0, 4 * TILE, 0)];
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const [a, b, c, d] = [grid[row][column], grid[row][column + 1], grid[row + 1][column + 1], grid[row + 1][column]];
    const options = { clear: Math.min(225, 24 + Math.round((row / rows) ** 1.6 * 190)), texture };
    shape.both(a, b, c, hsl(35, 3, 110), options);
    shape.both(a, c, d, hsl(35, 3, 110), options);
  }
  for (const face of shape.faces) face.map = 0;
  for (let i = 0; i < 9; i++) shape.ball((next() - 0.5) * width * TILE * 1.4, height * TILE * (0.86 + next() * 0.16), -180 + (next() - 0.5) * 200, (0.6 + next() * 0.8) * TILE, 0.6, cloudy(next()), 6, next);
  return shape.model({ maps: [picture] });
}

/** A cloud, that many tiles below the ground. */
export function cloud(size, below, seed) {
  const next = random(seed), shape = new Shape(), balls = 5 + Math.floor(next() * 5);
  for (let i = 0; i < balls; i++) {
    const angle = next() * 6.28, out = next() * size * 0.75;
    shape.ball(Math.cos(angle) * out * TILE * 1.6, below * TILE - next() * 60, Math.sin(angle) * out * TILE, size * (0.32 + next() * 0.3) * (1.15 - (out / size) * 0.7) * TILE, 0.42, () => cloudy(next()), 8, next);
  }
  return shape.model();
}

export function tree(shape, x, y, z, height, next) {
  shape.lathe(x, z, [[y - height * TILE, height * 5], [y - height * TILE * 0.4, height * 8], [y - height * 5, height * 11], [y, height * 16]], 7, () => TRUNK + Math.floor(next() * 8));
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * 6.28 + next(), out = i ? height * 0.27 * TILE : 0;
    shape.ball(x + Math.cos(angle) * out, y - height * TILE * (i ? 0.85 + next() * 0.25 : 1.2), z + Math.sin(angle) * out, height * TILE * (0.24 + next() * 0.1), 0.8, () => leaf(next()), 7, next);
  }
}

/** A small island far off, `below` tiles under the ground, with a tree, an arch or a tower on it. */
export function islet(r, below, top, seed) {
  const next = random(seed), shape = new Shape(), sides = 10, y = below * TILE, coast = Array.from({ length: sides }, () => 0.82 + next() * 0.36);
  shape.lathe(0, 0, [[0, 1], [0.5, 0.86], [1.1, 0.5], [1.9, 0.18], [2.4, 0]].map(([down, wide]) => [y + r * down * TILE, r * wide * TILE]), sides,
    (ring) => rock(next(), ring * 2), { wobble: (ring, side) => coast[side] * (ring ? 0.8 + next() * 0.4 : 1) });
  const middle = shape.point(0, y - 10, 0);
  const ring = coast.map((far, side) => shape.point(Math.cos((side / sides) * 6.2832) * r * TILE * far * 1.02, y, Math.sin((side / sides) * 6.2832) * r * TILE * far * 1.02));
  ring.forEach((point, side) => shape.away(middle, point, ring[(side + 1) % sides], grass(next()), [0, y + 500, 0]));
  if (top === "tree") tree(shape, 0, y, 0, r * 0.9, next);
  if (top === "arch") {
    for (const x of [-0.5, 0.5]) shape.box([x * r * TILE - 30, y - r * 0.9 * TILE, -30], [x * r * TILE + 30, y, 30], stone(next()));
    shape.box([-r * 0.62 * TILE, y - r * 1.1 * TILE, -36], [r * 0.2 * TILE, y - r * 0.9 * TILE, 36], stone(next()));
  }
  if (top === "tower") shape.lathe(0, 0, [[y - r * 2.2 * TILE, 0], [y - r * 1.35 * TILE, r * 0.42 * TILE], [y - r * 1.3 * TILE, r * 0.28 * TILE], [y, r * 0.32 * TILE]], 7, (part) => (part ? stone(next()) : hsl(4, 3, 58 + next() * 10)));
  return shape.model();
}

/** A column, whole or broken off. `size` is how thick it is: 1 fills its tile. */
function column(shape, x, y, z, height, next, broken, size = 1) {
  const foot = 62 * size, cut = 26 * size, tall = broken ? height * (0.15 + next() * 0.55) : height;
  shape.box([x - foot, y - cut, z - foot], [x + foot, y, z + foot], stone(next()));
  const rings = broken ? [[y - tall - 20 * next(), 0], [y - tall, 40 * size], [y - tall + 8, 44 * size], [y - cut, 50 * size]] : [[y - tall + cut, 42 * size], [y - cut, 50 * size]];
  shape.lathe(x, z, rings, 8, (_, side) => stone(((side * 37) % 10) / 10));
  if (!broken) shape.box([x - 66 * size, y - tall, z - 66 * size], [x + 66 * size, y - tall + cut, z + 66 * size], GOLD);
}
export function pillar(broken, seed) {
  const shape = new Shape();
  column(shape, 0, 0, 0, 4 * TILE, random(seed), broken);
  return shape.model();
}

/** An exchange stand, its front to the south: a counter with coins on the exchange side and a book on the bank's, in what is left of a building. */
export function stand(which) {
  const next = random(which + 2), shape = new Shape(), height = 3.7 * TILE, high = -height, side = which % 2 ? -1 : 1, wall = () => stone(next());
  [[-1, -1.25], [1, -1.25], [-1, 1.7], [1, 1.7]].forEach(([x, z], i) => column(shape, x * 2.75 * TILE, 0, z * TILE, height, next, i === which % 2));
  for (const x of [-2, -1, 0, 1, 2]) shape.box(at(x - 0.5, -0.8, -1.4), at(x + 0.5, 0, -0.75), () => stone(next() * 0.7), BRIGHT);
  shape.box(at(-2.5, -0.92, -1.5), at(2.5, -0.8, -0.65), WOOD, hsl(5, 3, 60));
  for (let i = 0; i < 9; i++) {
    const x = (-1.4 + next() * 0.75) * TILE, z = (-1.3 + next() * 0.45) * TILE, pile = (0.05 + next() * 0.12) * TILE, top = -0.92 * TILE;
    shape.lathe(x, z, [[top - pile, 0], [top - pile + 1, 13], [top, 13]], 6, hsl(8, 7, 64 + next() * 14));
  }
  shape.box(at(0.75, -1, -1.3), at(1.25, -0.92, -0.9), hsl(0, 6, 48), hsl(7, 2, 104));
  for (let i = 0; i < 9; i++) {
    const x = -2.6 + i * 0.58, tall = 1.5 + 1.3 * Math.abs(Math.sin(i * 1.7 + which + 2)) + (i % 8 ? 0 : 0.8);
    shape.box(at(x, -tall, 1.5), at(x + 0.58, 0, 1.9), wall);
  }
  const beam = (from, to) => shape.box([from[0] * TILE, high - 0.42 * TILE, from[1] * TILE], [to[0] * TILE, high, to[1] * TILE], wall);
  beam([-3, 1.35], [3, 2.05]);
  beam([side * 2.75 - 0.35, -1.6], [side * 2.75 + 0.35, 1.35]);
  beam([side > 0 ? 0.4 : -3, -1.6], [side > 0 ? 3 : -0.4, -0.9]);
  for (let i = 0; i < 26; i++) {
    const back = next() < 0.6, x = back ? (-2.9 + next() * 5.8) * TILE : side * 2.75 * TILE + (next() < 0.5 ? -46 : 46), z = back ? 1.33 * TILE : (-1.5 + next() * 2.8) * TILE;
    shape.strand(x, high, z, back ? [1, 0] : [0, 1], (0.6 + next() * 2.2) * TILE, 9 + next() * 13, () => vine(next()), next);
  }
  return shape.model();
}

/**
 * The temple, its front to the south, from the plan in `Islands.Home.js`. `rise` is how far its
 * floor lies above the ground. The land itself carries the floor and the slope under the steps.
 * An `open` one has low walls and no tree: turned around, the high ones would hide the players in it.
 */
export function temple(plan, rise, open = false) {
  const next = random(5), { floor, steps, walls, door } = plan, wall = () => stone(next());
  const base = new Shape(), hall = new Shape(), garden = new Shape(), top = -rise, height = 9.8 * TILE, high = top - height;
  const west = -floor.x - 0.5, east = floor.x + 0.5, south = floor.south - 0.5, north = floor.north + 0.5;
  // Three steps around the floor, too high to climb. They cover the tile where the ground goes up.
  for (let i = 0; i < 3; i++) {
    const out = (i + 1) / 3, y = -rise * (1 - i / 3) - 3, inner = i / 3;
    const from = i ? inner : -0.3;
    base.box([(west - out) * TILE, y, (south - out) * TILE], [(west - from) * TILE, 0, (north + out) * TILE], wall, BRIGHT);
    base.box([(east + from) * TILE, y, (south - out) * TILE], [(east + out) * TILE, 0, (north + out) * TILE], wall, BRIGHT);
    base.box([west * TILE, y, (north + from) * TILE], [east * TILE, 0, (north + out) * TILE], wall, BRIGHT);
    for (const side of [-1, 1]) {
      const a = side < 0 ? west : steps.x + 0.5, b = side < 0 ? -steps.x - 0.5 : east;
      base.box([a * TILE, y, (south - out) * TILE], [b * TILE, 0, (south - from) * TILE], wall, BRIGHT);
    }
  }
  // The way up: a slope of the ground, under steps a quarter of a tile deep.
  const count = steps.long * 4;
  for (let i = 0; i < count; i++) {
    const y = -rise * (1 - i / count) - 3, z = south - (i + 1) / 4;
    base.box([-(steps.x + 0.5) * TILE, y, z * TILE], [(steps.x + 0.5) * TILE, y + 60, (z + 0.25) * TILE], stone(next() * 0.7), hsl(8, 1, 80 + next() * 9));
  }
  for (const side of [-1, 1]) for (let i = 0; i < steps.long; i++) {
    const x = side * (steps.x + 1), z = south - i - 1, y = -rise * (1 - i / steps.long) - 40;
    base.box([(x - 0.5) * TILE, y, z * TILE], [(x + 0.5) * TILE, 0, (z + 1) * TILE], wall, BRIGHT);
    if (i === steps.long - 1) base.lathe(x * TILE, (z + 0.5) * TILE, [[y - 150, 0], [y - 95, 62], [y - 40, 58], [y, 30]], 8, (_, q) => (q & 1 ? GOLD : BRIGHT));
  }

  const fallen = new Set([1, 6, 9, 11]);
  plan.columns.forEach(([x, z], i) => column(hall, x * TILE, top, z * TILE, height, next, fallen.has(i), 1.5));
  // The walls, a tile thick, and lower towards the front so that the inside can be seen.
  const tall = (x, z) => (open ? 0.7 + next() * 0.9 : z === walls.north ? 8.4 - Math.abs(x) * 0.12 : z === walls.south ? 2.4 : 2.6 + ((z - walls.south) / (walls.north - walls.south)) * 5) + (next() - 0.5) * 1.5;
  const part = (x, z) => hall.box([(x - 0.5) * TILE, top - tall(x, z) * TILE, (z - 0.5) * TILE], [(x + 0.5) * TILE, top, (z + 0.5) * TILE], wall);
  for (let x = -walls.x; x <= walls.x; x++) { part(x, walls.north); if (Math.abs(x) > door + 1) part(x, walls.south); }
  for (let z = walls.south + 1; z < walls.north; z++) for (const x of [-walls.x, walls.x]) part(x, z);
  // Two posts without a beam: a beam would hide the player from the camera inside.
  for (const side of [-1, 1]) hall.box([(side * (door + 1) - 0.5) * TILE, top - 4.6 * TILE, (walls.south - 0.55) * TILE], [(side * (door + 1) + 0.5) * TILE, top, (walls.south + 0.55) * TILE], GOLD, BRIGHT);
  // What the front columns and one side still carry, with half a gable on it.
  const front = plan.columns[0][1];
  hall.box([-11.9 * TILE, high - 120, (front - 0.9) * TILE], [-2.2 * TILE, high, (front + 0.9) * TILE], wall);
  hall.box([6.2 * TILE, high - 120, (front - 0.9) * TILE], [11.9 * TILE, high, (front + 0.9) * TILE], wall);
  for (const side of [-1, 1]) hall.box([(side * 11 - 0.9) * TILE, high - 120, (front + 0.9) * TILE], [(side * 11 + 0.9) * TILE, high, (side < 0 ? 7.6 : -2.4) * TILE], wall);
  const gable = [[-12, 0], [-2.4, 0], [-2.4, -2.8], [-4, -3.4]], from = [-6 * TILE, high - 160, front * TILE];
  const [near, far] = [-0.8, 0.8].map((z) => gable.map(([x, y]) => hall.point(x * TILE, high - 120 + y * TILE, (front + z) * TILE)));
  for (const face of [near, far]) hall.quad(face, stone(0.5), from);
  gable.forEach((_, i) => { if (i) hall.quad([near[i], near[(i + 1) % 4], far[(i + 1) % 4], far[i]], stone(next()), from); });

  const [treeX, treeZ] = plan.tree;
  if (!open) tree(garden, treeX * TILE, top, treeZ * TILE, 15, next);
  for (let i = 0; i < 5 && !open; i++) { // roots over the floor
    const angle = -2.7 + i * 0.57, long = 2 + next() * 1.4;
    garden.lathe(treeX * TILE + Math.cos(angle) * long * 74, treeZ * TILE + Math.sin(angle) * long * 74, [[top - 46, 0], [top - 26, 34], [top, 62]], 5, TRUNK + Math.floor(next() * 8));
  }
  for (let i = 0; i < 80; i++) {
    const back = next() < 0.55, side = next() < 0.5 ? -1 : 1, along = next(), out = (side * walls.x + (next() < 0.5 ? -0.53 : 0.53));
    const [x, z] = back ? [(-walls.x + along * walls.x * 2), walls.north - 0.53] : [out, walls.south + 1 + along * (walls.north - walls.south - 1)];
    const from = open ? 0.7 : back ? 7.4 - Math.abs(x) * 0.12 : 2 + ((z - walls.south) / (walls.north - walls.south)) * 5;
    garden.strand(x * TILE, top - from * TILE, z * TILE, back ? [1, 0] : [0, 1], (0.8 + next() * from * 0.6) * TILE, 16 + next() * 22, () => vine(next()), next);
  }
  for (const [x, z] of plan.columns.filter((_, i) => !fallen.has(i))) for (let i = 0; i < 4; i++) {
    const angle = next() * 6.28;
    garden.strand(x * TILE + Math.cos(angle) * 78, high + 40, z * TILE + Math.sin(angle) * 78, [-Math.sin(angle), Math.cos(angle)], (1 + next() * 4) * TILE, 14 + next() * 14, () => vine(next()), next);
  }
  return [base, hall, garden].map((shape) => shape.model());
}

/** Stones that fell from a building. */
export function rubble(seed) {
  const next = random(seed), shape = new Shape();
  for (let i = 0; i < 4; i++) {
    const x = (next() - 0.5) * 150, z = (next() - 0.5) * 150, size = 22 + next() * 34;
    shape.box([x - size, -size * 1.2, z - size * 0.8], [x + size, 0, z + size * 0.8], () => stone(next()));
  }
  return shape.model();
}
