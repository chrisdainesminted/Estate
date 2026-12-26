import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { RANKS, REWARDS, startOf, short, refusal, cantBuy } = require("../prestige/server/Ranks.Prestige.js");
const { ROWS, PICTURES, iconsOf, isOurs, EACH, WIDEST } = require("../prestige/server/Icons.Prestige.js");

const ready = { rank: 0, levels: [["Attack", 99], ["Hitpoints", 99]], worn: false, familiar: false, near: true };

test("it takes 99 in every skill, nothing worn and no familiar, three times at most", () => {
  assert.equal(refusal(ready), null);
  assert.equal(refusal({ ...ready, rank: 2 }), null);
  assert.match(refusal({ ...ready, rank: 3 }), /as often as/);
  assert.match(refusal({ ...ready, levels: [["Attack", 98], ["Hitpoints", 99]] }), /Only Attack is/);
  assert.match(refusal({ ...ready, levels: [["Attack", 98], ["Hitpoints", 97]] }), /2 skills are/);
  for (const [what, value, words] of [["worn", true, /wearing/], ["familiar", true, /familiar/], ["near", false, /King Roald/]]) assert.match(refusal({ ...ready, [what]: value }), words);
});

test("skills start over, lowest listed first", () => {
  assert.equal(startOf("Hitpoints"), 10);
  assert.equal(startOf("Dungeoneering"), 1);
  assert.deepEqual(short([["Attack", 99], ["Magic", 50], ["Mining", 3]]), [["Mining", 3], ["Magic", 50]]);
});

test("the shop asks for a rank, points and room", () => {
  const cape = REWARDS.find(({ rank }) => rank === 3), hat = REWARDS.find(({ item }) => item === "SANTA_HAT");
  const rich = { rank: 1, points: 1000, room: true };
  assert.equal(cantBuy(rich, hat), null);
  assert.match(cantBuy({ ...rich, rank: 0 }, hat), /once/);
  assert.match(cantBuy(rich, cape), /Sovereign/);
  assert.equal(cantBuy({ ...rich, rank: 3 }, cape), null);
  assert.match(cantBuy({ ...rich, points: hat.price - 1 }, hat), /enough/);
  assert.match(cantBuy({ ...rich, room: false }, hat), /room/);
  const all = RANKS.reduce((sum, { points }) => sum + points, 0);
  for (const { price } of REWARDS) assert.ok(price > 0 && price <= all);
});

test("each rank has its own pictures, of a size the game takes", () => {
  assert.equal(new Set(ROWS.map(({ frame }) => frame)).size, ROWS.length);
  for (const { frame, width, height, rgba } of ROWS) {
    assert.ok(frame <= 255 && isOurs(frame) && width <= WIDEST && height <= WIDEST);
    assert.equal(Buffer.from(rgba, "base64").length, width * height * 4);
  }
  assert.ok(PICTURES.every((pictures) => pictures.length <= EACH));
  assert.deepEqual(iconsOf(0), []);
  assert.equal(iconsOf(3)[0], PICTURES[2][0].frame);
});
