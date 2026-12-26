import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { drawChannel } = require("../dungeoneering/server/TaskChallenges.Dungeoneering.js");
const { READY, KINDS } = require("../dungeoneering/server/Puzzles.Dungeoneering.js");
const { PUZZLES } = require("../dungeoneering/server/Rooms.Dungeoneering.js");
const Things = require("../dungeoneering/server/Things.Dungeoneering.js");

const STEP = [[-1, 0], [0, 1], [1, 0], [0, -1]];

test("a channel runs from its pillar to the fountain without a break", () => {
  for (let i = 0; i < 300; i++) {
    const pieces = drawChannel();
    assert.deepEqual([pieces[0].x, pieces[0].y, pieces[0].joins[0]], [5, 6, 3]);
    pieces.forEach(({ x, y, joins: [from, to] }, at) => {
      assert.ok(x >= 5 && x <= 6 && y >= 6 && y <= 8);
      const next = pieces[at + 1] ?? { x: 7, y, joins: [0] };
      assert.deepEqual([x + STEP[to][0], y + STEP[to][1]], [next.x, next.y]);
      assert.equal(next.joins[0], (to + 2) & 3);
      assert.notEqual(from, to);
    });
    assert.ok([7, 8].includes(pieces.at(-1).y));
    assert.equal(new Set(pieces.map(({ x, y }) => `${x},${y}`)).size, pieces.length);
  }
});

test("floors only hold challenge rooms that can be played", () => {
  assert.ok(READY.length);
  for (const name of READY) {
    assert.ok(PUZZLES[name], `${name} has no room`);
    assert.equal(typeof KINDS[name], "function");
  }
});

test("scenery that looks the same is known by one number", () => {
  const list = Things.table([[101, 102], [103]]);
  Things.useObjects([[101, 9], [102, 9], [103, 10]]);
  assert.deepEqual(list, [[101, 101], [103]]);
  assert.equal(Things.object(102), 9);
  assert.equal(Things.oldObject(9), 101);
  assert.equal(Things.idOf({ dungeonId: 102, getId: () => 9 }), 102);
  assert.equal(Things.idOf({ getId: () => 9 }), 101);
});

test("the ice can always be crossed, and never holds anybody for good", () => {
  const { drawIce, slide, SNOW } = require("../dungeoneering/server/ThemedChallenges.Dungeoneering.js");
  for (let i = 0; i < 40; i++) {
    const { rocks, pads } = drawIce();
    const all = [...rocks, ...pads].map(String), solid = new Set(rocks.map(String));
    assert.equal(new Set(all).size, all.length);
    assert.ok(all.every((key) => !SNOW.has(key)));
    // Try every way from everywhere somebody can come to rest: every pad gets slid over.
    const lit = new Set(), rests = new Map([["7,1", [7, 1]]]);
    for (const at of rests.values()) for (let i = 0; i < 9; i++) {
      const way = [Math.floor(i / 3) - 1, (i % 3) - 1], to = [at[0] + way[0], at[1] + way[1]];
      if (!way.some(Boolean) || to.some((one) => one < 1 || one > 14) || solid.has(to.join())) continue;
      if (way.every(Boolean) && (solid.has(`${to[0]},${at[1]}`) || solid.has(`${at[0]},${to[1]}`))) continue;
      const path = slide(to, way, solid), end = path.at(-1);
      for (const tile of path) { assert.ok(!solid.has(tile.join())); if (pads.some((pad) => pad.join() === tile.join())) lit.add(tile.join()); }
      if (!rests.has(end.join())) rests.set(end.join(), end);
    }
    assert.equal(lit.size, pads.length);
  }
});

test("the portals pair up, join every part and take a few steps to get through", () => {
  const { linkPortals } = require("../dungeoneering/server/ThemedChallenges.Dungeoneering.js");
  // A ring of eight cells round a middle one, and a corridor outside, as in the room itself.
  const cell = (x, y) => (x < 0 || y < 0 || x > 2 || y > 2 ? 9 : y * 3 + x), ends = [];
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
    ends.push(cell(x, y), cell(x - 1, y), cell(x, y), cell(x, y - 1));
    if (x === 2) ends.push(cell(x, y), 9);
    if (y === 2) ends.push(cell(x, y), 9);
  }
  for (let i = 0; i < 20; i++) {
    const link = linkPortals(ends, 9, 4);
    link.forEach((to, from) => { assert.notEqual(to, from); assert.equal(link[to], from); });
    assert.equal(link.filter((to) => to !== undefined).length, ends.length);
    const far = new Map([[9, 0]]), open = [9];
    while (open.length) { const here = open.shift(); ends.forEach((place, at) => { if (place === here && !far.has(ends[link[at]])) { far.set(ends[link[at]], far.get(here) + 1); open.push(ends[link[at]]); } }); }
    assert.equal(far.size, 10);
    assert.ok(far.get(4) >= 2);
  }
});

test("the answer to every riddle can be found in the room", () => {
  const { RIDDLES, FOUND } = require("../dungeoneering/server/CreatureChallenges.Dungeoneering.js");
  assert.deepEqual(Object.values(FOUND).flat().sort(), Object.keys(RIDDLES).map(Number).sort());
});

test("every obstacle of the maze is there in all five parts of the dungeon", () => {
  const { OBSTACLES } = require("../dungeoneering/server/StoneChallenges.Dungeoneering.js");
  for (const { ids, size } of Object.values(OBSTACLES)) { assert.equal(ids.length, 5); assert.ok(size >= 1 && size <= 3); }
});

test("a clicked option reaches the rooms as the menu spells it", () => {
  // The server hands it on in small letters, and everything here compares it with the menu's own words.
  const { objectOption } = require("../dungeoneering/server/Dungeoneering.plugin.js");
  const definition = { getInteractions: () => ["Infuse-pouch", "Renew-points"] };
  assert.equal(objectOption({ option: "renew-points", clickType: 2, definition }), "Renew-points");
  assert.equal(objectOption({ option: "open" }), "open");
});
