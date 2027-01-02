// The sky around home: a sunset, all the way round and below the islands too, with a low sun and wisps of cloud.
import { hsl, random } from "./shape.mjs";

const FAR = 8000;
/** The colour at a height, from straight down (-1.6) to straight up. */
const STOPS = [[-1.6, 0xb87868], [-0.7, 0xd09478], [-0.2, 0xecb084], [0, 0xfcd08c], [0.07, 0xf4a468], [0.2, 0xd87c68], [0.45, 0x90688c], [0.9, 0x4c5c94], [1.6, 0x303f78]];
export const SUN = { around: Math.PI * -0.085, up: -0.01, size: 0.075, colour: 0xfff0b8 };
const WISP = 0xffe8c8;

const parts = (colour) => [colour >> 16, (colour >> 8) & 255, colour & 255];
const mix = (a, b, t) => parts(a).reduce((sum, value, i) => (sum << 8) | Math.round(value * (1 - t) + parts(b)[i] * t), 0);
function toGame(colour) {
  const [r, g, b] = parts(colour).map((value) => value / 255), high = Math.max(r, g, b), low = Math.min(r, g, b), light = (high + low) / 2, range = high - low;
  if (!range) return hsl(0, 0, light * 127);
  const hue = high === r ? ((g - b) / range + 6) % 6 : high === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return hsl(Math.round((hue / 6) * 63), (range / (light < 0.5 ? high + low : 2 - high - low)) * 7, light * 127);
}
const HOME = { stops: STOPS, sun: SUN, glow: [[1.35, 0.25], [1.15, 0.45], [1, 1]], wisp: WISP };
const along = (STOPS) => (up) => {
  const i = STOPS.findIndex(([to], n) => n && up <= to);
  if (i < 0) return STOPS.at(-1)[1];
  const [from, a] = STOPS[i - 1], [to, b] = STOPS[i];
  return mix(a, b, (up - from) / (to - from));
};

/** `look`: another sky of the same make, with its own colours from low to high, its own sun or moon with a glow [[size, strength], …], its own clouds and, on a moon, `spots` [aside, up, size]. */
export function sunset({ stops, sun: SUN, glow, wisp: WISP, spots = [], spot } = HOME) {
  const colourAt = along(stops), points = [], faces = [], next = random(7);
  const point = (around, up, far = FAR) => points.push({ at: [Math.sin(around) * Math.cos(up) * far, -Math.sin(up) * far, Math.cos(around) * Math.cos(up) * far].map((value) => Math.round(value) || 0) }) - 1;
  const face = (a, b, c, colour) => faces.push({ corners: [a, b, c], colour: toGame(colour), shade: 1, clear: 0, order: 0, group: 0 });

  const sides = 56, bands = 60;
  const grid = Array.from({ length: bands + 1 }, (_, band) => {
    const up = -1.57 + (Math.PI / 2 + 1.57) * (band / bands);
    return { up, ring: Array.from({ length: sides }, (_, side) => point(((side + (band & 1) / 2) / sides) * 2 * Math.PI, up + (band && band < bands ? (next() - 0.5) * 0.02 : 0))) };
  });
  for (let band = 0; band < bands; band++) for (let side = 0; side < sides; side++) {
    const other = (side + 1) % sides, [a, c, d, e] = [grid[band].ring[side], grid[band].ring[other], grid[band + 1].ring[side], grid[band + 1].ring[other]];
    const colour = () => colourAt((grid[band].up + grid[band + 1].up) / 2 + (next() - 0.5) * 0.012);
    if (band & 1) { face(a, c, e, colour()); face(a, e, d, colour()); } else { face(a, c, d, colour()); face(c, e, d, colour()); }
  }

  const disc = (size, colour, far, aside = 0, up = 0) => {
    const middle = point(SUN.around + aside, SUN.up + up, far), ring = Array.from({ length: 18 }, (_, i) => point(SUN.around + aside + Math.cos((i / 18) * 6.2832) * size, SUN.up + up + Math.sin((i / 18) * 6.2832) * size, far));
    ring.forEach((at, i) => face(middle, at, ring[(i + 1) % 18], colour));
  };
  const nearest = 300;
  glow.forEach(([size, bright], i) => disc(SUN.size * size, mix(colourAt(SUN.up), SUN.colour, bright), FAR - nearest + (glow.length - 1 - i) * 50));
  spots.forEach(([aside, up, size], i) => disc(SUN.size * size, spot, FAR - nearest - 4 - i * 4, SUN.size * aside, SUN.size * up));

  const wisp = (around, up, wide, high, colour, far) => {
    const middle = point(around, up, far), ring = Array.from({ length: 12 }, (_, i) => {
      const t = (i / 12) * 6.2832, tall = Math.sin(t) > 0 ? 1 + 0.35 * Math.sin(t * 3 + around * 9) : 0.45;
      return point(around + (Math.cos(t) * wide) / Math.max(0.3, Math.cos(up)), up + Math.sin(t) * high * tall, far);
    });
    ring.forEach((at, i) => face(middle, at, ring[(i + 1) % 12], colour));
  };
  for (let i = 0; i < 95; i++) {
    const up = -0.05 - next() ** 1.5 * 1.15, around = next() * 6.283, size = 0.35 + Math.min(1, -up * 1.3), bright = 0.12 + next() * 0.3;
    for (let part = 0; part < 4; part++) wisp(around + (part - 1.5) * 0.13 * size, up + (next() - 0.5) * 0.02 * size, (0.1 + next() * 0.1) * size, (0.018 + next() * 0.02) * size, mix(colourAt(up), WISP, bright + part * 0.05), FAR - 300 - i * 3 - part);
  }
  for (let i = 0; i < 16; i++) {
    const up = 0.05 + next() * 0.35, around = next() * 6.283, bright = 0.12 + next() * 0.25;
    for (let part = 0; part < 4; part++) wisp(around + (part - 1.5) * 0.08, up + (next() - 0.5) * 0.01, 0.07 + next() * 0.07, 0.008 + next() * 0.01, mix(colourAt(up), WISP, bright), FAR - 420 - i * 3 - part);
  }
  return { points, faces, groups: { points: false, faces: false } };
}

const flat = (colour) => `vec3<f32>(${parts(colour).map((value) => (value / 255).toFixed(4)).join(", ")})`;
const sunAt = [Math.sin(SUN.around) * Math.cos(SUN.up), -Math.sin(SUN.up), Math.cos(SUN.around) * Math.cos(SUN.up)].map((value) => value.toFixed(5)).join(", ");
/** The same sky for UHD, worked out for every dot instead of painted on triangles: the same colours and the same sun, with soft clouds. */
export const SMOOTH_SKY = `
fn homeHash(p: vec2<f32>) -> f32 {
    let q = fract(vec3<f32>(p.xyx) * 0.1031);
    let r = q + dot(q, q.yzx + 33.33);
    return fract((r.x + r.y) * r.z);
}
fn homeNoise(p: vec2<f32>) -> f32 {
    let i = floor(p);
    let f = fract(p);
    let u = f * f * (3.0 - 2.0 * f);
    return mix(mix(homeHash(i), homeHash(i + vec2<f32>(1.0, 0.0)), u.x), mix(homeHash(i + vec2<f32>(0.0, 1.0)), homeHash(i + vec2<f32>(1.0, 1.0)), u.x), u.y);
}
fn homeClouds(p: vec2<f32>) -> f32 {
    var at = p;
    var sum = 0.0;
    var part = 0.5;
    for (var i = 0; i < 5; i++) {
        sum += homeNoise(at) * part;
        at = vec2<f32>(at.x * 1.6 - at.y * 1.2, at.x * 1.2 + at.y * 1.6) + 7.3;
        part *= 0.5;
    }
    return sum;
}
fn homeSky(way: vec3<f32>) -> vec3<f32> {
    let up = asin(clamp(-way.y, -1.0, 1.0));
    var colour = ${flat(STOPS[0][1])};
${STOPS.slice(1).map(([to, colour], i) => `    colour = mix(colour, ${flat(colour)}, smoothstep(${STOPS[i][0].toFixed(3)}, ${to.toFixed(3)}, up));`).join("\n")}
    let far = acos(clamp(dot(way, vec3<f32>(${sunAt})), -1.0, 1.0));
    colour = mix(colour, ${flat(SUN.colour)}, 0.55 * exp(-far * 5.0));
    // Long streaks low over the land, bigger ones higher up and below.
    let around = atan2(way.x, way.z);
    let high = homeClouds(vec2<f32>(around * 5.0, up * 26.0) + 11.0);
    let wide = homeClouds(way.xz / (abs(way.y) + 0.22) * 2.2 + 3.0);
    let cloud = smoothstep(0.5, 0.74, mix(high, wide, smoothstep(0.1, 0.5, abs(up)))) * smoothstep(0.0, 0.09, abs(up));
    let lit = mix(mix(colour, ${flat(WISP)}, 0.42), ${flat(SUN.colour)}, 0.6 * exp(-far * 2.5));
    colour = mix(colour, lit, cloud * 0.8);
    return mix(colour, ${flat(SUN.colour)}, 1.0 - smoothstep(${(SUN.size * 0.94).toFixed(4)}, ${(SUN.size * 1.06).toFixed(4)}, far));
}
`;
