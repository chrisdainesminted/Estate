/**
 * What is under the picture on the home page: the dark ground cracks as it comes up, and breaks open from the picture down, with
 * gold on one side and red on the other. Behind it are the two sides of the world.
 */
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, SVG = "http://www.w3.org/2000/svg";
const between = (from, to, x) => { const t = Math.max(0, Math.min(1, (x - from) / (to - from))); return t * t * (3 - 2 * t); };
const path = (points) => points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L");

/** The way the ground breaks: a jagged line down the middle, how rough each side of it is, and the smaller cracks that leave it. */
function broken(wide, high) {
  let seed = 11;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647, k = Math.min(1, 0.45 + wide / 2200), sway = Math.min(66, wide * 0.045), line = [{ x: wide / 2, y: 0, left: 0, right: 0 }], twigs = [];
  for (let y = 0, side = 1; y < high; side = -side) { y = Math.min(high, y + (20 + next() * 52) * k); line.push({ x: y >= high ? wide / 2 : wide / 2 + side * (3 + next() ** 2 * sway), y, left: (next() - 0.5) * 80 * k, right: (next() - 0.5) * 80 * k }); }
  line.forEach((from, i) => {
    if (i % 3 !== 1 || i > line.length - 2) return;
    const side = i % 2 ? -1 : 1, points = [[0, 0]];
    for (let j = 0, long = 2 + next() * 4; j < long; j++) points.push([points[j][0] + side * (14 + next() * 60) * k, points[j][1] + (next() - 0.35) * 70 * k]);
    twigs.push({ from, side, points });
  });
  return { line, twigs };
}
/** The first part of a line, as much of it as is asked for. */
function part(points, much) {
  const at = much * (points.length - 1), whole = Math.floor(at), some = points.slice(0, whole + 1);
  if (whole < points.length - 1) { const [a, b] = [points[whole], points[whole + 1]], t = at - whole; some.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  return some;
}

/** Where the edge runs far sideways it gets teeth too, always the same ones. */
const toothed = (points, k) => points.flatMap((to, i) => {
  const from = points[i - 1], wide = from ? Math.abs(to[0] - from[0]) : 0, count = Math.min(9, Math.floor(wide / (46 * k)));
  return [...Array.from({ length: count }, (_, j) => { const t = (j + 1) / (count + 1), up = (((i * 7 + j * 5) % 9) / 8 - 0.5) * (j % 2 ? 1 : -1) + (j % 2 ? 0.35 : -0.35); return [from[0] + (to[0] - from[0]) * (t + (((i + j * 3) % 5) - 2) * 0.012), Math.max(0, from[1] + (to[1] - from[1]) * t + up * Math.min(44, wide * 0.3) * k)]; }), to];
});

let stop = () => {};
export function openGround(place) {
  stop();
  const seam = place.querySelector(".seam"), cover = place.querySelector(".cover"), gold = place.querySelector(".goldside"), sides = place.querySelector(".sides");
  const add = (svg, kind) => { const one = document.createElementNS(SVG, "path"); one.setAttribute("class", kind); svg.append(one); return one; };
  const lava = ["glow w5", "glow w4", "glow w3", "glow w2", "glow w1", "rock", "lava", "core"].map((kind) => add(seam, kind));
  const halves = ["gold-edge", "red-edge"].map((kind) => ({ dark: add(cover, "dark"), rim: add(cover, "rim"), hot: add(cover, `hot ${kind}`), small: add(cover, `small ${kind}`) }));
  let size = "", wide = 0, high = 0, line = [], twigs = [], shown = -1, at = 0, frame = 0;
  function lay() {
    if (size === `${place.clientWidth} ${place.clientHeight}`) return;
    wide = place.clientWidth; high = place.clientHeight; size = `${wide} ${high}`;
    ({ line, twigs } = broken(wide, high));
    const d = path(line.map(({ x, y }) => [x, y]));
    gold.style.clipPath = `path("M0 0L${d}L0 ${high}Z")`;
    for (const one of lava) one.setAttribute("d", `M${d}`);
    shown = -1;
  }
  function show(p) {
    if (!high || Math.abs(p - shown) < 0.0003) return;
    shown = p;
    // The crack runs ahead, and the ground opens behind it. By the picture it stays a point.
    const tip = between(0, 0.62, p) * high, gone = between(0.16, 1, p) * 1.75, full = wide / 2 + 130, mouth = Math.min(210, 70 + wide * 0.12);
    const off = (y) => full * between(0, 0.75, gone - y / high) * Math.min(1, y / mouth);
    seam.style.opacity = between(0.1, 0.3, p);
    halves.forEach(({ dark, rim, hot, small }, right) => {
      const side = right ? 1 : -1, edge = toothed(line.map((one) => { const o = off(one.y); return [one.x + side * o + (right ? one.right : one.left) * Math.min(1, o / 90), one.y]; }), Math.min(1, 0.6 + wide / 3000)), out = right ? wide + 400 : -400;
      dark.setAttribute("d", `M${out} -2L${path(edge)}L${out} ${high + 2}Z`);
      const run = [];
      for (const [i, one] of edge.entries()) { if (one[1] <= tip) { run.push(one); continue; } const was = edge[i - 1], t = (tip - was[1]) / (one[1] - was[1]); run.push([was[0] + (one[0] - was[0]) * t, tip]); break; }
      const d = tip > 1 ? `M${path(run)}` : "";
      rim.setAttribute("d", d); hot.setAttribute("d", d);
      small.setAttribute("d", twigs.map(({ from, side: to, points }) => { const much = between(from.y, from.y + high * 0.25, tip * 1.25); if (to !== side || !much) return ""; const x = from.x + side * off(from.y); return `M${path(part(points, much).map(([a, b]) => [x + a, from.y + b]))}`; }).join(""));
    });
    sides.inert = p < 0.5;
  }
  /** It begins as the place comes into view, and is open when it fills the screen. */
  const wanted = () => Math.max(0, Math.min(1, (innerHeight * 0.96 - place.getBoundingClientRect().top) / (Math.min(innerHeight, high) * 0.92)));
  /** The ground follows the page softly, so that a mouse wheel's steps don't show. */
  function step() {
    const to = wanted();
    at += (to - at) * 0.2;
    if (Math.abs(to - at) < 0.0006) at = to;
    show(at);
    frame = at === to ? 0 : requestAnimationFrame(step);
  }
  const wake = () => { frame ||= requestAnimationFrame(step); }, again = () => { lay(); at = calm ? 1 : wanted(); show(at); };
  const watch = new ResizeObserver(again);
  watch.observe(place);
  if (!calm) { addEventListener("scroll", wake, { passive: true }); addEventListener("resize", wake); }
  again();
  stop = () => { watch.disconnect(); removeEventListener("scroll", wake); removeEventListener("resize", wake); cancelAnimationFrame(frame); };
}
