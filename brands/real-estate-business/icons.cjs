// Renders NorthKey's icons and link preview into brands/real-estate-business/public/,
// which scripts/rebrand.mjs copies over public/. The drawing comes from
// src/lib/brand.js here. Needs Playwright with Chromium (or CHROME_PATH set to a Chrome).
// Usage: node brands/real-estate-business/icons.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, 'public');
const ROOT = path.join(__dirname, '..', '..');
const b64 = (file) => fs.readFileSync(path.join(OUT, file)).toString('base64');

// The single tree on espresso. `room` is how much of the tile the drawing
// fills: 0.65 for app icons (inside the maskable safe zone, the middle 80%),
// more for browser tabs, where every pixel counts.
const tile = ({ ICON, MARK, iconSvg }, room) => {
  const [x, y, w, h] = ICON.bounds;
  const side = w / room;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${+side.toFixed(2)} ${+side.toFixed(2)}"><path d="M0 0H${+side.toFixed(2)}V${+side.toFixed(2)}H0Z" fill="${MARK.color}"/><g transform="translate(${+((side - w) / 2 - x).toFixed(2)} ${+((side - h) / 2 - y).toFixed(2)})">${iconSvg(MARK.light, MARK.accent)}</g></svg>`;
};

/** The link preview: the logo, the homepage's question, and its map with the sample buyer's cities lit. */
async function og({ MARK, markSvg }) {
  const { cityReach } = await import(path.join(ROOT, 'src/lib/reach.js'));
  const { DEFAULT_MARKET } = await import(path.join(ROOT, 'src/lib/market.js'));
  const reach = cityReach({ income: 110000, savings: 60000, ratePct: DEFAULT_MARKET.rate });
  const places = fs.readFileSync(path.join(__dirname, 'src/landing/CanadaMap.jsx'), 'utf8').matchAll(/^ {2}'?([a-z-]+)'?: \[(\d+), (\d+),/gm);
  const dots = [...places]
    .map(([, key, x, y]) => ({ x, y, on: reach[key] === 'own' }))
    .sort((a, b) => a.on - b.on)
    .map(({ x, y, on }) => (on ? `<path d="M${x} ${y - 17}L${+x + 17} ${y}L${x} ${+y + 17}L${x - 17} ${y}Z" fill="${MARK.color}"/>` : `<path d="M${x} ${y - 9}L${+x + 9} ${y}L${x} ${+y + 9}L${x - 9} ${y}Z" fill="#FFFDF9" stroke="#A98A63" stroke-width="2.4"/>`))
    .join('');
  const land = fs.readFileSync(path.join(OUT, 'landing/canada.svg'), 'utf8').match(/<path d="([^"]+)"/)[1];
  return `<style>@font-face{font-family:N;src:url(data:font/woff2;base64,${b64('fonts/newsreader-display.woff2')});font-weight:300 400}</style>
<body style="margin:0;width:1200px;height:630px;background:#FFFDF9;position:relative;overflow:hidden">
  <svg viewBox="-8 -200 1348 1067" width="716" style="position:absolute;right:14px;bottom:24px;overflow:visible"><path d="${land}" fill="#EDE4D3"/>${dots}</svg>
  <svg viewBox="${MARK.viewBox}" width="230" style="position:absolute;left:72px;top:60px">${markSvg()}</svg>
  <div style="position:absolute;left:72px;bottom:60px;width:470px;font:300 64px/1.05 N;letter-spacing:-.028em;color:${MARK.color}">Where in Canada could you buy a home?</div>
</body>`;
}

function icoFrom(png, size) {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(1, 4);
  head.writeUInt8(size, 6);
  head.writeUInt8(size, 7);
  head.writeUInt16LE(1, 10);
  head.writeUInt16LE(32, 12);
  head.writeUInt32LE(png.length, 14);
  head.writeUInt32LE(22, 18);
  return Buffer.concat([head, png]);
}

(async () => {
  const brand = await import(path.join(__dirname, 'src/lib/brand.js'));
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const shoot = async (html, w, h, file) => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(`<!doctype html><html>${html}</html>`);
    await p.evaluate(() => document.fonts.ready);
    const png = await p.screenshot();
    await p.close();
    fs.writeFileSync(path.join(OUT, file), file.endsWith('.ico') ? icoFrom(png, w) : png);
    console.log(file);
  };
  const icon = (size, room) => `<style>svg{display:block;width:${size}px;height:${size}px}</style><body style="margin:0">${tile(brand, room)}</body>`;
  await shoot(icon(180, 0.65), 180, 180, 'apple-touch-icon.png');
  await shoot(icon(192, 0.65), 192, 192, 'icon-192.png');
  await shoot(icon(512, 0.65), 512, 512, 'icon-512.png');
  await shoot(icon(32, 0.86), 32, 32, 'favicon-32.png');
  await shoot(icon(48, 0.86), 48, 48, 'favicon.ico');
  fs.writeFileSync(path.join(OUT, 'favicon.svg'), `${tile(brand, 0.86)}\n`);
  await shoot(await og(brand), 1200, 630, 'og.png');
  await b.close();
})();
