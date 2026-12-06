// Renders NorthKey's icons and link preview into brands/real-estate-business/public/,
// which scripts/rebrand.mjs copies over public/. Needs Playwright with Chromium.
// Usage: node brands/real-estate-business/icons.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, 'public');
const EARTH = '#4A2F1F';
const WALNUT = '#7A5A40';
const TAN = '#BA9160';
const CREAM = '#F6F0E4';
const INK = '#4A2F1F';
const FONT = '<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700&family=Manrope:wght@400;500;600&display=swap" rel="stylesheet">';
// The same mark as src/lib/brand.js here: the key, split earth and tan. Keep
// these two paths and the fit transform in step with that file.
const KEY_LEFT =
  'M100 16L100 41.46L80.46 61L100 80.54L100 183.4L93.5 183.4Q91 183.4 91 180.9L91 97L56.77 62.77Q55 61 56.77 59.23Z';
const KEY_RIGHT =
  'M100 16L143.23 59.23Q145 61 143.23 62.77L109 97L109 136.6L128.2 136.6Q129.7 136.6 129.7 138.1L129.7 147.7Q129.7 149.2 128.2 149.2L109 149.2L109 158.2L119.2 158.2Q120.7 158.2 120.7 159.7L120.7 169.3Q120.7 170.8 119.2 170.8L109 170.8L109 180.9Q109 183.4 106.5 183.4L100 183.4L100 80.54L119.54 61L100 41.46Z';
const key = (left = EARTH, right = TAN) =>
  `<g transform="translate(-2.284 -2.206) scale(0.262843)"><path d="${KEY_LEFT}" fill="${left}"/><path d="${KEY_RIGHT}" fill="${right}"/></g>`;
const MARK = key();
const markSvg = (size, left, right) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 48 48">${key(left, right)}</svg>`;

// App icons: full-bleed earth (the phone rounds the corners) with the key in
// cream and tan, inside the maskable safe zone (the middle 80%).
const icon = (size) =>
  `<body style="margin:0;width:${size}px;height:${size}px;background:${EARTH};display:grid;place-items:center">${markSvg(Math.round(size * 0.68), CREAM, TAN)}</body>`;
const favicon = (size) => `<body style="margin:0;width:${size}px;height:${size}px;background:transparent">${markSvg(size)}</body>`;

const keys = `data:image/webp;base64,${fs.readFileSync(path.join(OUT, 'landing/hw/keys.webp')).toString('base64')}`;
const og = () => `<body style="margin:0;width:1200px;height:630px;background:${CREAM};font-family:Manrope,sans-serif;display:flex;box-sizing:border-box;padding:64px 64px 64px 80px;gap:56px">
  <div style="flex:1 1 0;display:flex;flex-direction:column;justify-content:space-between">
    <div style="display:flex;align-items:center;gap:18px">${markSvg(58)}<span style="font-family:Montserrat;font-size:38px;font-weight:600;letter-spacing:0.12em;color:${INK}">NORTH<span style="color:${WALNUT}">KEY</span></span></div>
    <div>
      <div style="font-family:Montserrat;font-size:62px;line-height:1.04;font-weight:600;letter-spacing:-0.035em;color:${INK}">Real estate shouldn’t be <span style="color:${WALNUT}">scary.</span></div>
      <div style="margin-top:24px;font-size:23px;color:${WALNUT}">Buying, selling, investing and renting · Anywhere in Canada</div>
    </div>
  </div>
  <div style="width:400px;border-radius:28px;background:url(${keys}) center/cover"></div>
</body>`;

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
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
  const b = await chromium.launch(proxy ? { proxy } : {});
  const shoot = async (html, w, h, file) => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(`<!doctype html><html><head>${FONT}</head>${html}</html>`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    const png = await p.screenshot({ omitBackground: file.startsWith('favicon') });
    await p.close();
    fs.writeFileSync(path.join(OUT, file), file.endsWith('.ico') ? icoFrom(png, w) : png);
    console.log(file);
  };
  await shoot(icon(180), 180, 180, 'apple-touch-icon.png');
  await shoot(icon(192), 192, 192, 'icon-192.png');
  await shoot(icon(512), 512, 512, 'icon-512.png');
  await shoot(favicon(32), 32, 32, 'favicon-32.png');
  await shoot(favicon(48), 48, 48, 'favicon.ico');
  await shoot(og(), 1200, 630, 'og.png');
  fs.writeFileSync(path.join(OUT, 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${MARK}</svg>\n`);
  await b.close();
})();
