/** The crack that runs through every page, with gold on one side and blood on the other. On a phone it runs between the halves instead. */
const ground = document.getElementById("ground"), gold = ground.querySelector(".gold"), svg = ground.querySelector(".crack"), NARROW = 820, calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const maker = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const text = (points) => points.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join("L");

/** A jagged line from one place to another, straight down or straight across. */
function crack(from, to, seed) {
  const next = maker(seed), down = Math.abs(to[1] - from[1]) > Math.abs(to[0] - from[0]), end = down ? to[1] : to[0], points = [from];
  for (let at = down ? from[1] : from[0]; at < end; ) { at = Math.min(end, at + 26 + next() * 60); const off = (next() - 0.5) * (down ? 74 : 40); points.push(down ? [from[0] + off, at] : [at, from[1] + off]); }
  return points;
}
const twigs = (points, down) => points.filter((_, i) => i % 3 === 1).map(([x, y], i) => { const side = i % 2 ? 1 : -1, one = down ? [[0, 0], [26, 16], [38, 40], [62, 52]] : [[0, 0], [16, 26], [40, 38], [50, 66]]; return `M${text(one.map(([a, b]) => (down ? [x + side * a, y + b] : [x + a, y + side * b])))}`; }).join("");

let was = "", burning = [];
const lights = [];
/** The lava runs as far as the page has been read, with a spark at its end. On a phone each crack burns across as it comes up. */
function burn() {
  burning.forEach(({ group, line, down, from, long }, i) => {
    const part = calm ? 1 : Math.max(0, Math.min(1, down ? (scrollY + innerHeight * 0.72 - from) / long : (scrollY + innerHeight * 0.88 - from) / (innerHeight * 0.42)));
    const spark = (lights[i] ??= ground.appendChild(Object.assign(document.createElement("i"), { className: "spark" }))), on = part > 0.001 && part < 0.999;
    if (group.lit !== part) group.style.setProperty("--lit", (group.lit = part).toFixed(4));
    spark.hidden = !on;
    if (!on) return;
    let left = part * line.all, k = 1;
    while (k < line.length - 1 && left > line.far[k]) left -= line.far[k++];
    const t = line.far[k] ? Math.min(1, left / line.far[k]) : 0, [x, y] = [0, 1].map((n) => line[k - 1][n] + (line[k][n] - line[k - 1][n]) * t);
    spark.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  });
  lights.forEach((spark, i) => { if (i >= burning.length) spark.hidden = true; });
}
function draw() {
  const wide = document.body.clientWidth, high = document.body.scrollHeight, narrow = wide <= NARROW, from = document.getElementById("from")?.offsetTop ?? 0, halves = [...document.querySelectorAll("main .g,main .r")].filter((one) => one.offsetParent && !one.closest(".time,.hero,.fight"));
  const now = [wide, high, from, narrow && halves.map((one) => one.offsetTop + one.className).join()].join();
  if (now === was) return;
  was = now;
  let area, lines;
  if (!narrow) {
    const line = crack([wide / 2, from], [wide / 2, high], 5);
    lines = [[line, true]];
    area = `M0 ${from}L${text(line)}L0 ${high}Z`;
  } else {
    // A crack wherever the side changes on the way down.
    const turns = [];
    let side = "g";
    for (const one of halves) { const mine = one.classList.contains("r") ? "r" : "g"; if (mine !== side) { turns.push(one.getBoundingClientRect().top + scrollY); side = mine; } }
    lines = turns.map((y, i) => [crack([0, y], [wide, y], 5 + i), false]);
    area = "";
    for (let i = 0; i <= lines.length; i += 2) {
      const above = lines[i - 1]?.[0] ?? [[0, from], [wide, from]], under = lines[i]?.[0] ?? [[0, high], [wide, high]];
      area += `M${text(above)}L${text([...under].reverse())}Z`;
    }
  }
  gold.style.clipPath = `path("${area}")`;
  const KINDS = ["glow g5", "glow g4", "glow g3", "glow g2", "glow g1", "rock", "lava", "core"];
  svg.innerHTML = lines.map(([line, down]) => `<g>${KINDS.map((kind) => `<path class="${kind}" pathLength="1" d="M${text(line)}"/>`).join("")}<path class="twig" d="${twigs(line, down)}"/></g>`).join("");
  burning = lines.map(([line, down], i) => {
    line.far = line.map(([x, y], k) => (k ? Math.hypot(x - line[k - 1][0], y - line[k - 1][1]) : 0)); line.all = line.far.reduce((a, b) => a + b, 0);
    return { group: svg.children[i], line, down, from: line[0][1], long: line.at(-1)[1] - line[0][1] };
  });
  burn();
}
let cooling;
/** The lava wells up for a moment. */
function flare() {
  cancelAnimationFrame(cooling);
  const start = performance.now();
  const cool = (now) => { const heat = Math.max(0, 1 - (now - start) / 1400); ground.style.setProperty("--heat", heat.toFixed(3)); if (heat) cooling = requestAnimationFrame(cool); };
  cooling = requestAnimationFrame(cool);
}
new ResizeObserver(() => requestAnimationFrame(draw)).observe(document.body);
let soon = 0;
addEventListener("scroll", () => { soon ||= requestAnimationFrame(() => { soon = 0; burn(); }); }, { passive: true });
export const split = { draw, flare };
