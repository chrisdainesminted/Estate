/**
 * The top of the home page: one picture of both bosses. On the way down a crack runs through the middle of it, in gold and red,
 * and the picture breaks in two. Behind it are the two sides of the world.
 */
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, SVG = "http://www.w3.org/2000/svg";
const between = (from, to, x) => { const t = Math.max(0, Math.min(1, (x - from) / (to - from))); return t * t * (3 - 2 * t); };
const path = (points) => points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L");

/** The way the picture breaks: a jagged line down the middle, and the smaller cracks that leave it. */
function broken(wide, high) {
  let seed = 11;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647, k = Math.min(1, 0.45 + wide / 2200), sway = Math.min(66, wide * 0.045), line = [[wide / 2, -4]], twigs = [];
  for (let y = 0, side = 1; y < high; side = -side) { y = Math.min(high + 4, y + (24 + next() * 64) * k); line.push([y > high ? wide / 2 : wide / 2 + side * (3 + next() ** 2 * sway), y]); }
  line.forEach(([x, y], i) => {
    if (i % 3 !== 1 || i > line.length - 2) return;
    const side = i % 2 ? -1 : 1, twig = [[x, y]];
    for (let j = 0, long = 2 + next() * 4; j < long; j++) twig.push([twig[j][0] + side * (14 + next() * 60) * k, twig[j][1] + (next() - 0.35) * 70 * k]);
    twigs.push({ line: twig, at: y / high, side });
  });
  return { line, twigs };
}

let stop = () => {};
export function openHero(hero) {
  stop();
  const pin = hero.querySelector(".pin"), [left, right] = hero.querySelectorAll(".half"), say = hero.querySelector(".say"), sides = hero.querySelector(".sides"), seam = hero.querySelector(".seam"), gold = hero.querySelector(".goldside");
  let size = "", twigs = [], shown = -1, at = 0, frame = 0;
  const draw = (group, kinds, d, long) => { for (const kind of kinds) { const one = document.createElementNS(SVG, "path"); one.setAttribute("class", kind); one.setAttribute("d", `M${d}`); if (long) one.setAttribute("pathLength", 1); group.append(one); } };
  function lay() {
    const wide = pin.clientWidth, high = pin.clientHeight;
    if (size === `${wide} ${high}`) return;
    size = `${wide} ${high}`;
    const { line, twigs: small } = broken(wide, high), d = path(line);
    left.style.clipPath = `path("M-300 -4L${d}L-300 ${high + 4}Z")`;
    right.style.clipPath = `path("M${wide + 300} -4L${d}L${wide + 300} ${high + 4}Z")`;
    gold.style.clipPath = `path("M0 -4L${d}L0 ${high + 4}Z")`;
    for (const svg of hero.querySelectorAll("svg")) svg.replaceChildren();
    draw(seam, ["glow w5", "glow w4", "glow w3", "glow w2", "glow w1", "rock", "lava", "core"], d, true);
    draw(left.querySelector("svg"), ["rim", "hot gold-edge"], d); draw(right.querySelector("svg"), ["rim", "hot red-edge"], d);
    twigs = small.map(({ line: one, at: from, side }) => { const svg = (side < 0 ? left : right).querySelector("svg"), kind = side < 0 ? "gold-edge" : "red-edge"; draw(svg, ["twig rim", `twig hot ${kind}`], path(one), true); return { from, parts: [...svg.children].slice(-2) }; });
    shown = -1;
  }
  function show(p) {
    if (Math.abs(p - shown) < 0.0002) return;
    shown = p;
    // First the crack, then the break. The last part is still, to read what is behind it.
    const run = between(0.02, 0.36, p), open = between(0.36, 0.86, p), wide = pin.clientWidth, off = open * (wide * 0.5 + Math.min(140, wide * 0.24));
    pin.style.setProperty("--run", run.toFixed(4)); pin.style.setProperty("--open", open.toFixed(4));
    pin.style.setProperty("--burst", (between(0.3, 0.4, p) * (1 - between(0.42, 0.62, p))).toFixed(3));
    for (const { from, parts } of twigs) { const part = between(from, from + 0.22, run * 1.24); for (const one of parts) one.style.strokeDashoffset = (1 - part).toFixed(3); }
    left.style.transform = `translate3d(${(-off).toFixed(1)}px,0,0) rotate(${(-2.2 * open).toFixed(3)}deg)`;
    right.style.transform = `translate3d(${off.toFixed(1)}px,0,0) rotate(${(2.2 * open).toFixed(3)}deg)`;
    left.style.visibility = right.style.visibility = open > 0.999 ? "hidden" : "";
    say.style.opacity = 1 - between(0.06, 0.26, p);
    sides.style.opacity = 0.25 + 0.75 * between(0.5, 0.8, p); sides.inert = open < 0.5;
  }
  const wanted = () => { const box = hero.getBoundingClientRect(); return Math.max(0, Math.min(1, -box.top / Math.max(1, box.height - pin.clientHeight))); };
  /** The picture follows the page softly, so that a mouse wheel's steps don't show. */
  function step() {
    const to = wanted();
    at += (to - at) * 0.2;
    if (Math.abs(to - at) < 0.0006) at = to;
    show(at);
    frame = at === to ? 0 : requestAnimationFrame(step);
  }
  const wake = () => { frame ||= requestAnimationFrame(step); }, again = () => { lay(); if (calm) return; at = wanted(); show(at); };
  const watch = new ResizeObserver(again);
  watch.observe(pin);
  if (calm) hero.classList.add("calm"); else addEventListener("scroll", wake, { passive: true });
  again();
  stop = () => { watch.disconnect(); removeEventListener("scroll", wake); cancelAnimationFrame(frame); };
}
