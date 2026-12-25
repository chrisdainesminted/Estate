// Two real browsers in one town. Needs `npm run dev` running and Playwright.
// Usage: node test/live.mjs [url] [folder for screenshots]
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const [url = 'http://localhost:8787', shots] = process.argv.slice(2);
const browser = await chromium.launch();
const problems = [];
async function enter(name, look, opts) {
  const page = await (await browser.newContext(opts)).newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', (e) => problems.push(`${name}: ${e}`));
  await page.goto(url);
  await page.locator('#looks button').nth(look).click();
  await page.fill('#name', name);
  await page.click('.go');
  return page;
}
const has = (page, text) => page.locator('#log', { hasText: text }).waitFor({ timeout: 5000 });
const raw = (page, script) => page.evaluate(script);

const pc = await enter('Ada', 1, { viewport: { width: 1280, height: 720 } });
await pc.locator('.place').waitFor();
const phone = await enter('Bo', 2, devices['iPhone 13']);
await phone.locator('.place').waitFor();
await has(pc, 'Bo arrived.');
assert.equal(await pc.textContent('#count'), '2');

// Watch positions as a third player, straight from the server.
const third = await (await browser.newContext()).newPage();
await third.goto(url);
await raw(third, () => new Promise((ok) => {
  window.pos = {}; window.names = {};
  const ws = new WebSocket(`ws://${location.host}/ws`);
  ws.onopen = () => ws.send(JSON.stringify({ t: 'join', name: 'Watcher', look: 4 }));
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.t === 'welcome') { for (const p of m.players) { names[p.name] = p.id; pos[p.id] = [p.x, p.y]; } ok(); }
    if (m.t === 'pos') for (const [id, x, y] of m.p) pos[id] = [x, y];
  };
}));
const at = (name) => third.evaluate((n) => pos[names[n]], name);

const a0 = await at('Ada');
await pc.keyboard.down('KeyD'); await pc.waitForTimeout(1000); await pc.keyboard.up('KeyD');
await pc.waitForTimeout(400);
const a1 = await at('Ada');
assert.ok(a1[0] - a0[0] > 50 && a1[0] - a0[0] < 115, `Ada moved ${a1[0] - a0[0]}px`);
assert.deepEqual(await at('Ada'), a1, 'stops when the key is released');

const b0 = await at('Bo');
const cdp = await phone.context().newCDPSession(phone);
const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
await touch('touchStart', 200, 300); await touch('touchMove', 140, 300);
await phone.waitForTimeout(700);
if (shots) await phone.screenshot({ path: `${shots}/phone.png` });
await touch('touchEnd');
await phone.waitForTimeout(300);
assert.ok(b0[0] - (await at('Bo'))[0] > 25, 'dragging moves Bo left');

await pc.keyboard.press('Enter');
await pc.keyboard.type('hello <b>Bo</b>, want to explore?');
await pc.keyboard.press('Enter');
await has(phone, 'Ada: hello <b>Bo</b>, want to explore?');
await phone.fill('#text', 'yes! to the bridge'); await phone.click('#say button');
await has(pc, 'Bo: yes! to the bridge');
if (shots) await pc.screenshot({ path: `${shots}/pc.png` });

const copy = await enter('ada', 0, {});
await copy.locator('#problem', { hasText: 'already has that name' }).waitFor();

// Same key on a new connection: the old one is replaced, in the same spot.
const back = await raw(third, () => new Promise((ok) => {
  const key = 'k'.repeat(32), seen = {};
  const open = (cb) => { const ws = new WebSocket(`ws://${location.host}/ws`); ws.onopen = () => ws.send(JSON.stringify({ t: 'join', name: 'Cy', key })); ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'welcome' || m.t === 'error') cb(m, ws); }; return ws; };
  const first = open(() => { const two = open((m) => { seen.second = m.t; setTimeout(() => { two.close(); ok(seen); }, 300); }); });
  first.onclose = (e) => { seen.code = e.code; };
}));
assert.deepEqual(back, { second: 'welcome', code: 4001 });

await phone.close();
await has(pc, 'Bo left.');
assert.deepEqual(problems, []);
await browser.close();
console.log('live test passed');
