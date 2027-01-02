// node --test rsps/test/vein.test.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { VEIN_ITEMS } from "../vein/items.mjs";

const Rules = createRequire(import.meta.url)("../vein/server/Rules.Vein.js");
const HOUR = 3_600_000, always = () => 0, never = () => 0.999;
const open = () => { const state = { owed: {} }; Rules.start(state, 0, always); return state; };

test("it breaks out every 2 hours, waits while nobody is online, and there are never two", () => {
  const state = {};
  assert.equal(Rules.look(state, 0, 1), null);
  assert.equal(Rules.look(state, 2 * HOUR - 1, 1), null);
  assert.equal(Rules.look(state, 2 * HOUR, 0), null);
  assert.equal(Rules.look(state, 5 * HOUR, 1), "start");
  Rules.start(state, 5 * HOUR, always);
  assert.equal(Rules.look(state, 5 * HOUR + 1, 1), null);
  assert.equal(Rules.look(state, 5 * HOUR + Rules.LASTS, 0), "end");
  state.vein = null;
  assert.deepEqual([Rules.look(state, 6 * HOUR, 1), Rules.look(state, 7 * HOUR, 1)], [null, "start"]);
});

test("it is never in the same place twice in a row, and all eight places have room for the three things", () => {
  assert.equal(Rules.SITES.length, 8);
  const state = {};
  for (let i = 0, last; i < 40; i++, last = state.vein.site) {
    Rules.start(state, 0);
    assert.notEqual(state.vein.site, last);
  }
  for (const site of Rules.SITES) {
    const tiles = Rules.things(site).flatMap(({ x, y, size }) => [...Array(size * size)].map((_, i) => `${x + (i % size)},${y + Math.floor(i / size)}`));
    assert.equal(new Set(tiles).size, tiles.length, site.hint);
    assert.ok(!tiles.includes(site.step.join(",")), site.hint);
  }
});

test("the gold is mined, then smelted, then carved, and each new helper brings more of it", () => {
  const { vein } = open();
  assert.equal(Rules.work(vein, "a", "smelt"), 0);
  assert.deepEqual([vein.total, Object.keys(vein.work)], [500, []]);
  assert.equal(Rules.work(vein, "a", "mine"), 10);
  assert.deepEqual([vein.total, vein.left, vein.ore], [750, 740, 10]);
  assert.equal(Rules.work(vein, "b", "smelt"), 10);
  assert.equal(Rules.work(vein, "a", "carve"), 10);
  assert.deepEqual([vein.total, vein.left, vein.bars, vein.done, vein.work], [1000, 990, 0, 10, { a: 2, b: 1 }]);
});

test("it is empty once all of it has been carved", () => {
  const { vein } = open();
  let pieces = 0;
  while (Rules.work(vein, "a", "mine")) pieces++;
  assert.ok(!Rules.empty(vein));
  while (Rules.work(vein, "a", "smelt")) pieces++;
  while (Rules.work(vein, "a", "carve")) pieces++;
  assert.deepEqual([pieces, vein.done, Rules.empty(vein)], [225, 750, true]);
});

test("each is paid for their own work, and a piece of the outfit takes luck and enough of it", () => {
  assert.deepEqual(Rules.reward(0, always), []);
  const few = new Map(Rules.reward(5, never)), many = new Map(Rules.reward(100, never));
  assert.deepEqual([few.get(Rules.COINS), few.get(Rules.GOLD_ORE), few.get(Rules.COAL)], [1500, 2, 2]);
  assert.deepEqual([many.get(Rules.COINS), many.get(Rules.GOLD_ORE), many.get(Rules.GEMS[3][0])], [30_000, 25, 5]);
  const outfit = (pieces, random) => Rules.reward(pieces, random).filter(([id]) => Rules.OUTFIT.includes(id)).length;
  assert.deepEqual([outfit(Rules.LEAST - 1, always), outfit(Rules.LEAST, always), outfit(200, never)], [0, 1, 0]);
  assert.deepEqual(Rules.workers({ work: { a: 1, b: 3 } }).map(({ name, part }) => [name, part]), [["b", 0.75], ["a", 0.25]]);
});

test("the outfit looks like the golden prospector set and does nothing else", () => {
  assert.deepEqual(VEIN_ITEMS.map(({ id }) => id), Rules.OUTFIT);
  for (const { objType, itemDef } of VEIN_ITEMS) {
    assert.ok(!/prospector/i.test(objType.name));
    assert.ok(itemDef.bonuses.every((bonus) => bonus === 0) && !itemDef.value);
  }
});
