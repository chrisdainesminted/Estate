// Low-poly shapes of our own, in the game's measures: 128 to a tile, and height goes down as it grows.
export const TILE = 128;

/** One of the game's colours: hue 0 to 63, saturation 0 to 7, lightness 2 to 126. */
export const hsl = (hue, saturation, lightness) => ((hue & 63) << 10) | (Math.max(0, Math.min(7, Math.round(saturation))) << 7) | Math.max(2, Math.min(126, Math.round(lightness)));

/** Numbers from 0 to 1 that look random, and are the same every time. */
export function random(seed) {
  let state = seed * 7919 + 13;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

const FULL = Math.PI * 2;

export class Shape {
  points = [];
  faces = [];

  point(x, y, z) {
    this.points.push({ at: [x, y, z].map((value) => Math.round(value) || 0) });
    return this.points.length - 1;
  }

  face(a, b, c, colour, { clear = 0, texture } = {}) {
    this.faces.push({ corners: [a, b, c], colour, shade: 1, clear, order: 0, group: 0, texture });
  }

  /** A face that looks away from a place. */
  away(a, b, c, colour, from, options) {
    const [A, B, C] = [a, b, c].map((i) => this.points[i].at);
    const u = B.map((v, i) => v - A[i]), v = C.map((w, i) => w - A[i]);
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const outward = normal.reduce((sum, n, i) => sum + n * (A[i] + B[i] + C[i] - 3 * from[i]), 0);
    if (outward >= 0) this.face(a, b, c, colour, options); else this.face(a, c, b, colour, options);
  }

  /** Four corners in a row around, as two faces that look away from a place. */
  quad(corners, colour, from) {
    const [a, b, c, d] = corners.map((corner) => (Array.isArray(corner) ? this.point(...corner) : corner));
    this.away(a, b, c, colour, from);
    this.away(a, c, d, colour, from);
  }

  /** A face that shows from both sides. */
  both(a, b, c, colour, options) {
    this.face(a, b, c, colour, options);
    this.face(a, c, b, colour, options);
  }

  /** From a low corner to a high one. `colour` may be a function, asked once for each side. */
  box([x1, y1, z1], [x2, y2, z2], colour, top) {
    const p = [[x1, y1, z1], [x2, y1, z1], [x2, y1, z2], [x1, y1, z2], [x1, y2, z1], [x2, y2, z1], [x2, y2, z2], [x1, y2, z2]].map((at) => this.point(...at));
    const middle = [(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2], up = y1 < y2 ? 0 : 1;
    [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].forEach((side, i) => {
      this.quad(side.map((corner) => p[corner]), i === up && top !== undefined ? top : typeof colour === "function" ? colour(i) : colour, middle);
    });
    return this;
  }

  /** Rings around an upright line, joined to one another: [[height, radius], ...]. */
  lathe(x, z, rings, sides, colour, { turn = 0, wobble = () => 1 } = {}) {
    const made = rings.map(([y, radius], ring) => (radius <= 0.5 ? [this.point(x, y, z)] : Array.from({ length: sides }, (_, side) => {
      const angle = ((side + turn) / sides) * FULL, r = radius * wobble(ring, side);
      return this.point(x + Math.cos(angle) * r, y, z + Math.sin(angle) * r);
    })));
    for (let ring = 0; ring + 1 < made.length; ring++) {
      const middle = [x, (rings[ring][0] + rings[ring + 1][0]) / 2, z];
      const at = (which, side) => (which.length === 1 ? which[0] : which[side % sides]);
      for (let side = 0; side < sides; side++) {
        const a = at(made[ring], side), b = at(made[ring], side + 1), c = at(made[ring + 1], side + 1), d = at(made[ring + 1], side);
        const paint = typeof colour === "function" ? colour(ring, side) : colour;
        if (a !== b) this.away(a, b, d, paint, middle);
        if (c !== d) this.away(b, c, d, paint, middle);
      }
    }
    return this;
  }

  /** A lumpy ball: `flat` under 1 presses it down. */
  ball(x, y, z, radius, flat, colour, sides, next) {
    return this.lathe(x, z, [[y - radius * flat, 0], [y - radius * flat * 0.6, radius * 0.75], [y, radius], [y + radius * flat * 0.55, radius * 0.7], [y + radius * flat * 0.8, 0]],
      sides, colour, { turn: next(), wobble: () => 0.88 + next() * 0.24 });
  }

  /** Something that hangs down, narrower towards its end: a vine. */
  strand(x, y, z, [alongX, alongZ], length, width, colour, next) {
    let left = this.point(x - alongX * width, y, z - alongZ * width), right = this.point(x + alongX * width, y, z + alongZ * width);
    const parts = Math.max(1, Math.round(length / 170));
    for (let part = 1; part <= parts; part++) {
      const half = width * (1 - (part / parts) * 0.75), sway = (next() - 0.5) * 44;
      const l = this.point(x - alongX * (half - sway), y + (length * part) / parts, z - alongZ * (half - sway));
      const r = this.point(x + alongX * (half + sway), y + (length * part) / parts, z + alongZ * (half + sway));
      const paint = colour();
      this.both(left, right, l, paint);
      this.both(right, r, l, paint);
      [left, right] = [l, r];
    }
  }

  model(extra) { return { points: this.points, faces: this.faces, groups: { points: false, faces: false }, ...extra }; }
}
