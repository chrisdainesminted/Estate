import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import Module, { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { WORLD_ITEMS } from "../worldboss/items.mjs";
import { flight, posesOf } from "../worldboss/solgrim.mjs";

// Once installed, the folders stand beside each other and are called something else.
const resolve = Module._resolveFilename;
Module._resolveFilename = function (name, ...rest) { return resolve.call(this, name.replace(/^\.\.\/(dungeoneering|prestige)\//, "../../$1/server/"), ...rest); };
const require = createRequire(import.meta.url), of = (name) => require(`../worldboss/server/${name}.WorldBoss.js`);
const { Sleep, needed, load, save } = of("Wake"), Rules = of("Rules"), Place = of("Place"), Solgrim = of("Solgrim");

test("a world boss takes 100 kills, more when it is busy, and never more than 500", () => {
  assert.deepEqual([0, 1, 10, 11, 25, 50, 1000].map(needed), [100, 100, 100, 110, 250, 500, 500]);
});

test("the kills are everybody's, are kept, and wake it once", () => {
  const said = [], kept = [];
  let woken = 0;
  const sleep = new Sleep("solgrim", { online: () => 1, wake: () => woken++, tell: (left) => said.push(left), all: {}, keep: (all) => kept.push(JSON.stringify(all)) });
  for (let i = 0; i < 99; i++) sleep.kill();
  assert.deepEqual([sleep.kills, sleep.awake, woken, said], [99, false, 0, [50, 10]]);
  assert.equal(JSON.parse(kept.at(-1)).solgrim.kills, 99);
  sleep.kill();
  assert.deepEqual([sleep.kills, sleep.awake, woken], [0, true, 1]);
  // While it is awake, nothing counts.
  sleep.kill();
  assert.deepEqual([sleep.kills, woken], [0, 1]);
  sleep.rest();
  sleep.kill();
  assert.deepEqual([sleep.kills, sleep.awake], [1, false]);
});

test("the count outlives the server", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "worldboss-")), file = join(dir, "saves/bosses.json");
  t.after(() => rmSync(dir, { recursive: true }));
  assert.deepEqual(load(file), {});
  const start = () => new Sleep("solgrim", { online: () => 1, wake() {}, tell() {}, all: load(file), keep: (all) => save(all, file) });
  const first = start();
  for (let i = 0; i < 7; i++) first.kill();
  assert.equal(start().kills, 7);
  first.rouse();
  assert.equal(start().awake, true);
  assert.equal(JSON.parse(readFileSync(file, "utf8")).solgrim.awake, true);
});

test("everybody who helped gets their own loot, and the best three have more luck", () => {
  const all = Rules.helpers(new Map([["a", 4000], ["b", 3000], ["c", 2000], ["d", 1900], ["e", 60], ["looker", 5]]));
  assert.deepEqual(all.map(({ name, top }) => [name, top]), [["a", true], ["b", true], ["c", true], ["d", false]]);
  const [a, , , d] = all;
  assert.equal(a.share, 1);
  assert.equal(a.luck, 1.5);
  assert.equal(d.share, 1);
  assert.equal(d.luck, 1);
  assert.deepEqual(Rules.helpers(new Map()), []);
  assert.deepEqual(Rules.helpers(new Map([["alone", 5000]])).map(({ share }) => share), [1]);
});

test("the loot: coins and two supplies by how much somebody did, and rarely something special", () => {
  const { COMMON, GEAR, ODDS, lootFor } = Rules, always = (n) => () => n, full = { share: 1, luck: 1 };
  const least = lootFor(full, always(0)), most = lootFor(full, always(0.999999));
  assert.deepEqual([least.coins, most.coins], COMMON.coins);
  assert.equal(least.things.length, 2);
  assert.equal(least.gear, GEAR[0]);
  assert.equal(least.pet, true);
  assert.deepEqual([most.gear, most.pet], [null, false]);
  assert.equal(lootFor({ share: 0.5, luck: 0.5 }, always(0)).coins, COMMON.coins[0] / 2);
  let found = 0, seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647, times = 40_000;
  for (let i = 0; i < times; i++) if (lootFor(full, random).gear) found++;
  assert.ok(Math.abs(found / times - 1 / ODDS.gear) < 0.004, `one in ${times / found}`);
  assert.equal(new Set(COMMON.things.map(([name]) => name)).size, COMMON.things.length);
});

test("the list on the screen shows the best five, and everybody's part of all the damage", () => {
  const list = Rules.top(new Map([["f", 1], ["a", 500], ["b", 250], ["c", 150], ["d", 60], ["e", 39]]));
  assert.deepEqual(list.map(({ name }) => name), ["a", "b", "c", "d", "e"]);
  assert.deepEqual([list[0].part, list[0].beside, list[1].part, list[1].beside], [0.5, 1, 0.25, 0.5]);
  assert.deepEqual(Rules.top(new Map()), []);
  assert.equal(Rules.top(new Map([["a", 0]]))[0].part, 0);
});

test("the gold rings are safe, can be reached, and are never far from anywhere", () => {
  const all = [], rings = [];
  for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) if (Place.walkable(x, y)) { all.push([x, y]); if (Place.onRing(x, y)) rings.push([x, y]); }
  assert.ok(rings.length > 60 && rings.length < all.length / 2);
  for (const [x, y] of all) assert.ok(Math.min(...rings.map(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)))) <= 6, `${x},${y} is too far from a ring`);
  assert.ok(Place.walkable(...Place.ARRIVAL));
  // He is nine tiles wide, and at least one ring is around him.
  assert.ok(Place.RINGS[0] > Place.SOLGRIM_SIZE / 2 + 1);
});

test("the breath leaves most of the island alone, whoever it is aimed at", () => {
  for (const at of [[32, 19], [44, 32], [20, 32], [32, 45], [41, 41], [32, 32]]) {
    const tiles = Solgrim.strip(at);
    assert.ok(tiles.length > 5, `${at}`);
    assert.ok(tiles.length < 260, `${at}: ${tiles.length}`);
  }
});

test("his gear has numbers of its own, needs level 80, and can be traded, but the pet can't", () => {
  assert.deepEqual(WORLD_ITEMS.map(({ id }) => id), [...Rules.GEAR.map(({ item }) => item), Rules.PET.item]);
  assert.deepEqual(WORLD_ITEMS.map(({ id }) => id), [51040, 51041, 51042, 51043, 51044, 51045, 51046]);
  for (const one of WORLD_ITEMS) assert.equal(one.objType.isTradable, one.id !== Rules.PET.item, one.objType.name);
  const rows = readFileSync(new URL("../teleports/server/Beasts.Teleports.js", import.meta.url), "utf8");
  assert.match(rows, new RegExp(`Solgrim: ${Place.SOLGRIM}\\b`));
});

test("a movement's poses are read, also when it first says how it gives way, and the Eclipse waits in between", () => {
  const two = [1, 0, 2, 0, 3, 0, 4, 0, 10, 0, 11, 0, 1, 0, 1], poses = [{ pose: [1, 10], length: 3 }, { pose: [1, 11], length: 4 }];
  assert.deepEqual(posesOf(Buffer.from(two)), poses);
  assert.deepEqual(posesOf(Buffer.from([5, 9, ...two])), poses);
  assert.throws(() => posesOf(Buffer.from([7, 1])));
  const all = flight(poses, poses, 44);
  assert.deepEqual(all.lengths, [3, 44, 3, 4]);
  assert.equal(all.frames.length, 4);
});
