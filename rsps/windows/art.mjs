// Draws the pictures of our dark steel windows into `sprites/`. Only needed to change how they look:
//
//   node rsps/windows/art.mjs <Cinzel.ttf>
//
// Needs Playwright. The font is Cinzel (SIL Open Font License), from Google Fonts. The drawings are our own.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { TITLES } = require("../dungeoneering/server/Panels.Dungeoneering.js");
const font = readFileSync(process.argv[2]).toString("base64");

/** Each kind of teleport: a dark, a middle and a light colour, and its symbol on a 24 by 24 square. */
const KINDS = {
  bosses: ["#7e1518", "#e0453a", "#ffb59a", `<path d="M12 2.6c-5 0-8.3 3.4-8.3 7.9 0 2.700 1.200 4.600 3 5.700v3.200c0 .9.7 1.600 1.600 1.600h7.400c.9 0 1.600-.7 1.600-1.600v-3.200c1.800-1.100 3-3 3-5.700 0-4.500-3.300-7.900-8.300-7.900z"/><g class="cut"><circle cx="8.600" cy="11" r="2.300"/><circle cx="15.400" cy="11" r="2.300"/><path d="M12 13.400l1.200 2.400h-2.400z"/><path class="line" d="M9.700 18v3M12 18v3M14.300 18v3"/></g>`],
  skilling: ["#0f5132", "#2fae6c", "#b9f5cf", `<path d="M3 9.500C7 4 14 2.400 20.600 5.200l-.6 1.700c-2.500-.6-4.700-.5-6.600.2l1.500 1.500L5.600 21.400 2.900 18.700 11.900 9.600l-1-1C8.300 9.200 6.200 10.300 4.300 12z"/>`],
  training: ["#143a86", "#4b86ea", "#c3dcff", `<path d="M3 2.600l4 .8 8.900 10.300 1.500-1.400 1.500 1.600-2 1.900 3.200 3.500-1.900 1.900-3.400-3.400-2 2-1.500-1.500 1.500-1.500L3.700 6.600z"/><path d="M21 2.600l-4 .8-4 4.600 1.900 2.200 5.400-3.600zM10.400 11.200l-2.900 3.200-1.400-1.400-1.500 1.600 1.900 1.900-3.300 3.300 1.900 1.900 3.300-3.400 2 2 1.500-1.500-1.500-1.500 2-2.200z"/>`],
  wilderness: ["#43197c", "#9a55e0", "#e6ccff", `<path d="M12.600 1.800c.8 3.700-3.900 5.600-6.200 9.300C3.400 16 6.500 22 12 22c5.300 0 8.300-4.200 7.300-8.700-.6-2.700-2-3.700-2.500-6.100-1.200.8-1.800 2-1.700 3.500C13.200 8.500 14.900 5 12.600 1.800z"/><path class="cut" d="M12 20c-2.400 0-3.700-1.900-3.100-4 .5-1.600 2.200-2.300 2.700-4.400 2 1.500 3.900 3.300 3.600 5.400-.2 1.800-1.500 3-3.200 3z"/>`],
  dungeons: ["#0c4650", "#2ba7bb", "#bdf2fa", `<path d="M2.500 22V11.500a9.500 9.500 0 0 1 19 0V22z"/><g class="cut"><path d="M5.500 22V11.500a6.500 6.500 0 0 1 13 0V22z"/></g><path d="M7.700 7.500h1.900V22H7.700zM11.050 5h1.900v17h-1.900zM14.400 7.500h1.900V22h-1.900zM5 11.300h14v1.900H5zM5 16.500h14v1.900H5z"/>`],
  cities: ["#7a4a0a", "#e0a030", "#ffeab0", `<path d="M3 21V8.500h1.800V6h2v2.500H8.500V21zM15.500 21V8.500h1.700V6h2v2.500H21V21zM8.500 21V11l3.500-7.500 3.500 7.500v10z"/><path class="cut" d="M10.300 21v-4.200a1.700 1.700 0 0 1 3.400 0V21z"/>`],
};

const HEXAGON = "M12 .8L21.700 6.400V17.600L12 23.200 2.300 17.600V6.400Z";
function emblem(kind, size) {
  const [dark, middle, light, drawing] = KINDS[kind];
  const symbol = (colour) => `<g transform="translate(12 12) scale(.6) translate(-12 -12)" fill="${colour}">${drawing}</g>`;
  return `<svg class="art" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24">
    <style>.cut{fill:${dark}}.line{stroke:${dark};fill:none}</style><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.300"/></filter>
    <path d="${HEXAGON}" fill="#07090c"/><path d="${HEXAGON}" transform="translate(12 12) scale(.9) translate(-12 -12)" fill="#2b3138"/>
    <path d="M12 2.200L20.200 7 12 12Z" fill="#525d68"/><path d="M12 2.200L3.800 7 12 12Z" fill="#6d7a86"/><path d="M3.800 7V17L12 12Z" fill="#3a434c"/>
    <path d="M20.200 7V17L12 12Z" fill="#20262c"/><path d="M3.800 17L12 21.800V12Z" fill="#262d34"/><path d="M20.200 17L12 21.800V12Z" fill="#171c21"/>
    <path d="M12 4.800L18.200 8.400V15.600L12 19.200 5.800 15.600V8.400Z" fill="#0b0e12" stroke="${middle}"/><g filter="url(#glow)" opacity=".95">${symbol(middle)}</g>${symbol(light)}</svg>`;
}

const grain = (id, size, depth, seed, strength) => `<svg class="grain" style="opacity:${strength}"><filter id="${id}"><feTurbulence type="fractalNoise" baseFrequency="${size}" numOctaves="${depth}" seed="${seed}"/>
  <feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope="0" intercept="1"/></feComponentTransfer></filter><rect width="100%" height="100%" filter="url(#${id})"/></svg>`;

/** The window itself: a steel rim around dark stone, with a bracket in each corner. */
const WIDTH = 508, HEIGHT = 330;
const backdrop = `<div class="art" style="width:${WIDTH}px;height:${HEIGHT}px;background:#050608">
  <div class="in" style="inset:1px;background:linear-gradient(140deg,#5a6570,#2a3138 30%,#171b20 70%,#434d56)"></div><div class="in" style="inset:3px;background:#0a0c0f"></div>
  <div class="in" style="inset:4px;background:linear-gradient(#262c33,#14181c 40%,#0f1215)">${grain("stone", ".02 .06", 4, 4, 0.55)}${grain("dust", ".7", 2, 9, 0.22)}</div>
  <svg class="in" width="${WIDTH}" height="${HEIGHT}">${[[4, 4, 1, 1], [WIDTH - 4, 4, -1, 1], [WIDTH - 4, HEIGHT - 4, -1, -1], [4, HEIGHT - 4, 1, -1]].map(([x, y, a, b]) => `<g transform="translate(${x} ${y}) scale(${a} ${b})">
    <path d="M0 0H30L22 8H8V22L0 30Z" fill="#39434c" stroke="#7f8c97"/><path d="M5 5l5 2-3 3z" fill="#e2492e"/></g>`).join("")}</svg></div>`;

/** Glass over a coloured box: light edges with cut corners and dark sides, so the box's own colour shows through. `cut` hides the corners. */
function glass(width, height, { corner = 7, label = 0, foot = true } = {}) {
  const c = corner, w = width, h = height, bottom = foot ? `${w - 0.5} ${h - c} ${w - c} ${h - 0.5} ${c} ${h - 0.5} .5 ${h - c}` : `${w - 0.5} ${h} .5 ${h}`;
  const cuts = [`0 0 ${c} 0 0 ${c}`, `${w} 0 ${w - c} 0 ${w} ${c}`, ...(foot ? [`${w} ${h} ${w - c} ${h} ${w} ${h - c}`, `0 ${h} ${c} ${h} 0 ${h - c}`] : [])];
  return `<svg class="art" xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><radialGradient id="dark" cx=".5" cy="${label ? 0.42 : 0.1}" r=".72"><stop offset="0" stop-opacity="0"/><stop offset="1" stop-opacity=".72"/></radialGradient>
    <rect width="${w}" height="${h}" fill="url(#dark)"/>${label ? `<rect y="${h - label}" width="${w}" height="${label}" fill="#06080a" opacity=".72"/><path d="M1 ${h - label - 0.5}H${w - 1}" stroke="#fff" stroke-opacity=".22"/>` : ""}
    ${cuts.map((points) => `<polygon points="${points}" fill="#0a0c0f"/>`).join("")}
    <polygon points=".5 ${c} ${c} .5 ${w - c} .5 ${w - 0.5} ${c} ${bottom}" fill="none" stroke="#fff" stroke-opacity=".3"/></svg>`;
}

const chosenTab = `<div class="art" style="width:96px;height:42px;clip-path:polygon(7px 0,89px 0,96px 7px,96px 42px,0 42px,0 7px);background:#e2492e">
  <div class="in" style="inset:1px 1px 0 1px;clip-path:polygon(7px 0,87px 0,94px 7px,94px 41px,0 41px,0 7px);background:linear-gradient(#6b2216,#1c0d0b)"></div></div>`;
const cross = `<svg class="art" xmlns="http://www.w3.org/2000/svg" width="20" height="20"><path d="M6 6l8 8M14 6l-8 8" stroke="#000" stroke-width="4"/><path d="M6 6l8 8M14 6l-8 8" stroke="#dfe6ec" stroke-width="2"/></svg>`;
/** Light at the top and dark at the foot, to stretch over anything flat. */
const shade = `<div class="art" style="width:8px;height:64px;background:linear-gradient(#ffffff24,#ffffff08 35%,#00000014 60%,#00000070)"></div>`;
/** Cuts a corner off a sheet: the window's own dark, and the light edge along the cut. */
const CORNERS = [["top-left", 0], ["top-right", 90], ["bottom-left", 270], ["bottom-right", 180]];
const corner = (turn) => `<svg class="art" xmlns="http://www.w3.org/2000/svg" width="5" height="5" shape-rendering="crispEdges"><g transform="rotate(${turn} 2.5 2.5)"><path d="M0 0H4V1H3V2H2V3H1V4H0Z" fill="#14181c"/><path d="M4 0H5V1H4V2H3V3H2V4H1V5H0V4H1V3H2V2H3V1H4Z" fill="#717a82"/></g></svg>`;
const title = (words) => `<div class="art" style="width:300px;height:24px;text-align:center;font:16px/24px Cinzel;color:#dfe6ec;text-shadow:0 1px 2px #000,0 0 8px #e2492e88">${words}</div>`;

const PICTURES = {
  "30101-teleport-bosses": emblem("bosses", 24), "30102-teleport-skilling": emblem("skilling", 24), "30103-teleport-training": emblem("training", 24), "30104-teleport-wilderness": emblem("wilderness", 24),
  "30121-tab-bosses": emblem("bosses", 28), "30122-tab-skilling": emblem("skilling", 28), "30123-tab-training": emblem("training", 28), "30124-tab-wilderness": emblem("wilderness", 28), "30125-tab-cities": emblem("cities", 28), "30126-tab-dungeons": emblem("dungeons", 28),
  "30130-window": backdrop, "30131-tab": glass(96, 42, { foot: false }), "30132-tab-chosen": chosenTab, "30133-card": glass(112, 114, { label: 32 }), "30134-close": cross,
  "30135-shade": shade, ...Object.fromEntries(CORNERS.map(([name, turn], i) => [`${30136 + i}-corner-${name}`, corner(turn)])),
  ...Object.fromEntries(Object.entries(TITLES).map(([words, number]) => [`${number}-title-${words.toLowerCase().replaceAll(" ", "-")}`, title(words)])),
};

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, drawing] of Object.entries(PICTURES)) {
  await page.setContent(`<style>@font-face{font-family:Cinzel;src:url(data:font/ttf;base64,${font})}*{margin:0;box-sizing:border-box}body{background:transparent}.art{position:relative;display:block;overflow:hidden}.in,.grain{position:absolute}.grain{inset:0;width:100%;height:100%;mix-blend-mode:overlay}</style>${drawing}`);
  await page.evaluate("document.fonts.ready");
  await page.locator(".art").screenshot({ path: fileURLToPath(new URL(`sprites/${name}.png`, import.meta.url)), omitBackground: true });
}
await browser.close();
