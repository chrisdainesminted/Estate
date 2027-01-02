import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
const require = createRequire(import.meta.url);
const Rules = require("../oath/server/Rules.Oath.js");

const SKILLS = [...new Set(Rules.SKILLING.map(({ skill }) => skill))];
const levels = (level, combat) => ({ combat, ...Object.fromEntries(SKILLS.map((skill) => [skill, level])) });
const seeded = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const NEW = levels(1, 3), BEST = levels(99, 126);
const DAY = Rules.dayOf(new Date(2027, 0, 4, 12));

test("three tasks and a week's one, all of them possible for the levels", () => {
  const seen = new Set(), random = seeded(7);
  for (const who of [NEW, levels(40, 50), BEST]) {
    for (let i = 0; i < 500; i++) {
      const state = Rules.roll(null, () => who, DAY, random);
      assert.deepEqual(state.tasks.map(({ id }) => Rules.ALL.get(id).group), ["skill", "monster", "great"]);
      for (const { id } of [...state.tasks, state.big]) {
        assert.ok(Rules.canDo(Rules.ALL.get(id), who), id);
        seen.add(id);
      }
      // A floor is all that somebody new has for the third.
      assert.ok(state.tasks.every(({ id }) => id !== state.big.id || id === "floor"), state.big.id);
    }
  }
  assert.ok(seen.size > 40, `${seen.size} different tasks`);
});

test("days start at midnight, weeks on Monday, and a clock that goes back changes nothing", () => {
  assert.equal(Rules.dayOf(new Date(2027, 0, 4, 0, 1)), Rules.dayOf(new Date(2027, 0, 4, 23, 59)));
  assert.equal(Rules.weekOf(DAY), Rules.weekOf(DAY + 6));
  assert.equal(Rules.weekOf(DAY - 1), Rules.weekOf(DAY) - 1);
  const levelsOf = () => BEST, state = Rules.roll(null, levelsOf, DAY, seeded(3));
  state.tasks[0].n = 1;
  assert.equal(Rules.roll(state, () => assert.fail("nothing to pick"), DAY), state);
  assert.equal(Rules.roll(state, levelsOf, DAY - 30), state);
  const next = Rules.roll(state, levelsOf, DAY + 1);
  assert.deepEqual(next.tasks.map(({ n }) => n), [0, 0, 0]);
  assert.equal(next.big, state.big);
  assert.notEqual(Rules.roll(state, levelsOf, DAY + 7).big, state.big);
  assert.deepEqual(Rules.left(new Date(2027, 0, 4, 18, 48)), { today: "5 h 12 min", week: "7 days" });
  assert.deepEqual(Rules.left(new Date(2027, 0, 10, 23, 30)), { today: "30 min", week: "30 min" });
});

test("a task pays once when it is done, and tells at each quarter", () => {
  let state = { ...Rules.fresh(), tasks: [{ id: "ore15", need: 50, n: 0 }, { id: "npc:cow", need: 30, n: 0 }, { id: "floor", need: 1, n: 0 }], big: { id: "ore15", need: 300, n: 0 } };
  const iron = { kind: "mine", item: "iron ore" };
  assert.equal(Rules.count(state, { kind: "mine", item: "coal" }), null);
  assert.equal(Rules.count(state, iron, 0), null);
  let result = Rules.count(state, iron, 1);
  assert.deepEqual(result.news, []);
  result = Rules.count(result.state, iron, 12);
  assert.deepEqual(result.news.map(({ task, done }) => [task.n, done]), [[13, false]]);
  result = Rules.count(result.state, iron, 100);
  assert.deepEqual(result.news.map(({ big, done }) => [big, done]), [[false, true], [true, false]]);
  assert.deepEqual([result.state.tasks[0].n, result.state.owed], [50, { tokens: 25, shards: 0 }]);
  result = Rules.count(result.state, iron, 500);
  assert.deepEqual(result.state.owed, { tokens: 225, shards: 5 });
  assert.equal(Rules.count(result.state, iron, 500), null);
});

test("a task that a prestige put out of reach is changed, a done one stays", () => {
  const state = { ...Rules.fresh(), tasks: [{ id: "ore85", need: 8, n: 3 }, { id: "npc:black demon", need: 40, n: 40 }, { id: "floor", need: 1, n: 0 }], big: { id: "fish76", need: 180, n: 0 } };
  assert.equal(Rules.fit(state, BEST), state);
  const after = Rules.fit(state, NEW, seeded(5));
  assert.ok([after.tasks[0], after.big].every(({ id }) => Rules.canDo(Rules.ALL.get(id), NEW)));
  assert.deepEqual(after.tasks.slice(1), state.tasks.slice(1));
});

test("words", () => {
  assert.equal(Rules.words({ id: "floor", need: 1 }), "Finish 1 floor of Daemonheim");
  assert.equal(Rules.words({ id: "floor", need: 6 }), "Finish 6 floors of Daemonheim");
  assert.equal(Rules.words({ id: "ore15", need: 300 }), "Mine 300 iron ore");
});
