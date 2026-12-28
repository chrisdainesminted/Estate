import { test } from "node:test";
import assert from "node:assert/strict";
import { Reader, Writer } from "../cache/store.mjs";
import { holdSword, inHand } from "../prestige/sword.mjs";
import { ITEMS, SWORD_MODELS } from "../prestige/items.mjs";

/** A worn sword of three points and one face, the way the game stores one. */
function sword(points, group = 50) {
  const w = points[0].map(() => new Writer()), flags = [];
  let last = [0, 0, 0];
  for (const at of points) {
    flags.push(at.reduce((flag, value, way) => value === last[way] ? flag : (w[way].signedSmart(value - last[way]), flag | 1 << way), 0));
    last = at;
  }
  const [x, y, z] = w.map((one) => one.done()), corners = Buffer.from([64, 65, 65]);
  const end = new Writer().u16(points.length, 1).u8(0, 0, 10, 0, 1, 0, 1, 0).u16(x.length, y.length, z.length, corners.length, 0, points.length, 0xfffd).done();
  return Buffer.concat([Buffer.from([...flags, 1, 7, ...points.map(() => group)]), corners, Buffer.from([1, 2]), x, y, z, end]);
}
/** Its points and what they hang from. */
function read(model, count) {
  const footer = model.length - 26, sizes = [12, 14, 16].map((at) => model.readUInt16BE(footer + at));
  let at = footer - sizes[0] - sizes[1] - sizes[2];
  const ways = sizes.map((size) => { const r = new Reader(model, at); at += size; return r; }), here = [0, 0, 0];
  return { points: Array.from({ length: count }, (_, i) => { ways.forEach((r, way) => { if (model[i] & 1 << way) here[way] += r.signedSmart(); }); return [...here]; }), groups: [...model.subarray(count + 2, count * 2 + 2)] };
}

test("the prestige longsword is held by its grip, with the blade a little up", () => {
  const points = [[-30, -98, 0], [-30, -98, -120], [-28, -112, -22]];
  const held = read(holdSword(sword(points)), 3);
  assert.deepEqual(held.points, points.map(inHand));
  assert.deepEqual(held.groups, [27, 27, 27]);
  const [grip, tip] = held.points;
  assert(grip[2] > 0 && tip[1] < grip[1], "back into the hand, and up is down");
  assert.throws(() => holdSword(sword(points, 12)), /not what it was/);
});

test("all three longswords use it, for men and women", () => {
  const swords = ITEMS.filter((item) => item.baseItemId === 12426), [model] = Object.keys(SWORD_MODELS).map(Number);
  assert.equal(swords.length, 3);
  for (const { objType } of swords) assert.deepEqual([objType.maleModel, objType.femaleModel], [model, model]);
  assert.deepEqual(ITEMS.filter(({ models }) => models && model in models).length, 1);
});
