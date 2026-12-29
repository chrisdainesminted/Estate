/** The crack that runs through every page, with gold on one side and blood on the other. On a phone it runs between the halves instead. */
const ground = document.getElementById("ground"), gold = ground.querySelector(".gold"), svg = ground.querySelector(".crack"), NARROW = 820;
const maker = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const text = (points) => points.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join("L");

/** A jagged line from one place to another, straight down or straight across. */
function crack(from, to, seed) {
  const next = maker(seed), down = Math.abs(to[1] - from[1]) > Math.abs(to[0] - from[0]), end = down ? to[1] : to[0], points = [from];
  for (let at = down ? from[1] : from[0]; at < end; ) { at = Math.min(end, at + 26 + next() * 60); const off = (next() - 0.5) * (down ? 74 : 40); points.push(down ? [from[0] + off, at] : [at, from[1] + off]); }
  return points;
}
const twigs = (points, down) => points.filter((_, i) => i % 3 === 1).map(([x, y], i) => { const side = i % 2 ? 1 : -1, one = down ? [[0, 0], [26, 16], [38, 40], [62, 52]] : [[0, 0], [16, 26], [40, 38], [50, 66]]; return `M${text(one.map(([a, b]) => (down ? [x + side * a, y + b] : [x + a, y + side * b])))}`; }).join("");

let was = "";
function draw() {
  const wide = document.body.clientWidth, high = document.body.scrollHeight, narrow = wide <= NARROW, from = document.getElementById("from")?.offsetTop ?? 0, halves = [...document.querySelectorAll("main .g,main .r")].filter((one) => one.offsetParent && !one.closest(".time"));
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
  svg.innerHTML = ["glow g5", "glow g4", "glow g3", "glow g2", "glow g1", "rock", "lava", "core"].map((kind) => lines.map(([line]) => `<path class="${kind}" d="M${text(line)}"/>`).join("")).join("") + lines.map(([line, down]) => `<path class="twig" d="${twigs(line, down)}"/>`).join("");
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
export const split = { draw, flare };
