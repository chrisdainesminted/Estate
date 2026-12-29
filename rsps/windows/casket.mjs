// The drawings of a world boss's casket as it opens: a black window in a gold frame, light, and places for what was in it. Solgrim's are gold, and Skarn's the same in red.
import { button, DEFS, flat, round } from "./wheel.mjs";

/** The number of each one's window. After it comes its name (TITLES in dungeoneering/server/Panels.Dungeoneering.js), and then the rest. */
export const FIRST = { casket: 31242, blood: 31250 };
export const RAYS = 560, GLOW = 320, SLOT = 56, BIG = 92;

const window = (width, height, grain) => `<div class="art" style="width:${width}px;height:${height}px">
  <svg class="in" style="inset:0" width="${width}" height="${height}">${DEFS}<radialGradient id="well" cx=".5" cy=".7" r=".8"><stop offset="0" stop-color="#2a2316"/><stop offset=".45" stop-color="#13110f"/><stop offset="1" stop-color="#09090b"/></radialGradient>
  <rect width="${width}" height="${height}" rx="3" fill="#050403"/><rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="2" fill="url(#gold)"/><rect x="4" y="4" width="${width - 8}" height="${height - 8}" fill="url(#well)"/></svg>
  <div class="in" style="inset:4px">${grain("stone", ".012 .03", 5, 9, 0.35)}</div>
  <svg class="in" style="inset:0" width="${width}" height="${height}">${DEFS}<rect x="7.5" y="7.5" width="${width - 15}" height="${height - 15}" fill="none" stroke="#8a6a2c" stroke-opacity=".6"/>
  <linearGradient id="line"><stop offset="0" stop-color="#d9a441" stop-opacity="0"/><stop offset=".25" stop-color="#d9a441"/><stop offset=".75" stop-color="#d9a441"/><stop offset="1" stop-color="#d9a441" stop-opacity="0"/></linearGradient><rect x="${width / 2 - 130}" y="35" width="260" height="1.500" fill="url(#line)"/></svg></div>`;
/** Beams all around, soft at their ends: they turn slowly behind the casket. */
const RAY = 18;
const rays = round(RAYS, `<radialGradient id="beam" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${RAYS / 2}"><stop offset="0" stop-color="#ffe9a6" stop-opacity=".95"/><stop offset=".3" stop-color="#f2bf52" stop-opacity=".62"/><stop offset=".7" stop-color="#c98a24" stop-opacity=".25"/><stop offset="1" stop-color="#8a5a17" stop-opacity="0"/></radialGradient>
  <g filter="url(#near)">${Array.from({ length: RAY }, (_, i) => { const turn = (i / RAY) * Math.PI * 2, half = i % 2 ? 0.065 : 0.1, far = (RAYS / 2) * (i % 2 ? 0.86 : 1), at = (t) => `${(Math.cos(t) * far).toFixed(1)} ${(Math.sin(t) * far).toFixed(1)}`; return `<path d="M0 0L${at(turn - half)}L${at(turn + half)}Z" fill="url(#beam)"/>`; }).join("")}</g>`);
const glow = (id, stops) => round(GLOW, `<radialGradient id="${id}"><stop offset="0" stop-color="#fffdf0"/>${stops}<stop offset="1" stop-color="#e9a830" stop-opacity="0"/></radialGradient><circle r="${GLOW / 2}" fill="url(#${id})"/>`);
const place = (size, special) => flat(size, size, `<rect x="1" y="1" width="${size - 2}" height="${size - 2}" rx="5" fill="#000" fill-opacity=".55"/><rect x="${special ? 2 : 1.5}" y="${special ? 2 : 1.5}" width="${size - (special ? 4 : 3)}" height="${size - (special ? 4 : 3)}" rx="4" fill="${special ? "#3a2c10" : "#1c1a20"}" fill-opacity=".9" stroke="${special ? "url(#gold)" : "#5b5140"}" stroke-width="${special ? 3 : 1}"/><rect x="4" y="4" width="${size - 8}" height="${size * 0.4}" rx="3" fill="url(#sheen)" opacity=".25"/>`);

/** Gold becomes blood red, and what is nearly white only a little so. */
const bloody = (drawing) => drawing.replace(/#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})\b/g, (_, ...parts) => {
  const [r, g, b] = parts.map((part) => parseInt(part, 16)), pale = b / Math.max(1, r) > 0.6, less = pale ? 0.8 : 0.3;
  return `#${[r > 60 ? Math.min(255, r * 1.04) : r, g * less, pale ? b * less : g * less * 0.9].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`;
});

export function casketPictures(width, height, grain) {
  const all = [["casket-rays", rays], ["casket-flash", glow("flash", `<stop offset=".35" stop-color="#ffe9a6" stop-opacity=".95"/><stop offset=".7" stop-color="#f2bf52" stop-opacity=".4"/>`)],
    ["casket-place", place(SLOT, false)], ["casket-place-large", place(BIG, false)], ["casket-place-special", place(BIG, true)], ["casket-take", button("TAKE ALL")]];
  const set = (first, name, paint) => [[`${first}-window-${name}`, paint(window(width, height, grain))], ...all.map(([part, drawing], i) => [`${first + 2 + i}-${part.replace("casket", name)}`, paint(drawing)])];
  return Object.fromEntries([...set(FIRST.casket, "casket", (drawing) => drawing), ...set(FIRST.blood, "blood", bloody)]);
}
