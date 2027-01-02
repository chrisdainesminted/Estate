import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { CALM, FIGURES, paint } from "../modes/figures.mjs";

const { MODES, RATES, RULES, USUAL, refusal, modeOf, rateOf, timesOf } = createRequire(import.meta.url)("../modes/server/Choices.Modes.js");

test("there is a normal way to play, every kind of Ironman, and three XP rates", () => {
  assert.deepEqual(MODES.map(({ id }) => id), ["none", "ironman", "hardcore", "ultimate", "group", "group-hardcore"]);
  assert.deepEqual(RATES.map(({ id }) => id), ["easy", "normal", "hard"]);
  assert.ok(RATES.every(({ times }, i) => i === 0 || times[0] < RATES[i - 1].times[0]));
  assert.ok(modeOf(USUAL.mode) && rateOf(USUAL.rate));
});

test("a new player may pick anything", () => {
  for (const { id: mode } of MODES) for (const { id: rate } of RATES) assert.equal(refusal(null, { mode, rate }), null);
});

test("later, a player may only change to something easier", () => {
  const may = (from, to) => refusal({ mode: from[0], rate: from[1] }, { mode: to[0], rate: to[1] }) === null;
  assert.ok(may(["hardcore", "hard"], ["ironman", "hard"]));
  assert.ok(may(["ultimate", "hard"], ["none", "easy"]));
  assert.ok(may(["group", "hard"], ["group", "normal"]));
  assert.ok(!may(["none", "hard"], ["ironman", "hard"]));
  assert.ok(!may(["ironman", "hard"], ["hardcore", "hard"]));
  assert.ok(!may(["ironman", "easy"], ["none", "normal"]));
  assert.ok(!may(["group", "hard"], ["none", "hard"]));
});

test("only the listed choices are taken", () => {
  assert.ok(refusal(null, { mode: "admin", rate: "easy" }));
  assert.ok(refusal(null, { mode: "none", rate: "x1000" }));
});

test("each prestige slows the XP a little", () => {
  assert.deepEqual(RATES.map(({ id }) => [0, 1, 2, 3].map((prestige) => timesOf(id, prestige))), [[100, 83, 67, 50], [50, 42, 34, 25], [10, 7, 4, 2]]);
  assert.equal(timesOf(null, 2), 1);
});

test("each mode has its figure, its stage and a rule for everything that is listed", () => {
  assert.deepEqual(MODES.map(({ id, figure }) => [id, figure]), Object.entries(FIGURES).map(([id, { npc }], i) => [id, [npc, CALM.first + i]]));
  MODES.forEach(({ id, rules }, i) => {
    assert.equal(rules.length, RULES.length, id);
    assert.ok(existsSync(new URL(`../windows/sprites/${31258 + i}-stage-${id === "none" ? "normal" : id}.png`, import.meta.url)), id);
  });
});

test("a figure's colours change all at once", () => {
  const model = { points: [], faces: [24, 61, 41, 7].map((colour) => ({ colour })) };
  assert.deepEqual(paint(model, [[24, 61], [61, 33], [41, 24]]).faces.map(({ colour }) => colour), [61, 33, 24, 7]);
  assert.deepEqual(model.faces.map(({ colour }) => colour), [24, 61, 41, 7]);
});
