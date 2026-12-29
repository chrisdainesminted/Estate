/**
 * Films the live scene of the home page for the preview, which has none of the game's shapes: in one go, with a stay at each stop
 * (it repeats there) and a move to the next one. Needs Playwright.
 *
 *   node website/make/film.cjs <tsps> <folder> <width> <height>
 *
 * It writes 0-stay, 0-move, 1-stay ... with a picture a frame. `pack.py` packs each of them.
 */
const { chromium } = require("playwright"), fs = require("node:fs"), http = require("node:http"), path = require("node:path");
const [tsps, out, width, height] = process.argv.slice(2), shapes = path.join(tsps, "server/data/website/shapes"), scene = path.join(__dirname, "../page/scene.js");
const STOPS = [0, 0.32, 0.59, 0.81, 1], STAY = 60, MOVES = [48, 48, 40, 48], STEP = 1000 / 12;
const PAGE = `<style>body{margin:0;background:#000}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas><script type=module>
const { begin } = await import("/scene.js"); window.scene = await begin(document.querySelector("canvas"), { from: "/shapes", clock: 1 }); window.ready = 1</script>`;
const server = http.createServer((ask, answer) => {
  if (ask.url === "/") return answer.writeHead(200, { "Content-Type": "text/html" }), answer.end(PAGE);
  answer.writeHead(200, { "Content-Type": ask.url.endsWith(".js") ? "text/javascript" : "application/octet-stream" });
  return answer.end(fs.readFileSync(ask.url === "/scene.js" ? scene : path.join(shapes, path.basename(ask.url))));
}).listen(0, async () => {
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), page = await browser.newPage({ viewport: { width: +width, height: +height } });
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction("window.ready");
  let time = 0;
  const shot = (part, step = STEP) => page.evaluate(([to, now, step]) => { scene.scroll(to); scene.moment(now - step / 2, step / 2); scene.moment(now, step / 2); return document.querySelector("canvas").toDataURL("image/jpeg", 0.93); }, [part, time += step, step]);
  const put = async (name, i, part, step) => { const data = await shot(part, step); fs.mkdirSync(path.join(out, name), { recursive: true }); fs.writeFileSync(path.join(out, name, `${String(i).padStart(2, "0")}.jpg`), Buffer.from(data.split(",")[1], "base64")); };
  for (let i = 0; i < 24; i++) await shot(0);
  for (let stop = 0; stop < 4; stop++) {
    // The first few come before the stay. The end of it melts into them, so that it can start again.
    for (let i = -6; i < 0 && !stop; i++) await put("0-before", i + 6, 0);
    for (let i = 0; i < STAY; i++) await put(`${stop}-stay`, i, STOPS[stop]);
    for (let i = 0; i < MOVES[stop]; i++) { const t = (i + 1) / MOVES[stop]; await put(`${stop}-move`, i, STOPS[stop] + (STOPS[stop + 1] - STOPS[stop]) * (stop === 3 ? t : t * t * (3 - 2 * t)), STEP / 2); }
  }
  await browser.close(); server.close();
});
