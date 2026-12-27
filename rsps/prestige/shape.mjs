/** Makes shapes of our own, and writes them as the game's model files. */
export const add = (a, b, by = 1) => a.map((n, i) => n + b[i] * by);
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => { const size = Math.hypot(...a) || 1; return a.map((n) => n / size); };

/** A closed shape through `rings` of points, each as many or just one. `colour(i)` is for the stretch after ring i. */
export function solid(rings, colour, flat = false) {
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

/** Several closed shapes as one, each point put through `place`, with every face looking outward. */
export function build(parts, place) {
  const points = [], faces = [], flat = [];
  for (const part of parts) {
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

/** What the game draws in front of what, as on its own staffs. */
const PRIORITY = 10;
/** Writes a shape as one of the game's model files. `label` is the part of the body it moves with, if any. */
export function write({ points, faces, flat }, label = null) {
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
