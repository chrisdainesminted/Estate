import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const Rules = createRequire(import.meta.url)("../contracts/server/Rules.Contracts.js");
const task = { taskId: 1, name: "Abyssal Demons", boss: false, count: 100, hitpoints: 150 };
const dice = (...rolls) => () => rolls.shift();

test("one task in three gets a contract", () => {
  assert.equal(Rules.roll(task, dice(0.34)), null);
  assert.deepEqual(Rules.roll(task, dice(0.1, 0)), { kind: "time", minutes: 95 });
  assert.deepEqual(Rules.roll(task, dice(0.1, 0.5, 0.9)), { kind: "style", style: "magic" });
  assert.deepEqual(Rules.roll(task, dice(0.1, 0.9)), { kind: "prayer" });
});

test("nothing impossible is asked", () => {
  assert.deepEqual(Rules.stylesFor("Aviansies"), ["ranged", "magic"]);
  assert.deepEqual(Rules.stylesFor("Cave Kraken"), ["magic"]);
  assert.deepEqual(Rules.kindsFor({ taskId: 98, name: "Zulrah", boss: true }), ["time"]);
  assert.deepEqual(Rules.kindsFor({ taskId: 97, name: "TzTok-Jad" }), []);
  assert.ok(!Rules.kindsFor({ taskId: 96, name: "TzHaar" }).includes("prayer"));
});

test("time is never under ten minutes", () => {
  assert.equal(Rules.minutesFor(15, 8), 10);
  assert.equal(Rules.minutesFor(20, 255, true), 63);
});

test("the bonus is added beside Slayer Lord, not multiplied with it", () => {
  assert.equal(Rules.bonusPoints(15, 1), 7);
  assert.equal(22 + Rules.bonusPoints(22, 1.5), 30);
});

test("checking says how it stands", () => {
  assert.equal(Rules.statusLine({ kind: "time", minutes: 30, left: 61000 }), "Contract: done in 30 minutes. 2 minutes left.");
  assert.equal(Rules.statusLine({ kind: "style", style: "melee", broken: true }), "Contract: melee only. Broken, so no bonus.");
});
