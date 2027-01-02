// node --test rsps/test/events.test.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { skyOf } from "../events/sky.mjs";
import { writeModel } from "../cache/model.mjs";

const Rules = createRequire(import.meta.url)("../events/server/Rules.Events.js");
const at = (hour, minute = 0, second = 0) => new Date(2027, 0, 2, hour, minute, second).getTime();

test("one starts every 3 hours, taking turns, and ends after 30 minutes", () => {
  const state = {};
  assert.equal(Rules.look(state, at(11, 59), 1), null);
  assert.deepEqual([Rules.look(state, at(12), 1), state.on, Rules.left(state, at(12, 0, 1))], ["start", "rush", "29:59"]);
  assert.equal(Rules.look(state, at(12, 0, 30), 1), null);
  assert.deepEqual([Rules.look(state, at(12, 30), 1), state.ended, Rules.running(state, at(12, 30))], ["end", "rush", null]);
  assert.deepEqual([Rules.look(state, at(15), 1), state.on], ["start", "moon"]);
});

test("with nobody online it waits for the next time, and a late server skips it", () => {
  const state = {};
  assert.equal(Rules.look(state, at(12), 0), null);
  // Somebody who comes a moment later doesn't start it.
  assert.equal(Rules.look(state, at(12, 0, 20), 1), null);
  assert.equal(Rules.look(state, at(15, 5), 1), null);
  assert.deepEqual([Rules.look(state, at(18), 1), state.on], ["start", "rush"]);
});

test("one started by hand leaves the turns as they are", () => {
  const state = { next: "rush" };
  Rules.start(state, at(13), "moon");
  assert.deepEqual([Rules.running(state, at(13, 29)), state.next], ["moon", "rush"]);
});

test("the gold and red skies are models of their own", () => {
  for (const key of Object.keys(Rules.EVENTS)) assert.ok(writeModel(skyOf(key)).length > 1000);
});
