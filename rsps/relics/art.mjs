// Draws the relics' badges and their window into `windows/sprites`, all our own. Only needed to change how they look:
//
//   node rsps/relics/art.mjs
//
// Needs Playwright.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { BADGES, BADGE, SMALL, WINDOW } = require("./server/Art.Relics.js");
const sprite = (name) => fileURLToPath(new URL(`../windows/sprites/${name}.png`, import.meta.url));

/** What is on each badge, on a 24 by 24 square. */
const SIGNS = {
  haul: `<path d="M5 3l5-1 3 4-2 3 8 11-2 2L8 11 5 12 2 7z"/><path d="M14 4h7v3h-7zM16 8h5v3h-5z"/>`,
  fast: `<path d="M3 5l3-3h9l4 4-2 3-3-3h-2l2 14-3 2-3-14H6z"/>`,
  thumb: `<path d="M12 22V12M12 14C5 14 3 9 3 4c6 0 9 3 9 10zM12 12c0-6 3-8 9-8 0 6-3 9-9 9z" stroke-width="1.500"/>`,
  feet: `<path d="M7 2h7v9l7 4v5H5v-6c1-3 2-7 2-12zM5 21h16v2H5z"/><path d="M1 5h4v2H1zM0 9h4v2H0zM1 13h3v2H1z"/>`,
  quiver: `<path d="M6 9h9l3 13H9zM5 1l3 6H6L3 3zM10 0l1 7H9L8 2zM15 1v6h-3l1-5z"/>`,
  well: `<path d="M12 1l4 3v5l-4 3-4-3V4zM2 13h20v3h-2l-2 7H6l-2-7H2z"/>`,
  clue: `<path d="M5 2h13c3 0 3 5 0 5v12c0 3-2 3-3 3H4c-3 0-3-5 0-5h1zM8 7v1.500h7V7zM8 11v1.500h7V11zM8 15v1.500h5V15z" fill-rule="evenodd"/>`,
  due: `<path d="M12 2.500c-5 0-8.300 3.400-8.300 7.900 0 2.700 1.200 4.600 3 5.700v3.200c0 .9.7 1.600 1.600 1.600h7.400c.9 0 1.600-.7 1.600-1.600v-3.200c1.800-1.100 3-3 3-5.700 0-4.500-3.300-7.900-8.300-7.900zM8.500 8.500a2.400 2.400 0 1 1-.1 0zM15.500 8.500a2.400 2.400 0 1 1-.1 0z" fill-rule="evenodd"/>`,
  delver: `<path d="M2.500 22V11.500a9.500 9.500 0 0 1 19 0V22h-3V11.500a6.500 6.500 0 0 0-13 0V22zM7.700 9h1.900v13H7.700zM11.050 6.500h1.900V22h-1.900zM14.400 9h1.900v13h-1.900z"/>`,
  twice: `<path d="M6 3h5l1 3c4 3 4 13-3.500 13S1 9 5 6zM16 7h4l1 3c4 4 2 12-5 11 4-4 3-9 0-12z"/>`,
  star: `<path d="M12 1l3.200 7.300 7.800.7-6 5.200 1.900 7.800L12 17.800 5.100 22 7 14.200 1 9l7.800-.7z"/>`,
  shard: `<path d="M12 1l5 8-3 13h-4L7 9zM4 9l3 13-5-6zM20 9l2 7-5 6z"/>`,
  brew: `<path d="M9 1h6v2h-1v5l6 10c1 3 0 5-3 5H7c-3 0-4-2-3-5l6-10V3H9z"/>`,
  calm: `<circle cx="12" cy="12" r="4.500"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5M4 4l4 4M16 16l4 4M20 4l-4 4M8 16l-4 4" stroke-width="2.200"/>`,
  stand: `<path d="M12 22C4 16 1 12 1 7.500 1 2 9 1 12 6c3-5 11-4 11 1.500C23 12 20 16 12 22z"/>`,
  blade: `<path d="M21 2l-1 5L9 18l-3-3L17 4zM4 13l7 7-2 2-3-3-3 3-2-2 3-3-2-2z"/>`,
  eye: `<path d="M4 2c9 1 16 8 18 18l-2 .5C17 12 12 7 3.500 4zM3 3l15 15 1-3 3 7-7-3 3-1L3 3z"/><path d="M4 3v17M4 3l16 16" stroke-width="1"/>`,
  mind: `<path d="M10 9h4l1 14H9zM12 0l2 3-2 5-2-5zM5 3l3 2v5L5 8zM19 3l-3 2v5l3-2z"/>`,
  wind: `<path d="M13 1L4 14h6l-2 9 11-14h-7z"/>`,
  hunter: `<path d="M2 1c1 5 3 6 6 6h8c3 0 5-1 6-6 2 6 0 10-3 11v4l-3 3v3H8v-3l-3-3v-4C2 11 0 7 2 1zM8 11l1 4 2-1zM16 11l-1 4-2-1z" fill-rule="evenodd"/>`,
  hands: `<path d="M12 23C7 20 3 17 3 12V6h2.500v6H7V3h2.500v8H11V1h2.500v10H15V3h2.500v10H19V8h2.500v6c0 4-4 7-9.500 9z"/>`,
  soul: `<path d="M12 1c1 4 8 6 8 13 0 5-3 6-3 9-2-1-3-2-5-2s-3 1-5 2c0-3-3-4-3-9 0-4 2-5 3-8 1 1 2 2 2 4 2-2 3-5 3-9zM8.500 12a1.800 2.300 0 1 0 .1 0zM15.500 12a1.800 2.300 0 1 0 .1 0z" fill-rule="evenodd"/>`,
};
const OUTSIDE = "M12 23.500L3 17.500 .7 7.500 6 1H18L23.300 7.500 21 17.500Z", INSIDE = "M12 21L5 16.300 3.200 8.200 7.200 3.200H16.800L20.800 8.200 19 16.300Z";
/** The rim, the top and the bottom of the ground, and the sign: one that is picked, one to pick, one still shut, and the last one's own two. */
const COLOURS = { got: ["#ffb24a", "#c23a18", "#7a1509", "#ffe9b0"], open: ["#e07a2a", "#4a3a2c", "#30261c", "#c9b79c"], shut: ["#4b463e", "#2a2620", "#201c17", "#5c564c"] };
const LAST = { got: ["#d9a4ff", "#7a35c0", "#3a1266", "#f4e4ff"], shut: ["#7d5aa6", "#33224a", "#231733", "#9a7cc0"] };

function badge(name, state, small) {
  const last = name === "soul", [rim, top, bottom, ink] = (last ? LAST : COLOURS)[state], size = small ? 20 : last ? 52 : 34;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>
    <path d="${OUTSIDE}" fill="#0d0a07"/><path d="${OUTSIDE}" transform="translate(12 12) scale(.93) translate(-12 -12)" fill="${rim}"/><path d="${INSIDE}" fill="url(#g)" stroke="#0d0a07" stroke-width=".7"/>
    <g transform="translate(12 11.500) scale(${small ? .56 : .47}) translate(-12 -12)" fill="${ink}" stroke="${ink}" stroke-width="0">${SIGNS[name] ?? ""}</g></svg>`;
}

const browser = await chromium.launch(), page = await browser.newPage({ deviceScaleFactor: 1 });
for (const { name } of BADGES) {
  for (const state of name === "soul" ? ["got", "shut"] : ["got", "open", "shut"]) {
    await page.setContent(`<body style="margin:0">${badge(name, state)}`);
    await page.locator("svg").screenshot({ path: sprite(`${BADGE[name][state]}-relic-${name}-${state}`), omitBackground: true });
  }
}
for (const [name, id] of Object.entries(SMALL)) {
  await page.setContent(`<body style="margin:0">${badge(...name.split("-"), true)}`);
  await page.locator("svg").screenshot({ path: sprite(`${id}-relic-small-${name}`), omitBackground: true });
}
// The stores' window, a little darker.
await page.setContent(`<body style="margin:0"><img style="display:block;filter:brightness(.82)" src="data:image/png;base64,${readFileSync(sprite("30176-window-exchange")).toString("base64")}">`);
writeFileSync(sprite(`${WINDOW}-window-relics`), await page.locator("img").screenshot());
await browser.close();
