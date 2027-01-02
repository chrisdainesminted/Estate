import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { GUIDE, renamed } from "../guide/store.mjs";

const require = createRequire(import.meta.url);
const { STEPS, LAST, WITHOUT_BANK, read, allDone, finish, claim, givesOf, wordsFor, listed, placesFor } = require("../guide/server/Steps.Guide.js");
const { arrows, PLACES } = require("../guide/server/Talk.Guide.js");
const Islands = require("../home/server/Islands.Home.js");

const ids = STEPS.map(({ id }) => id);
const after = (done) => done.reduce(finish, read(null));

test("a step is finished once, and only a step that there is", () => {
  const steps = finish(read(null), "monster");
  assert.deepEqual([steps.done, steps.owed], [["monster"], ["monster"]]);
  assert.equal(finish(steps, "monster"), null);
  assert.equal(finish(steps, "fishing"), null);
});

test("steps done in any order are kept in the list's order", () => {
  const steps = after([...ids].reverse());
  assert.deepEqual(steps.done, ids);
  assert.deepEqual(steps.owed, [...ids].reverse());
});

test("the last reward takes all six, and is claimed once", () => {
  assert.equal(claim(after(ids.slice(1))), null);
  const steps = after(ids), claimed = claim(steps);
  assert.ok(allDone(steps));
  assert.deepEqual([claimed.claimed, claimed.owed.at(-1), steps.claimed], [true, "all", false]);
  assert.equal(claim(claimed), null);
});

test("whatever was saved can be read, and no two players share a list", () => {
  const fresh = { greeted: false, done: [], owed: [], claimed: false };
  for (const saved of [null, undefined, {}]) assert.deepEqual(read(saved), fresh);
  for (const saved of ["rubbish", 7]) {
    const { done, owed, claimed } = read(saved);
    assert.deepEqual([done, owed, claimed], [[], [], false]);
  }
  assert.deepEqual(read({ done: ["log", "nonsense", "bank"] }), { ...fresh, done: ["bank", "log"] });
  const saved = { greeted: true, owed: ["bank"] }, one = read(saved), other = read(saved);
  one.done.push("bank");
  one.owed.push("log");
  assert.deepEqual([saved.owed, other.done, other.owed, read(null).done], [["bank"], [], ["bank"], []]);
  assert.notEqual(read(null).owed, read(null).owed);
});

test("things need the places that they would take", () => {
  const none = () => 0, yes = () => true;
  assert.equal(placesFor([[1, 5], [2, 3]], none, () => false), 8);
  assert.equal(placesFor([[1, 500], [2, 3]], none, yes), 2);
  assert.equal(placesFor([[1, 500], [2, 3]], (id) => (id === 1 ? 10 : 0), yes), 1);
  assert.equal(placesFor([[1, 2]], () => 2147483646, yes), Infinity);
  assert.equal(placesFor([[1, 1]], () => 2147483646, yes), 0);
});

test("every reward is some of a real item with a name", () => {
  assert.equal(ids.length, 6);
  assert.equal(new Set(ids).size, 6);
  for (const id of [...ids, "all"]) {
    assert.ok(givesOf(id).length);
    for (const [item, count, name] of givesOf(id)) {
      assert.ok(Number.isInteger(item) && item > 0);
      assert.ok(Number.isInteger(count) && count > 0);
      assert.ok(name);
    }
  }
  assert.equal(givesOf("all"), LAST.gives);
  assert.deepEqual(givesOf("nonsense"), []);
});

test("rewards are listed as somebody would say them", () => {
  assert.equal(listed(["a"]), "a");
  assert.equal(listed(["a", "b"]), "a and b");
  assert.equal(listed(["a", "b", "c"]), "a, b and c");
});

test("a player without a bank drinks from the pool instead", () => {
  const [bank, level] = STEPS;
  assert.deepEqual(wordsFor(bank, true), { ...bank, ...WITHOUT_BANK });
  assert.equal(wordsFor(bank, false), bank);
  assert.equal(wordsFor(level, true), level);
});

test("the arrow goes away on arrival, and when it is stopped", (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const player = () => {
    const seen = { shown: 0, cleared: 0, near: false };
    const sender = { sendPositionalHint: () => seen.shown++, clearHintArrow: () => seen.cleared++ };
    return Object.assign(seen, { isRegistered: () => true, getPacketSender: () => sender });
  };
  class Location { constructor(x, y) { Object.assign(this, { x, y }); } }
  const arrow = arrows((one) => one.near), walker = player(), quitter = player();
  arrow.point(walker, [1, 2], Location);
  arrow.point(quitter, [1, 2], Location);
  t.mock.timers.tick(1000);
  assert.deepEqual([walker.shown, walker.cleared], [1, 0]);
  walker.near = true;
  t.mock.timers.tick(1000);
  assert.deepEqual([walker.cleared, quitter.cleared], [1, 0]);
  arrow.stop(quitter);
  arrow.stop(quitter);
  assert.equal(quitter.cleared, 1);
});

test("every place that the Guide shows is on the land at home", () => {
  const { minX, maxX, minY, maxY } = Islands.ZONE;
  for (const [name, words, where] of PLACES) {
    const tiles = where(Islands);
    assert.ok(name && words && tiles.length, name);
    for (const [x, y] of tiles.map(Islands.world)) assert.ok(x >= minX && x <= maxX && y >= minY && y <= maxY, name);
  }
});

test("the Guide is the old one under a new name", () => {
  const person = (name) => Buffer.from(`\x01ab\x02${name}\0\x03cd`, "latin1");
  assert.deepEqual(renamed(person(GUIDE.was), GUIDE.was, GUIDE.name), person(GUIDE.name));
  assert.throws(() => renamed(person("Hans"), GUIDE.was, GUIDE.name), /Nobody here/);
});
