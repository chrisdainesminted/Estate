/**
 * Draws the server's mark: a dragon's head made of its horns, a small second pair inside them, and its eyes.
 *
 *     node rsps/title/mark.mjs
 *
 * It writes `art/mark.svg`, black on nothing, and `art/mark-gold.svg`, the same on a round gold ground for dark places.
 */
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** The right half, with 0 as the middle. Its left half is its mirror image. */
const HORN = "M176 200C268 300 244 420 164 482C104 528 84 590 90 660L0 772L0 700L42 646C34 560 58 494 118 442C182 388 206 306 176 200Z";
const OUTSIDE = [[[176, 200], [268, 300], [244, 420], [164, 482]], [[164, 482], [104, 528], [84, 590], [90, 660]]];
const INSIDE = [[[42, 646], [34, 560], [58, 494], [118, 442]], [[118, 442], [182, 388], [206, 306], [176, 200]]];

const range = (from, to, steps = 60) => Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps);

function bezier([a, b, c, d], t) {
  const u = 1 - t;
  return [0, 1].map((i) => a[i] * u ** 3 + 3 * b[i] * u * u * t + 3 * c[i] * u * t * t + d[i] * t ** 3);
}

/** A line that runs beside an edge of the horn with an even gap, between two parts of its length (0 to 1). */
function beside(edge, from, to, gap) {
  const points = [...edge.flatMap((part) => range(0, 1, 200).slice(0, -1).map((t) => bezier(part, t))), edge.at(-1)[3]];
  const length = [0];
  for (let i = 1; i < points.length; i++) length.push(length[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  return range(from, to).map((part) => {
    const at = Math.max(0, length.findIndex((l) => l >= part * length.at(-1)));
    // Its direction over a wide stretch: where two parts of the edge meet there is no bump then.
    const [ax, ay] = points[Math.max(0, at - 45)], [bx, by] = points[Math.min(points.length - 1, at + 45)];
    const far = gap / Math.hypot(bx - ax, by - ay);
    return [points[at][0] + (by - ay) * far, points[at][1] - (bx - ax) * far];
  });
}

/** A blade: one edge runs beside the horn, the other bends back to where it began. */
function blade(edge, from, to, gap, bend, back) {
  const line = beside(edge, from, to, gap);
  const points = [...line, ...range(0, 1).slice(1, -1).map((t) => bezier([line.at(-1), bend, back, line[0]], t))];
  return `M${points.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}Z`;
}

const EYE = blade(OUTSIDE, 0.43, 0.9, 32, [166, 592], [226, 548]);
const SMALL_HORN = blade(INSIDE, 0.17, 0.76, 32, [104, 372], [2, 440]);

export function mark(ink = "#000") {
  const half = `<path stroke-width="16" d="${HORN}"/><path stroke-width="8" d="${EYE}"/><path stroke-width="8" d="${SMALL_HORN}"/>`;
  return `<g fill="${ink}" stroke="${ink}" stroke-linejoin="round">${half}<g transform="scale(-1 1)">${half}</g></g>`;
}

const file = (box, inside) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${inside}</svg>\n`;
export const plain = () => file("-300 186 600 600", mark());
export const gold = () => file("-410 66 820 820", `<defs><radialGradient id="g" cx=".5" cy=".38" r=".62"><stop stop-color="#ffd873"/><stop offset=".58" stop-color="#e2a02a"/><stop offset="1" stop-color="#94580d"/></radialGradient></defs><circle cy="476" r="410" fill="url(#g)"/>${mark()}`);

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  writeFileSync(new URL("art/mark.svg", import.meta.url), plain());
  writeFileSync(new URL("art/mark-gold.svg", import.meta.url), gold());
}
