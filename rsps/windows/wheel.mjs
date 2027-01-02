// The drawings of the upgrading station: black stone in a gold frame, and the wheel that says whether an upgrade works.
import { ASCENSION, PERKS, CHANCES, FRAMES, MIDDLE, PIP, SIDES, WHEEL, FIRST } from "./wheel-sizes.mjs";

const TURN = Math.PI * 2, INNER = 55, OUTER = 92;
const spot = (r, turn) => [r * Math.sin(turn * TURN), -r * Math.cos(turn * TURN)].map((n) => n.toFixed(2)).join(" ");
/** A piece of a ring, from one share of a turn to another. */
function ring(from, to, start, end) {
  const long = end - start > 0.5 ? 1 : 0, stop = Math.min(end, start + 0.9999);
  return `M${spot(to, start)}A${to} ${to} 0 ${long} 1 ${spot(to, stop)}L${spot(from, stop)}A${from} ${from} 0 ${long} 0 ${spot(from, start)}Z`;
}
export const DEFS = `<defs>
  <linearGradient id="gold" x2="1" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".22" stop-color="#d9a441"/><stop offset=".45" stop-color="#7a4f14"/><stop offset=".6" stop-color="#f5d47c"/><stop offset=".82" stop-color="#96651b"/><stop offset="1" stop-color="#ffe9a6"/></linearGradient>
  ${[["yes", "#0c5a30", "#23a35c", "#5fe096"], ["no", "#4d0c0f", "#a51f22", "#ee5a50"], ["full", "#5a3c10", "#c08a2c", "#ffe9a6"], ["light", "#2a1250", "#7a45c8", "#e0c8ff"]].map(([id, deep, middle, light]) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${OUTER}"><stop offset=".5" stop-color="${deep}"/><stop offset=".85" stop-color="${middle}"/><stop offset="1" stop-color="${light}"/></radialGradient>`).join("")}
  <radialGradient id="ground" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#2c261b"/><stop offset=".6" stop-color="#15120d"/><stop offset="1" stop-color="#080706"/></radialGradient>
  <radialGradient id="hub"><stop offset="0" stop-color="#c9a65a"/><stop offset=".55" stop-color="#4a3a1c"/><stop offset="1" stop-color="#0a0808"/></radialGradient>
  <linearGradient id="button" x2="0" y2="1"><stop offset="0" stop-color="#f7dc8c"/><stop offset=".5" stop-color="#c08a2c"/><stop offset="1" stop-color="#7a5012"/></linearGradient>
  <linearGradient id="sheen" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <filter id="far" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter><filter id="near" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2"/></filter></defs>`;
/** A drawing with its middle at 0, 0. */
export const round = (size, drawing) => `<svg class="art" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-size / 2} ${-size / 2} ${size} ${size}">${DEFS}${drawing}</svg>`;
export const flat = (width, height, drawing) => `<svg class="art" xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${DEFS}${drawing}</svg>`;
export const words = (x, y, text, size, colour, gap = 1) => [[1, "#000"], [0, colour]].map(([off, fill]) => `<text x="${x + off}" y="${y + off}" fill="${fill}" text-anchor="middle" style="font:700 ${size}px Cinzel;letter-spacing:${gap}px">${text}</text>`).join("");

function window(width, height, grain) {
  const [x, y] = MIDDLE, rays = Array.from({ length: 36 }, (_, i) => `<path d="${ring(100, i % 2 ? 128 : 138, i / 36, (i + 0.35) / 36)}" fill="#e9c46a"/>`).join("");
  const studs = Array.from({ length: 40 }, (_, i) => { const [a, b] = spot(97.5, i / 40).split(" "); return `<circle cx="${a}" cy="${b}" r="${i % 2 ? 0.9 : 1.6}" fill="${i % 2 ? "#6b4712" : "#fff3c4"}"/>`; }).join("");
  const side = ([left, top, wide, high]) => `<rect x="${left + 0.5}" y="${top + 0.5}" width="${wide - 1}" height="${high - 1}" rx="3" fill="#000" fill-opacity=".62" stroke="#5e4a22"/><rect x="${left + 1}" y="${top + 1}" width="${wide - 2}" height="22" rx="2" fill="url(#sheen)" opacity=".25"/>`;
  return `<div class="art" style="width:${width}px;height:${height}px">
    <svg class="in" style="inset:0" width="${width}" height="${height}">${DEFS}<rect width="${width}" height="${height}" rx="4" fill="#050403"/><rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="3" fill="url(#gold)"/><rect x="4" y="4" width="${width - 8}" height="${height - 8}" rx="2" fill="url(#ground)"/></svg>
    <div class="in" style="inset:4px">${grain("stone", ".012 .03", 5, 9, 0.5)}</div>
    <svg class="in" style="inset:0" width="${width}" height="${height}"><rect x="6.5" y="6.5" width="${width - 13}" height="${height - 13}" fill="none" stroke="#c79a3c" stroke-opacity=".55"/>
    <g transform="translate(${x} ${y})"><g opacity=".16">${rays}</g><circle r="102" opacity=".6" filter="url(#far)"/><circle r="101" fill="url(#gold)" stroke="#1b1206"/><circle r="94" fill="#0c0906"/>${studs}<circle r="${INNER + 1}" fill="url(#gold)" stroke="#1b1206"/><circle r="51" fill="url(#hub)" stroke="#1b1206"/></g>
    ${SIDES.map(side).join("")}
    ${[[0, 0, 1, 1], [width, 0, -1, 1], [0, height, 1, -1], [width, height, -1, -1]].map(([a, b, c, d]) => `<g transform="translate(${a} ${b}) scale(${c * 0.62} ${d * 0.62})"><path d="M2 2H54L46 10H30Q24 24 10 30V46L2 54Z" fill="#0a0806"/><path d="M3 3H48L42 8H27Q22 21 8 27V42L3 48Z" fill="url(#gold)"/><path d="M14 9l5 5-5 5-5-5z" fill="#111" stroke="#fff3c4"/></g>`).join("")}</svg></div>`;
}
/** The part that turns: green as large as the chance, and red for the rest. */
function wheel(chance) {
  const share = chance / 100, lines = Array.from({ length: 20 }, (_, i) => `<path d="M${spot(INNER, i / 20)}L${spot(OUTER, i / 20)}" stroke="#000" stroke-opacity=".35"/>`).join("");
  const edge = (at) => `<path d="M${spot(INNER - 1, at)}L${spot(OUTER + 1, at)}" stroke="#1b1206" stroke-width="5"/><path d="M${spot(INNER - 1, at)}L${spot(OUTER + 1, at)}" stroke="#f5d47c" stroke-width="2.5"/>`;
  return round(WHEEL, `<path d="${ring(INNER, OUTER, 0, share)}" fill="url(#yes)"/><path d="${ring(INNER, OUTER, share, 1)}" fill="url(#no)"/>${lines}${edge(0)}${edge(share)}`);
}
const whole = round(WHEEL, `<path d="${ring(INNER, OUTER, 0, 1)}" fill="url(#full)"/>`);
/** The ring of an ascension: no chance on it, only light between gold points. */
const light = round(WHEEL, `<path d="${ring(INNER, OUTER, 0, 1)}" fill="url(#light)"/>${Array.from({ length: 12 }, (_, i) => `<path d="M${spot(INNER, (i - 0.22) / 12)}L${spot(i % 3 ? OUTER - 12 : OUTER - 2, i / 12)}L${spot(INNER, (i + 0.22) / 12)}Z" fill="url(#gold)" stroke="#1b1206"/>`).join("")}`);
const pointer = round(56, `<path d="M-12-14H12L0 17Z" fill="#000" opacity=".5" filter="url(#near)" transform="translate(0 3)"/><path d="M-11-12H11L0 17Z" fill="#0c0906"/><path d="M-9-10.500H9L0 13Z" fill="url(#gold)"/><circle cy="-6" r="4" fill="#b01c22" stroke="#0c0906"/><circle cx="-1.200" cy="-7.200" r="1.200" fill="#fff" opacity=".75"/>`);
const NUMERALS = ["I", "II", "III", "IV", "V"];
const pip = (numeral, on) => round(PIP, `${on ? `<path d="M0-14L13 0L0 14L-13 0Z" fill="#e9c46a" filter="url(#near)" opacity=".7"/>` : ""}<path d="M0-13.500L12.500 0L0 13.500L-12.500 0Z" fill="${on ? "url(#button)" : "#0b0908"}" stroke="${on ? "#ffe9a6" : "#5e4a22"}"/>${words(0, 4, numeral, 11, on ? "#fff" : "#9c917a", 0)}`);
export const button = (text, dim) => flat(180, 30, `<rect width="180" height="30" rx="4" fill="#000"/><rect x="2" y="2" width="176" height="26" rx="3" fill="url(#button)" opacity="${dim ? 0.45 : 1}"/><rect x="3" y="3" width="174" height="13" rx="2" fill="url(#sheen)"/>${words(90, 20, text, 14, dim ? "#cdbf9c" : "#fff")}`);
const banner = (text, colour) => flat(196, 34, `<path d="M12 2H184L194 17L184 32H12L2 17Z" fill="#080605" fill-opacity=".94" stroke="${colour}" stroke-width="1.500"/>${words(99, 23, text, 17, colour, 2)}`);
/** One moment of what flies off the wheel once it stands still. */
function burst(won, at) {
  const colour = won ? "#46d07c" : "#e2453f", left = 1 - at;
  let seed = 9;
  const luck = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const sparks = won ? Array.from({ length: 46 }, (_, i) => { const turn = luck(), [x, y] = spot(50 + (34 + luck() * 62) * at, turn).split(" "); return `<circle cx="${x}" cy="${+y + at * at * 14}" r="${(luck() * 1.8 + 0.9).toFixed(1)}" fill="${i % 3 ? "#ffd977" : "#fff"}" opacity="${left.toFixed(2)}"/>`; }).join("") : "";
  return round(WHEEL + 40, `<circle r="50" fill="${colour}" opacity="${(0.65 * left).toFixed(2)}"/><circle r="${54 + at * 46}" fill="none" stroke="${colour}" stroke-width="${1 + 9 * left}" opacity="${left.toFixed(2)}" filter="url(#near)"/>${sparks}`);
}
const slot = (on) => flat(38, 34, `<rect x=".5" y=".5" width="37" height="33" rx="2" fill="${on ? "#a5884a" : "#4c463a"}" stroke="${on ? "#e9c46a" : "#5e4a22"}"/>${on ? `<rect x="1.500" y="1.500" width="35" height="31" rx="1" fill="none" stroke="#fff3c4" stroke-opacity=".6"/>` : ""}`);
const cost = flat(130, 36, `<rect x=".5" y=".5" width="129" height="35" rx="2" fill="#2a251b" stroke="#5e4a22"/>`);
const arrow = (way) => flat(16, 16, `<path d="${way < 0 ? "M11 3L5 8L11 13" : "M5 3L11 8L5 13"}" fill="none" stroke="#e9c46a" stroke-width="2"/>`);

export function wheelPictures(width, height, grain) {
  const all = [["window-gold", window(width, height, grain)], ...CHANCES.map((chance) => [`wheel-${chance}`, wheel(chance)]), ["wheel-full", whole], ["wheel-pointer", pointer],
    ["wheel-upgrade", button("UPGRADE")], ["wheel-spinning", button("SPINNING", true)], ["wheel-again", button("TRY AGAIN")], ["wheel-max", button("MAX LEVEL", true)],
    ...NUMERALS.map((one, i) => [`wheel-level-${i + 1}-off`, pip(one, false)]), ...NUMERALS.map((one, i) => [`wheel-level-${i + 1}-on`, pip(one, true)]),
    ["wheel-success", banner("SUCCESS", "#46d07c")], ["wheel-failed", banner("FAILED", "#ff5f55")], ["wheel-slot", slot(false)], ["wheel-slot-chosen", slot(true)], ["wheel-cost", cost], ["wheel-back", arrow(-1)], ["wheel-on", arrow(1)],
    ...[true, false].flatMap((won) => Array.from({ length: FRAMES }, (_, i) => [`wheel-burst-${won ? "yes" : "no"}-${i}`, burst(won, i / FRAMES)]))];
  const more = [["ascend", button("ASCEND")], ["ascended", button("ASCENDED", true)], ["ascend-done", banner("ASCENDED", "#cfa8ff")], ["ascend-light", light]];
  return Object.fromEntries([[`${PERKS}-perks`, button("PERKS")], ...all.map(([name, drawing], i) => [`${FIRST + i}-${name}`, drawing]), ...more.map(([name, drawing], i) => [`${ASCENSION + i}-${name}`, drawing])]);
}
