// node --test rsps/test/frame.test.mjs
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { gzipSync, inflateSync } from "node:zlib";
import { decodeSprite, draw, image, ingredients, makeArt, PANEL, png, recipe, RINGS, SUMMONING_DISC, unpack, VERSION, WOLF } from "../frame/art.mjs";
import { installArt } from "../install.mjs";

const RED = [200, 10, 20];
const BLUE = [5, 6, 250];
const pixel = (p, x, y) => [...p.data.subarray((y * p.width + x) * 4, (y * p.width + x) * 4 + 4)];

/** A sprite file: a `width` by `height` picture at `left`, `top` of a 4 by 3 canvas. */
function spriteFile({ flags = 0, pixels, alpha = [], left = 1, top = 1, width = 2, height = 2, canvas = [4, 3] }) {
  const short = (n) => [n >> 8, n & 255];
  return Buffer.from([
    flags, ...pixels, ...alpha, ...RED, ...BLUE,
    ...short(canvas[0]), ...short(canvas[1]), 2,
    ...short(left), ...short(top), ...short(width), ...short(height), ...short(1),
  ]);
}
const group = (type, body, size) => {
  const head = Buffer.alloc(type ? 9 : 5);
  head[0] = type;
  head.writeUInt32BE(body.length, 1);
  if (type) head.writeUInt32BE(size, 5);
  return Buffer.concat([head, body]);
};

test("reads a picture stored by row, by column, and with its own transparency", () => {
  const rows = decodeSprite(spriteFile({ pixels: [1, 2, 0, 1] }));
  assert.deepEqual([rows.width, rows.height], [4, 3]);
  assert.deepEqual(pixel(rows, 0, 0), [0, 0, 0, 0]);
  assert.deepEqual(pixel(rows, 1, 1), [...RED, 255]);
  assert.deepEqual(pixel(rows, 2, 1), [...BLUE, 255]);
  assert.deepEqual(pixel(rows, 1, 2), [0, 0, 0, 0]);

  const columns = decodeSprite(spriteFile({ flags: 1, pixels: [1, 2, 0, 1] }));
  assert.deepEqual(pixel(columns, 1, 2), [...BLUE, 255]);
  assert.deepEqual(pixel(columns, 2, 1), [0, 0, 0, 0]);

  const faded = decodeSprite(spriteFile({ flags: 2, pixels: [1, 2, 0, 1], alpha: [128, 255, 0, 9] }));
  assert.deepEqual(pixel(faded, 1, 1), [...RED, 128]);
  assert.deepEqual(pixel(faded, 2, 2), [...RED, 9]);
});

test("unpacks each kind of download", () => {
  const body = Buffer.from("a picture");
  const bzip2 = (bytes) => Buffer.from(`unpacked ${bytes.subarray(0, 4)}`);
  assert.deepEqual(unpack(group(0, body)), body);
  assert.deepEqual(unpack(group(2, gzipSync(body), body.length)), body);
  assert.equal(String(unpack(group(1, body, 13), bzip2)), "unpacked BZh1");
});

test("draws see-through pictures over solid ones and leaves out what falls outside", () => {
  const base = image(2, 1);
  base.data.set([100, 100, 100, 255, 0, 0, 0, 0]);
  const top = image(3, 1);
  top.data.set([1, 1, 1, 255, 200, 200, 200, 128, 9, 9, 9, 255]);
  draw(base, top, -1, 0);
  assert.deepEqual(pixel(base, 0, 0), [150, 150, 150, 255]);
  assert.deepEqual(pixel(base, 1, 0), [9, 9, 9, 255]);
});

test("writes real PNG files", () => {
  const picture = image(2, 1);
  picture.data.set([1, 2, 3, 255, 4, 5, 6, 7]);
  const file = png(picture);
  assert.equal(file.subarray(1, 4).toString(), "PNG");
  const start = file.indexOf("IDAT") + 4;
  assert.deepEqual([...inflateSync(file.subarray(start, start + file.readUInt32BE(start - 8)))], [0, 1, 2, 3, 255, 4, 5, 6, 7]);
});

test("the pieces have the sizes the client frame gives them", () => {
  const pieces = recipe(() => image(20, 20));
  const size = (id) => [pieces[id].width, pieces[id].height];
  assert.deepEqual(size(PANEL), [200, 271]);
  assert.deepEqual(size(RINGS), [172, 164]);
  assert.deepEqual(size(900), [30, 37]); // inventory tab
  assert.deepEqual(size(1060), [27, 27]); // hitpoints
});

test("the client frame uses the same numbers for its own pictures", () => {
  const code = readFileSync(new URL("../frame/Frame2010Plugin.ts", import.meta.url), "utf8");
  assert.match(code, new RegExp(`const PANEL = ${PANEL};`));
  assert.match(code, new RegExp(`const RINGS = ${RINGS};`));
  assert.match(code, new RegExp(`const SUMMONING_DISC = ${SUMMONING_DISC};`));
  assert.match(code, new RegExp(`const WOLF = ${WOLF};`));
});

test("fetches each picture once, and not at all when they are already there", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "tsps-"));
  t.after(() => rmSync(dir, { recursive: true }));
  mkdirSync(join(dir, "client/public"), { recursive: true });
  const asked = [];
  const options = { bzip2: null, get: async (id) => (asked.push(id), group(0, spriteFile({ pixels: [1, 2, 0, 1] }))) };
  assert.equal(await installArt(dir, options), true);
  assert.deepEqual(asked.toSorted((a, b) => a - b), ingredients().toSorted((a, b) => a - b));
  const made = JSON.parse(readFileSync(join(dir, "client/public/frame2010.json"), "utf8"));
  assert.equal(made.version, VERSION);
  assert.match(made.images[PANEL], /^data:image\/png;base64,/);
  asked.length = 0;
  assert.equal(await installArt(dir, options), false);
  assert.deepEqual(asked, []);
});

test("a failed download leaves nothing half made", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "tsps-"));
  t.after(() => rmSync(dir, { recursive: true }));
  mkdirSync(join(dir, "client/public"), { recursive: true });
  await assert.rejects(installArt(dir, { bzip2: null, get: async () => { throw new Error("offline"); } }), /offline/);
  assert.throws(() => readFileSync(join(dir, "client/public/frame2010.json")), /ENOENT/);
});

test("a player gets the 2010 frame once, and the inventory open every time", () => {
  const plugin = createRequire(import.meta.url)("../frame/Frame2010.plugin.js");
  const on = {};
  plugin.register({
    registerCommand() {},
    persistAttribute() {},
    onPlayerLogin: (run) => (on.login = run),
    onCustomEvent: (name, run) => (on[name] = run),
    core: { PlayerRights: { NONE: 0 }, resolveGameframeRoot: (player) => player.saved["client-layout-root"] },
  });
  const tabs = [];
  const sender = { sendTab: (tab) => (tabs.push(tab), sender) };
  const player = {
    saved: { "client-layout-root": 161, "client-layout317": true },
    getAttribute(key) { return this.saved[key]; },
    setAttribute(key, value) { this.saved[key] = value; },
    getPacketSender: () => sender,
  };
  on.login({ player });
  assert.equal(player.saved["client-layout-root"], 164);
  assert.equal(player.saved["client-layout317"], false);
  on["gameframe:ready"]({ player });
  assert.deepEqual(tabs, [0, 3]);

  player.saved["client-layout-root"] = 548; // chose the fixed layout
  on.login({ player });
  on["gameframe:ready"]({ player });
  assert.equal(player.saved["client-layout-root"], 548);
  assert.deepEqual(tabs, [0, 3]);
});
