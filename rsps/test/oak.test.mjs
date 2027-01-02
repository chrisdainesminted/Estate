// node --test rsps/test/oak.test.mjs
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { random } from "../home/shape.mjs";
import { cracked, cut, dark, OAK_ITEMS, paint } from "../oak/tree.mjs";
import { addItems } from "../prestige/items.mjs";

const require = createRequire(import.meta.url), Rules = require("../oak/server/Rules.Oak.js"), Place = require("../oak/server/Place.Oak.js"), { Owed } = require("../oak/server/Owed.Oak.js");
const always = () => 0, never = () => 0.999;

/** One player's fight in ticks: every try, a walk to each root, and a step away and back for each fall of branches. */
function fight(level, tier, next) {
  let ticks = 5;
  Rules.PARTS.forEach(({ job }, part) => {
    const falls = Rules.FALLS[part], chance = job === "chop" ? Rules.chopChance(level, tier) : Rules.burnChance(level);
    for (let left = Rules.amount(part, 1); left > 0; left--) {
      if (job === "burn") ticks += 4;
      do ticks += Rules.TRY[job] * (1 + 2 / falls); while (next() >= chance);
    }
  });
  return ticks;
}
const average = (level, tier) => { const next = random(5); return Array.from({ length: 400 }, () => fight(level, tier, next)).reduce((a, b) => a + b) / 400; };

test("a fight takes about five minutes, and is a little shorter for the best", () => {
  const minutes = [[60, 6], [75, 7], [90, 7]].map(([level, tier]) => average(level, tier) / 100);
  assert.ok(minutes[0] < 6.5 && minutes[2] > 3.8 && minutes[0] > minutes[1] && minutes[1] > minutes[2], String(minutes));
});

test("an hour of it is good woodcutting, but not clearly better than the best of the normal way", () => {
  // The rates an hour of the normal way that home's Eternal tree goes by, and 40 ticks from one fight to the next.
  for (const [level, tier, normal] of [[60, 6, 60_000], [90, 7, 80_000]]) {
    const fights = 6000 / (average(level, tier) + 40), chop = fights * Rules.BARK * 3 * Rules.XP.chop, burn = fights * Rules.ROOTS * 2 * Rules.XP.burn;
    assert.ok(chop > normal * 0.75 && chop < normal && chop + burn < normal * 1.2, `${level}: ${Math.round(chop)} and ${Math.round(burn)}`);
  }
});

test("it is as much work for each, however many they are, and less when one goes", () => {
  assert.deepEqual([1, 2, 3].map((n) => Rules.amount(0, n) / n), [18, 18, 18]);
  assert.deepEqual([Rules.fewer(54, 3, 2), Rules.fewer(1, 3, 1), Rules.fewer(7, 2, 1)], [36, 1, 4]);
  assert.equal(Rules.health(0, Rules.amount(0, 3), 3), 1);
  assert.equal(Rules.health(Rules.PARTS.length - 1, 0, 2), 0);
  for (let part = 1; part < Rules.PARTS.length; part++) assert.equal(Rules.health(part - 1, 0, 2), Rules.health(part, Rules.amount(part, 2), 2));
  assert.equal(Rules.FAIR, 70);
});

test("each is paid for their own work, and too little of it gives nothing", () => {
  assert.deepEqual(Rules.reward(Rules.FAIR * Rules.LEAST - 1, always), { things: [], pet: false });
  const fair = new Map(Rules.reward(Rules.FAIR, never).things), half = new Map(Rules.reward(Rules.FAIR / 2, never).things);
  assert.deepEqual([fair.get(Rules.LOGS.oak), fair.get(Rules.LOGS.yew), half.get(Rules.LOGS.oak), half.get(Rules.LOGS.yew)], [20, 6, 10, 3]);
  const lucky = Rules.reward(Rules.FAIR, always);
  assert.ok(lucky.pet && lucky.things.some(([id]) => id === Rules.NEST) && lucky.things.some(([id]) => id === Rules.SEEDS[0][0]));
  assert.deepEqual(Rules.reward(Rules.FAIR * 9, never).things, Rules.reward(Rules.FAIR * 1.5, never).things);
  assert.equal(Rules.SEEDS.reduce((sum, [, part]) => sum + part, 0), 100);
  const next = random(3), many = Array.from({ length: 30_000 }, () => Rules.reward(Rules.FAIR, next));
  assert.ok(Math.abs(many.filter(({ pet }) => pet).length / 100 - 1) < 0.3);
});

test("what is owed is given once, after a crash on either side as well", () => {
  const folder = mkdtempSync(join(tmpdir(), "oak-"));
  try {
    const file = join(folder, "oak.json"), owed = new Owed(file);
    owed.add([{ name: "a", things: [[1521, 20], [1515, 6]], pet: true }, { name: "b", things: [], pet: false }]);
    assert.deepEqual(Object.keys(JSON.parse(readFileSync(file, "utf8")).owed), ["a"]);
    // The server stops before the player's save is written: all of it is still there.
    const again = new Owed(file), mine = again.waiting("a", []);
    assert.deepEqual(mine.map(({ item }) => item), [1521, 1515, "pet"]);
    // Their save knows of two of them: those are never given again, and the third still is.
    const had = mine.slice(0, 2).map(({ n }) => n);
    assert.deepEqual(again.waiting("a", had).map(({ item }) => item), ["pet"]);
    again.clear("a", had);
    assert.deepEqual(new Owed(file).waiting("a", []).map(({ item }) => item), ["pet"]);
    again.clear("a", [mine[2].n]);
    assert.deepEqual(new Owed(file).all.owed, {});
    // A number is never used twice.
    again.add([{ name: "a", things: [[1521, 1]] }]);
    assert.ok(again.waiting("a", had)[0].n > mine[2].n);
  } finally { rmSync(folder, { recursive: true }); }
});

test("the oak is black with gold cracks, which are cut out of its own faces", () => {
  const sides = 8, points = [], faces = [];
  for (let y = 0; y <= 4; y++) for (let i = 0; i < sides; i++) points.push({ at: [Math.round(Math.cos((i / sides) * 6.283) * 60), -y * 100 - 10, Math.round(Math.sin((i / sides) * 6.283) * 60)], group: y });
  for (let y = 0; y < 4; y++) for (let i = 0; i < sides; i++) { const a = y * sides + i, b = y * sides + ((i + 1) % sides); faces.push([a, b, a + sides], [b, b + sides, a + sides]); }
  const model = { points, faces: faces.map((corners) => ({ shade: 0, order: 0, group: 3, clear: 0, colour: (6 << 10) | (1 << 7) | 22, corners })), groups: { points: true, faces: true } };
  const area = (all) => all.faces.reduce((sum, { corners }) => { const [a, b, c] = corners.map((i) => all.points[i].at), u = b.map((n, i) => n - a[i]), v = c.map((n, i) => n - a[i]); return sum + Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; }, 0);
  const done = paint(model, 5), gold = done.faces.filter(({ colour }) => colour >> 10 === 8);
  assert.ok(gold.length > 20 && gold.length < done.faces.length / 2 + 20);
  assert.ok(done.faces.every(({ colour }) => colour >> 10 === 8 || (colour & 127) <= 25));
  assert.ok(Math.abs(area(done) / area(model) - 1) < 0.02);
  assert.equal(done.groups.faces, false);
  assert.deepEqual(cracked(model, 0).faces, model.faces);
  assert.equal(dark((6 << 10) | (1 << 7) | 53) >> 10, 8);
});

test("a movement can be cut and played back to front", () => {
  const move = { frames: [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4]], lengths: [2, 3, 4, 5, 6] };
  assert.deepEqual(cut(move, { from: 1, to: 0.5 }), { frames: [[1, 4], [1, 3], [1, 2]], lengths: [6, 5, 4] });
  assert.deepEqual(cut(move).frames, move.frames);
});

test("its numbers are its own, and the pet's item is replaced when installed again", () => {
  const numbers = [...Object.values(Place.NPCS).flat(), Place.PET.npc];
  assert.equal(new Set(numbers).size, numbers.length);
  assert.ok(numbers.every((id) => id >= 40_020 && id <= 40_029) && Object.values(Place.MOVES).every((id) => id >= 35_040 && id <= 35_049) && Object.values(Place.EFFECTS).every((id) => id >= 14_030 && id <= 14_034));
  assert.equal(OAK_ITEMS[0].id, 51_110);
  const once = addItems('[\n  {"id":1,"objType":{"name":"x"}}\n]\n'), count = (text) => JSON.parse(text).filter(({ id }) => id === 51_110).length;
  assert.deepEqual([count(once), count(addItems(once))], [1, 1]);
});
