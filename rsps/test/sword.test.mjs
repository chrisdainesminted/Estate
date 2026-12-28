import { test } from "node:test";
import assert from "node:assert/strict";
import { readModel } from "../cache/model.mjs";
import { Writer } from "../cache/store.mjs";
import { holdSword, inHand, readWorn } from "../prestige/sword.mjs";
import { ITEMS, SWORD_MODELS } from "../prestige/items.mjs";

/** A worn sword of three points and one face, the way the game stores one. */
function sword(points, kind = 0xfffd) {
  const w = points[0].map(() => new Writer()), flags = [];
  let last = [0, 0, 0];
  for (const at of points) {
    flags.push(at.reduce((flag, value, way) => value === last[way] ? flag : (w[way].signedSmart(value - last[way]), flag | 1 << way), 0));
    last = at;
  }
  const [x, y, z] = w.map((one) => one.done()), corners = Buffer.from([64, 65, 65]);
  const end = new Writer().u16(points.length, 1).u8(0, 0, 10, 0, 1, 0, 1, 0).u16(x.length, y.length, z.length, corners.length, 0, points.length, kind).done();
  return Buffer.concat([Buffer.from([...flags, 1, 7, ...points.map(() => 50)]), corners, Buffer.from([1, 2]), x, y, z, end]);
}
const POINTS = [[-30, -98, 5], [-30, -98, -120], [-28, -112, -22]];

test("the game's sword is read as it is", () => {
  const { points, faces } = readWorn(sword(POINTS));
  assert.deepEqual(points, POINTS.map((at) => ({ at, group: 50 })));
  assert.deepEqual(faces, [{ shade: 0, order: 10, group: 7, clear: 0, colour: 258, corners: [0, 1, 2] }]);
  assert.throws(() => readWorn(sword(POINTS, 0xffff)), /not what it was/);
});

test("the prestige longsword has a handle, in the hand, and its blade goes a little up", () => {
  const { points, faces } = readModel(holdSword(sword(POINTS)));
  assert.deepEqual(points.slice(0, 3).map(({ at }) => at), POINTS.map(inHand));
  assert(points.every(({ group }) => group === 27), "all of it moves with the hand");
  assert.equal(faces.length, 1 + 12);
  const handle = points.slice(3).map(({ at }) => at[2]);
  assert(Math.min(...handle) <= 3 && Math.max(...handle) >= inHand([-30, -98, 5])[2], "it reaches from the guard to the end of the hilt");
  assert(points[1].at[1] < points[0].at[1], "up is less");
});

test("all three longswords use it, for men and women", () => {
  const swords = ITEMS.filter((item) => item.baseItemId === 12426), [model] = Object.keys(SWORD_MODELS).map(Number);
  assert.equal(swords.length, 3);
  for (const { objType } of swords) assert.deepEqual([objType.maleModel, objType.femaleModel], [model, model]);
  assert.equal(ITEMS.filter(({ models }) => models && model in models).length, 1);
});
