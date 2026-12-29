/** What Skarn's places are made of: bone, blood, chains and dark stone. */
import { hsl, TILE } from "../home/shape.mjs";

const FULL = Math.PI * 2;
/** `q` from 0 to 1 is how bright. */
export const bone = (q) => hsl(6, 2, 38 + q * 46), blood = (q) => hsl(0, 6, 14 + q * 34), stone = (q) => hsl(0, 1, 15 + q * 16), iron = (q) => hsl(0, 1, 10 + q * 14), HOT = hsl(1, 7, 62);

/** A round bar along a line of places [x, y, z], as thick at each as `thick` says. */
export function tube(shape, line, thick, sides, colour) {
  let before;
  line.forEach((at, i) => {
    const from = line[Math.max(0, i - 1)], to = line[Math.min(line.length - 1, i + 1)], along = to.map((n, k) => n - from[k]), long = Math.hypot(...along) || 1, t = along.map((n) => n / long);
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const n = Math.hypot(...v) || 1; return v.map((k) => k / n); };
    const u = unit(cross(t, [0.13, 0.2, 1])), v = cross(t, u);
    const ring = Array.from({ length: sides }, (_, k) => { const a = (k / sides) * FULL; return shape.point(...at.map((n, j) => n + (u[j] * Math.cos(a) + v[j] * Math.sin(a)) * thick[i])); });
    if (before) { const middle = at.map((n, k) => (n + line[i - 1][k]) / 2); for (let k = 0; k < sides; k++) { const j = (k + 1) % sides; shape.quad([before[k], before[j], ring[j], ring[k]], colour(), middle); } }
    before = ring;
  });
}
/** A chain from one place to another, which hangs down by `sag` in between. */
export function chain(shape, from, to, next, { sag = 0, wide = 16 } = {}) {
  const long = Math.hypot(...to.map((n, i) => n - from[i])), count = Math.max(3, Math.round(long / (wide * 2.9))), at = (i) => from.map((n, k) => n + ((to[k] - n) * i) / count + (k === 1 ? Math.sin((i / count) * Math.PI) * sag : 0));
  for (let i = 0; i < count; i++) {
    const [p, q] = [at(i), at(i + 1)], step = q.map((n, k) => n - p[k]), a = p.map((n, k) => n - step[k] * 0.2), b = q.map((n, k) => n + step[k] * 0.2), flat = Math.hypot(step[0], step[2]) || 1;
    // One link lies flat, and the next stands up.
    const side = i % 2 ? [(-step[2] / flat) * wide, 0, (step[0] / flat) * wide] : (() => { const long = Math.hypot(...step); return [(step[0] / flat) * (step[1] / long) * -wide, (flat / long) * wide, (step[2] / flat) * (step[1] / long) * -wide]; })();
    const on = (t, s) => a.map((n, k) => n + (b[k] - n) * t + side[k] * s), shade = 0.35 + next() * 0.5;
    tube(shape, [on(0, 0), on(0.2, 1), on(0.8, 1), on(1, 0), on(0.8, -1), on(0.2, -1), on(0, 0)], Array(7).fill(wide * 0.34), 4, () => iron(shade));
  }
}
/** A bone on the ground: `angle` against the clock from the east. */
export function shaft(shape, x, z, angle, long, thick, next, up = 0) {
  const [dx, dz] = [Math.cos(angle) * long * 0.5, Math.sin(angle) * long * 0.5], y = -up - thick, q = 0.35 + next() * 0.4;
  tube(shape, [[x - dx, y, z - dz], [x - dx * 0.8, y, z - dz * 0.8], [x + dx * 0.8, y, z + dz * 0.8], [x + dx, y, z + dz]], [thick * 1.9, thick, thick, thick * 1.9], 5, () => bone(q + next() * 0.12));
}
/** A skull that looks to the south, or by `turn` further. Its eyes are holes, or glow. */
export function skull(shape, x, y, z, size, turn, next, eyes = hsl(0, 1, 4)) {
  const sides = 8, rows = 5, r = size, at = (i, j) => [x + r * Math.sin((i / rows) * Math.PI) * Math.cos((j / sides) * FULL), y - r * Math.cos((i / rows) * Math.PI) * (i < 3 ? 1 : 0.85), z + r * Math.sin((i / rows) * Math.PI) * Math.sin((j / sides) * FULL)];
  for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) shape.quad([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], bone(0.5 + next() * 0.25), [x, y, z]);
  const front = [Math.sin(turn), -Math.cos(turn)], side = [front[1], -front[0]], on = (a, b, d) => [x + (front[0] * d + side[0] * a) * r, y + b * r, z + (front[1] * d + side[1] * a) * r];
  for (const s of [1, -1]) shape.quad([on(s * 0.16, -0.24, 1.04), on(s * 0.64, -0.24, 0.9), on(s * 0.6, 0.24, 0.9), on(s * 0.18, 0.24, 1.04)], eyes, [x, y, z]);
  shape.quad([on(-0.42, 0.5, 0.97), on(0.42, 0.5, 0.97), on(0.36, 1.05, 0.87), on(-0.36, 1.05, 0.87)], bone(0.35), [x, y, z]);
}
/** A bowl of red fire on a dark foot, bone at both ends. */
export function brazier(shape, x, z, next) {
  shape.lathe(x, z, [[-26, 30], [-20, 40], [0, 42]], 8, () => bone(0.15 + next() * 0.3));
  shape.lathe(x, z, [[-112, 24], [-24, 26]], 8, () => iron(0.5 + next() * 0.4));
  shape.lathe(x, z, [[-156, 38], [-156, 48], [-108, 30]], 8, (r) => (r ? bone(0.3 + next() * 0.3) : hsl(1, 7, 50)));
  for (let i = 0; i < 6; i++) {
    const turn = (i / 5) * FULL, off = i < 5 ? 20 : 0, tall = i < 5 ? 60 + next() * 46 : 160;
    shape.lathe(x + Math.cos(turn) * off, z + Math.sin(turn) * off, [[-150 - tall, 0], [-150 - tall * 0.5, 15], [-146, i < 5 ? 17 : 26]], 5, (r) => (i < 5 ? hsl(1, 7, 44 + r * 10 + next() * 8) : hsl(2, 7, 64 + r * 12)), { turn: next() });
  }
}
/** Blood on the floor, round but not quite. */
export function puddle(shape, x, z, r, next, up = 4) {
  const middle = shape.point(x, -up, z), sides = 14, edge = Array.from({ length: sides }, (_, i) => { const far = r * (0.84 + next() * 0.3); return shape.point(x + Math.cos((i / sides) * FULL) * far, -up, z + Math.sin((i / sides) * FULL) * far); });
  for (let i = 0; i < sides; i++) shape.away(middle, edge[i], edge[(i + 1) % sides], blood(0.3 + next() * 0.16), [x, 900, z]);
}
