// What players use at home: the upgrading station, a broken ring of rune stones, and what one can train at while away.
import { hsl, random, Shape, TILE } from "./shape.mjs";
import { BRIGHT, GOLD, rock, stone, tree, vine } from "./pieces.mjs";

const slate = (r) => hsl(40, 1, 48 + r * 14), iron = (r) => hsl(42, 1, 30 + r * 14), wood = (r) => hsl(5, 3, 38 + r * 14);
const FULL = Math.PI * 2;

/** A round, flat step with a lid on it. */
export function step(shape, y, radius, thick, sides, top, side, [x, z] = [0, 0]) {
  const middle = shape.point(x, y - thick, z);
  const ring = Array.from({ length: sides }, (_, i) => shape.point(x + Math.cos((i / sides) * FULL) * radius, y - thick, z + Math.sin((i / sides) * FULL) * radius));
  ring.forEach((point, i) => shape.away(middle, point, ring[(i + 1) % sides], top(i), [x, y + 500, z]));
  shape.lathe(x, z, [[y - thick, radius], [y, radius * 1.04]], sides, (_, i) => side(i));
}
/** Changes the places of what was added since `from`. */
export const move = (shape, from, act) => { for (const point of shape.points.slice(from)) point.at = act(point.at).map((v) => Math.round(v) || 0); };
export const spin = (shape, from, angle) => move(shape, from, ([x, y, z]) => [x * Math.cos(angle) - z * Math.sin(angle), y, x * Math.sin(angle) + z * Math.cos(angle)]);

export function crystal(shape, x, y, z, radius, height, hue, next, sides = 5) {
  shape.lathe(x, z, [[y - height, 0], [y - height * 0.68, radius], [y - height * 0.3, radius * 0.92], [y, 0]], sides, (ring, side) => hsl(hue, 7, [92, 76, 56][ring] + ((side * 5) % 3) * 8 + next() * 6));
}
function flames(shape, x, y, z, radius, height, next) {
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.3 + next(), out = i ? radius * 0.6 : 0, size = i ? 0.5 + next() * 0.35 : 1;
    shape.lathe(x + Math.cos(angle) * out, z + Math.sin(angle) * out, [[y - height * size, 0], [y - height * size * 0.45, radius * 0.42 * size], [y, radius * 0.58 * size]], 5, (ring) => (ring ? hsl(7, 7, 82) : hsl(4, 7, 64)), { turn: next() });
  }
}
/** A sword that hangs with its point down at `y`. */
function sword(shape, x, y, z, height, blade, guard, grip) {
  const wide = height * 0.055, thick = height * 0.018, top = y - height * 0.72, tip = shape.point(x, y, z);
  const edge = (at, grow) => [[-wide, 0], [0, -thick], [wide, 0], [0, thick]].map(([dx, dz]) => shape.point(x + dx * grow, at, z + dz));
  const low = edge(y - height * 0.1, 1), high = edge(top, 1.15);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    shape.away(low[i], low[j], tip, blade(i), [x, y - height * 0.2, z]);
    shape.quad([low[i], low[j], high[j], high[i]], blade(i), [x, (y + top) / 2, z]);
  }
  shape.box([x - height * 0.16, top - height * 0.045, z - thick * 1.8], [x + height * 0.16, top + height * 0.01, z + thick * 1.8], guard);
  shape.box([x - wide * 0.42, y - height * 0.94, z - thick], [x + wide * 0.42, top - height * 0.04, z + thick], grip);
  shape.lathe(x, z, [[y - height, 0], [y - height * 0.965, wide * 0.8], [y - height * 0.93, 0]], 6, guard);
}

/** The upgrading station, its front to the south. */
export function upgrading() {
  const shape = new Shape(), next = random(9), hue = 49, glow = hsl(hue, 7, 92), wall = () => slate(next()), parts = 14, far = 285, high = -348;
  step(shape, 0, 384, 18, 10, () => hsl(40, 1, 50 + next() * 10), wall);
  step(shape, -18, 260, 21, 10, () => hsl(40, 1, 60 + next() * 10), wall);
  for (let i = 0; i < parts; i++) {
    if (i === 9) continue; // one stone is gone, and the two beside the gap have come loose
    const loose = i === 8 || i === 10 ? 39 : 0, turn = (i / parts) * FULL + (loose ? 0.05 : 0), from = shape.points.length;
    shape.box([-57, -39, -45], [57, 39, 45], wall);
    shape.box([-60, -45, -30], [60, -36, 30], GOLD);
    shape.box([-8, -21, -50], [8, 24, -44], glow);
    shape.box([-23, i % 2 ? -21 : 12, -50], [23, i % 2 ? -10 : 23, -44], glow);
    if (i % 3) shape.box([i % 2 ? 12 : -21, -9, -50], [i % 2 ? 21 : -12, 15, -44], glow);
    move(shape, from, ([x, y, z]) => [x * Math.cos(turn) - y * Math.sin(turn) - Math.sin(turn) * (far + loose), high + x * Math.sin(turn) + y * Math.cos(turn) + Math.cos(turn) * (far + loose), z + 60]);
  }
  for (const side of [-1, 1]) shape.box([side * 150 - 66, -117, 0], [side * 150 + 66, -18, 126], wall, hsl(40, 1, 68));
  step(shape, -30, 88, 72, 8, () => glow, wall, [0, -60]);
  step(shape, -92, 94, 9, 8, () => GOLD, () => GOLD, [0, -60]);
  step(shape, -101, 80, 3, 8, () => glow, () => glow, [0, -60]);
  sword(shape, 0, -138, -60, 420, (i) => hsl(hue - 6, 3, 96 + (i % 2) * 22), GOLD, hsl(49, 5, 44));
  for (let i = 0; i < 7; i++) { const angle = i * 0.9, out = 87 + (i % 3) * 39; crystal(shape, Math.cos(angle) * out, -180 - i * 51, -60 + Math.sin(angle) * out * 0.6, 11, 36, hue, next, 4); }
  for (const side of [-1, 1]) {
    shape.lathe(side * 285, -135, [[-177, 27], [-30, 39], [-15, 60]], 5, wall);
    crystal(shape, side * 285, -186, -135, 26, 99, hue, next);
  }
  return shape.model();
}

/** A great tree in a ring of stone. */
export function eternalTree() {
  const next = random(41), shape = new Shape();
  step(shape, 0, 186, 40, 12, (i) => (i % 2 ? hsl(6, 4, 34) : hsl(6, 4, 38)), () => stone(next()));
  shape.lathe(0, 0, [[-52, 172], [-52, 190], [0, 194]], 12, (ring) => (ring ? stone(next()) : BRIGHT));
  tree(shape, 0, -36, 0, 5.4, next);
  for (let i = 0; i < 6; i++) { const angle = i * 1.05 + 0.3; shape.lathe(Math.cos(angle) * 96, Math.sin(angle) * 96, [[-88, 0], [-70, 22], [-38, 38]], 5, () => hsl(5, 3, 42 + next() * 8)); }
  for (let i = 0; i < 14; i++) { const angle = next() * FULL, out = 60 + next() * 130; shape.strand(Math.cos(angle) * out, -570 + next() * 60, Math.sin(angle) * out, [-Math.sin(angle), Math.cos(angle)], (0.8 + next() * 1.6) * TILE, 9 + next() * 9, () => vine(next()), next); }
  return shape.model();
}

/** A great rock with every kind of ore showing. */
export function eternalRock() {
  const next = random(43), shape = new Shape(), ores = [hsl(8, 7, 70), hsl(35, 7, 74), hsl(22, 7, 56), hsl(4, 7, 60), hsl(49, 6, 74)];
  const lump = (x, z, radius, height, count) => {
    shape.lathe(x, z, [[-height, 0], [-height * 0.86, radius * 0.5], [-height * 0.5, radius * 0.86], [0, radius]], 8, () => rock(next(), 3), { turn: next(), wobble: () => 0.85 + next() * 0.25 });
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * FULL + next() * 0.5, up = 0.12 + next() * 0.72, size = 15 + next() * 14;
      const out = radius * (up < 0.5 ? 1 - up * 0.28 : 0.86 - (up - 0.5) * 1) * 1.02, y = -height * up, X = x + Math.cos(angle) * out, Z = z + Math.sin(angle) * out;
      shape.lathe(X, Z, [[y - size * 1.7, 0], [y - size * 0.3, size], [y + size * 1.1, 0]], 5, () => ores[(i + count) % 5] + Math.floor(next() * 16), { turn: next() });
    }
  };
  lump(0, 20, 150, 330, 15); lump(-105, -40, 82, 170, 8); lump(105, -50, 86, 200, 8); lump(50, 118, 70, 130, 4);
  return shape.model();
}

/** A jetty with rods on it, its end to the north. */
export function eternalPond() {
  const next = random(45), shape = new Shape();
  for (let i = 0; i < 9; i++) shape.box([-150, -44, -186 + i * 42], [150, -34, -148 + i * 42], () => wood(next()), wood(0.7 + next() * 0.5));
  for (const x of [-140, 140]) for (const z of [-172, 0, 176]) { shape.lathe(x, z, [[-92, 0], [-84, 17], [30, 17]], 6, () => wood(next() * 0.6)); if (z) shape.lathe(x, z, [[-76, 19], [-62, 19]], 6, hsl(7, 2, 86)); }
  for (const side of [-1, 1]) {
    const from = shape.points.length;
    shape.box([-4, -230, -4], [4, 0, 4], wood(0.9)); shape.box([-2, -330, -2], [2, -230, 2], hsl(7, 2, 80)); shape.box([-9, -60, -9], [9, -44, 9], GOLD);
    move(shape, from, ([x, y, z]) => [side * 95 + x + y * side * -0.1, y - 44, 60 + z - y * 0.75]);
  }
  shape.lathe(90, -110, [[-128, 0], [-122, 32], [-84, 38], [-44, 32]], 8, (ring, i) => (ring ? wood(i % 2 ? 0.1 : 0.9) : hsl(36, 3, 78)));
  for (let i = 0; i < 4; i++) { const from = shape.points.length; shape.lathe(0, 0, [[-34, 0], [-20, 9], [14, 7], [26, 0]], 5, () => hsl(35 + i, 3, 70 + next() * 16)); move(shape, from, ([x, y, z]) => [-92 + i * 14 + x + y * 0.8, -50 + z * 0.4, -110 + (i % 2) * 22 + y]); }
  return shape.model();
}

/** A stall of stone and cloth with things worth taking, its front to the south. */
export function eternalStall() {
  const next = random(47), shape = new Shape(), reds = [hsl(0, 6, 50), hsl(8, 2, 100)];
  for (const x of [-150, 150]) for (const z of [-60, 130]) shape.lathe(x, z, [[-300, 17], [-22, 21], [-22, 32], [0, 32]], 6, () => stone(next()));
  for (let i = 0; i < 5; i++) shape.box([-150 + i * 60, -100, -110], [-90 + i * 60, 0, -40], () => stone(next() * 0.7));
  shape.box([-160, -114, -122], [160, -100, -28], wood(0.6), wood(1.2));
  for (let i = 0; i < 6; i++) {
    const [a, b] = [-174 + i * 58, -116 + i * 58], colour = reds[i % 2], from = [0, 300, 40];
    shape.quad([[a, -290, -110], [b, -290, -110], [b, -356, 40], [a, -356, 40]], colour, from);
    shape.quad([[a, -356, 40], [b, -356, 40], [b, -290, 180], [a, -290, 180]], colour, from);
    shape.quad([[a, -290, -110], [b, -290, -110], [b, -262, -114], [a, -262, -114]], colour, [0, -270, 40]);
  }
  for (let i = 0; i < 16; i++) { const x = -130 + next() * 90, z = -100 + next() * 60, pile = 6 + next() * 16; shape.lathe(x, z, [[-114 - pile, 0], [-113 - pile, 12], [-114, 12]], 6, () => hsl(8, 7, 66 + next() * 16)); }
  for (let i = 0; i < 5; i++) crystal(shape, -10 + i * 24, -112, -76 + (i % 2) * 26, 10, 30, [0, 22, 35, 49, 8][i], next);
  shape.lathe(125, -72, [[-176, 0], [-172, 10], [-160, 7], [-152, 22], [-122, 18], [-114, 24]], 7, () => hsl(8, 6, 64 + next() * 14));
  return shape.model();
}

/** A fire with a kettle over it. */
export function eternalFlame() {
  const next = random(49), shape = new Shape();
  for (let i = 0; i < 12; i++) { const from = shape.points.length; shape.box([128, -34 - next() * 16, -30], [178, 0, 30], () => stone(next())); spin(shape, from, (i / 12) * FULL); }
  step(shape, 0, 130, 10, 10, () => hsl(5, 1, 22 + next() * 8), () => hsl(5, 1, 22));
  for (let i = 0; i < 7; i++) {
    const from = shape.points.length, long = 104;
    shape.lathe(0, 0, [[-long, 0], [-long, 17], [0, 20]], 6, (ring) => (ring ? hsl(5, 3, 30 + next() * 10) : hsl(6, 3, 66)));
    move(shape, from, ([x, y, z]) => [x + 74 + y * 0.72, y * 0.72 - 8, z]);
    spin(shape, from, (i / 7) * FULL);
  }
  flames(shape, 0, -20, 0, 74, 236, next);
  for (let i = 0; i < 10; i++) { const angle = next() * FULL, out = 60 + next() * 55; shape.lathe(Math.cos(angle) * out, Math.sin(angle) * out, [[-26, 0], [-18, 11], [-10, 10]], 5, () => hsl(4 + Math.floor(next() * 4), 7, 60 + next() * 20)); }
  for (const side of [-1, 1]) { shape.box([side * 172 - 8, -300, -8], [side * 172 + 8, 0, 8], () => iron(next())); shape.box([side * 172 - 14, -306, -14], [side * 172 + 14, -290, 14], GOLD); }
  shape.box([-172, -298, -5], [172, -288, 5], iron(0.8));
  shape.box([96, -290, -3], [100, -226, 3], iron(0.5));
  shape.lathe(98, 0, [[-222, 34], [-226, 42], [-196, 50], [-160, 36], [-150, 0]], 8, () => iron(next()));
  return shape.model();
}

/** An anvil on one side and a bench with a craftsman's things on the other. */
export function eternalAnvil() {
  const next = random(51), shape = new Shape();
  shape.box([-186, -14, -150], [186, 0, 150], () => stone(next()), hsl(8, 1, 74));
  const X = -105, Z = -30, k = 1.35, at = (y) => -14 + y * k;
  shape.box([X - 34 * k, at(-14), Z - 24 * k], [X + 34 * k, at(0), Z + 24 * k], () => iron(next()));
  shape.box([X - 18 * k, at(-36), Z - 14 * k], [X + 18 * k, at(-14), Z + 14 * k], () => iron(next()));
  shape.box([X - 40 * k, at(-60), Z - 22 * k], [X + 42 * k, at(-36), Z + 22 * k], () => iron(next() + 0.3), hsl(40, 1, 68));
  const back = [[-58, -20], [-58, 20], [-38, 20], [-38, -20]].map(([y, z]) => shape.point(X - 40 * k, at(y), Z + z * k)), horn = shape.point(X - 66 * k, at(-54), Z);
  back.forEach((point, i) => shape.away(point, back[(i + 1) % 4], horn, iron(0.6), [X - 46 * k, at(-48), Z]));
  shape.box([X - 40, at(-65), Z - 7], [X + 56, at(-60), Z + 7], hsl(6, 7, 78), hsl(8, 7, 92));
  for (const x of [25, 165]) for (const z of [-90, 40]) shape.box([x - 9, -100, z - 9], [x + 9, -14, z + 9], () => wood(next()));
  shape.box([10, -114, -106], [182, -100, 56], () => wood(next()), wood(1.1));
  shape.box([28, -118, -84], [96, -114, 20], hsl(5, 4, 60), hsl(5, 4, 66));
  for (let i = 0; i < 5; i++) crystal(shape, 116 + (i % 3) * 22, -112, -70 + i * 22, 9, 26, [0, 22, 35, 49, 8][i], next);
  shape.box([122, -122, 28], [172, -114, 38], hsl(40, 1, 78)); shape.box([104, -122, 26], [122, -112, 40], wood(0.2));
  // A rack behind them, with what was made.
  for (const x of [-150, 150]) shape.box([x - 10, -270, 118], [x + 10, -14, 138], () => wood(next()));
  for (const y of [-262, -150]) shape.box([-160, y, 112], [160, y + 14, 120], () => wood(next()), wood(1));
  for (let i = 0; i < 4; i++) sword(shape, -110 + i * 44, -112, 104, 150, (side) => [hsl(38, 1, 78), hsl(35, 3, 66), hsl(22, 3, 60), hsl(0, 5, 52)][i] + (side % 2) * 14, GOLD, wood(0.1));
  const from = shape.points.length;
  shape.lathe(0, 0, [[-12, 0], [-8, 20], [0, 48], [4, 50]], 10, (ring, i) => (ring ? (i % 2 ? hsl(35, 4, 54) : hsl(35, 4, 62)) : GOLD));
  move(shape, from, ([x, y, z]) => [104 + x, -196 + z, 104 + y]);
  return shape.model();
}

/** A tear in the air between two broken posts, with runes drawn to it. Its front is to the south. */
export function eternalRift() {
  const next = random(53), shape = new Shape(), hue = 35, glow = hsl(hue, 7, 88), high = -262;
  step(shape, 0, 188, 16, 10, () => hsl(8, 1, 70 + next() * 10), () => stone(next()));
  step(shape, -16, 118, 14, 10, () => hsl(8, 1, 80 + next() * 10), () => stone(next()));
  // The tear: jagged layers over one another, brighter towards the middle, and half see-through at its edge.
  const jags = Array.from({ length: 11 }, (_, i) => [Math.sin((i / 10) * Math.PI) * (0.72 + next() * 0.4), (next() - 0.5) * 22]);
  [[96, 236, hsl(46, 7, 48), 110], [74, 214, hsl(38, 7, 62), 60], [48, 184, hsl(34, 7, 88), 20], [20, 140, hsl(32, 3, 122), 0]].forEach(([wide, tall, colour, clear], layer) => {
    const row = ([out, sway], i) => [-1, 1].map((side) => shape.point(sway + side * wide * out, high - tall + (i / 10) * tall * 2, 0));
    for (const z of [-layer * 5, layer * 5]) {
      const from = shape.points.length, rows = jags.map(row);
      for (let i = 0; i < 10; i++) { shape.both(rows[i][0], rows[i][1], rows[i + 1][0], colour, { clear }); shape.both(rows[i][1], rows[i + 1][1], rows[i + 1][0], colour, { clear }); }
      move(shape, from, ([x, y]) => [x, y, z]);
    }
  });
  for (const side of [-1, 1]) {
    const from = shape.points.length;
    for (let i = 0; i < 5; i++) { const wide = 34 - i * 4; shape.box([-wide, -16 - (i + 1) * 74, -wide], [wide, -16 - i * 74, wide], () => stone(next()), i === 4 ? GOLD : undefined); }
    for (let i = 0; i < 4; i++) shape.box([-7, -70 - i * 74, -38], [7, -40 - i * 74, -30], glow);
    move(shape, from, ([x, y, z]) => [side * (164 - ((y + 16) / 74) ** 2) + x, y, z]);
  }
  for (let i = 0; i < 9; i++) { // runes and shards on their way in
    const angle = i * 0.7, out = 118 - i * 6, x = Math.cos(angle) * out, y = -110 - i * 36, z = Math.sin(angle) * out * 0.9;
    if (i % 2) { crystal(shape, x, y, z, 9, 30, hue, next, 4); continue; }
    const from = shape.points.length;
    shape.lathe(0, 0, [[-7, 0], [-7, 19], [0, 24], [7, 19], [7, 0]], 7, () => hsl(8, 1, 88 + next() * 12));
    for (const face of [-10, 7]) { shape.box([-3, face, -13], [3, face + 3, 13], glow); shape.box([-11, face, -10], [11, face + 3, -5], glow); }
    move(shape, from, ([a, b, c]) => [x + a, y + c, z + b]);
  }
  return shape.model();
}

/** The portal: a circle of stones around a pool of light, which rises in a beam with sparks in it. */
export function portal() {
  const next = random(65), shape = new Shape(), wall = () => stone(next() * 0.95), glow = hsl(8, 7, 100), sides = 32, rings = 8, wide = 150;
  step(shape, 0, 238, 16, 14, () => hsl(8, 1, 70 + next() * 10), wall);
  step(shape, -16, 198, 14, 14, () => hsl(8, 1, 80 + next() * 8), () => GOLD);
  // The pool: four arms of light that wind outwards.
  const light = [hsl(9, 6, 108), hsl(7, 7, 84), hsl(5, 7, 62)];
  const pool = Array.from({ length: rings + 1 }, (_, ring) => Array.from({ length: sides }, (_, i) => shape.point(Math.cos((i / sides) * FULL) * (wide * ring) / rings, -33, Math.sin((i / sides) * FULL) * (wide * ring) / rings)));
  for (let ring = 0; ring < rings; ring++) for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides, colour = ring ? light[Math.floor((((i / sides) * 4 + (ring / rings) * 1.5) % 1) * light.length)] : hsl(9, 2, 126);
    if (ring) shape.both(pool[ring][i], pool[ring][j], pool[ring + 1][j], colour);
    shape.both(pool[ring][i], pool[ring + 1][j], pool[ring + 1][i], colour);
  }
  for (let i = 0; i < 14; i++) { const from = shape.points.length; shape.box([152, -46, -24], [176, -28, 24], () => (i % 2 ? GOLD : BRIGHT)); spin(shape, from, (i / 14) * FULL); }
  // The beam fades on its way up.
  const beam = [[146, 0, 176], [128, -150, 200], [118, -300, 226], [112, -430, 246]], around = 14;
  const hoops = beam.map(([r, y]) => Array.from({ length: around }, (_, i) => shape.point(Math.cos((i / around) * FULL) * r, y - 34, Math.sin((i / around) * FULL) * r)));
  for (let k = 0; k < 3; k++) for (let i = 0; i < around; i++) {
    const j = (i + 1) % around, clear = { clear: beam[k][2] };
    shape.both(hoops[k][i], hoops[k][j], hoops[k + 1][j], glow, clear);
    shape.both(hoops[k][i], hoops[k + 1][j], hoops[k + 1][i], glow, clear);
  }
  for (let i = 0; i < 4; i++) { // four stones, one of them broken off
    const from = shape.points.length, tall = [250, 210, 130, 250][i];
    shape.box([180, -56, -34], [248, -10, 34], wall, GOLD);
    shape.lathe(214, 0, [[-tall, tall < 200 ? 24 : 14], [-56, 25]], 4, wall, { turn: 0.5 });
    if (tall < 200) shape.lathe(214, 0, [[-tall - 14, 0], [-tall, 24]], 4, wall, { turn: 0.5 });
    else { shape.lathe(214, 0, [[-tall - 34, 0], [-tall, 20]], 4, () => GOLD, { turn: 0.5 }); crystal(shape, 214, -tall - 44, 0, 13, 46, 8, next); }
    shape.box([186, -tall * 0.72, -4], [194, -tall * 0.4, 4], glow);
    spin(shape, from, Math.PI / 4 + (i * Math.PI) / 2);
  }
  for (let i = 0; i < 16; i++) { // sparks, smaller the higher they are
    const angle = i * 2.4, out = 30 + ((i * 37) % 80), size = 8 - i * 0.28, y = -64 - i * 24;
    shape.lathe(Math.cos(angle) * out, Math.sin(angle) * out, [[y - size * 1.7, 0], [y, size], [y + size * 1.7, 0]], 4, () => hsl(9, 5, 112 + next() * 12));
  }
  return shape.model();
}

/** The lid over the way down from the temple, with light from the Golden spring under its edge. */
export function hatch() {
  const next = random(77), shape = new Shape(), marble = () => hsl(8, 1, 84 + next() * 14), glow = hsl(8, 7, 104), hinge = Math.PI / 8;
  step(shape, 0, 184, 14, 8, () => hsl(8, 1, 76 + next() * 8), marble);
  step(shape, -14, 150, 5, 8, () => glow, () => glow);
  const lid = shape.points.length;
  step(shape, -19, 142, 15, 8, () => hsl(8, 1, 92 + next() * 10), () => GOLD);
  // The sign of the spring: a drop in a ring.
  shape.lathe(0, 0, [[-35, 96], [-41, 92], [-41, 80], [-35, 76]], 16, GOLD);
  shape.lathe(0, 8, [[-46, 0], [-35, 34]], 8, (_, side) => hsl(8, 7, 78 + (side % 2) * 14));
  shape.away(shape.point(-22, -37, 16), shape.point(22, -37, 16), shape.point(0, -39, 62), hsl(8, 7, 84), [0, 500, 0]);
  for (const side of [-1, 1]) shape.box([side * 112 - 9, -48, -26], [side * 112 + 9, -34, 26], GOLD);
  spin(shape, lid, hinge);
  return shape.model();
}
