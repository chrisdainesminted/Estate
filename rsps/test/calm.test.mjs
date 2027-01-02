import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { Calm, ease, frame } from "../cache/calm.mjs";
import { readModel, writeModel } from "../cache/model.mjs";
import { breathes, CALM as FIGURES } from "../modes/figures.mjs";
import { CALM as PETS } from "../prestige/pets.mjs";

const { PETS: KINDS } = createRequire(import.meta.url)("../prestige/server/Ranks.Prestige.js");
/** A body 200 high: feet, hips, hands and a head, with two points in one place. */
const PLACES = [[-10, 0, 0], [10, 0, 0], [0, -90, 0], [-30, -95, 4], [30, -95, 4], [0, -200, 2], [0, -200, 2]];
const body = () => ({ points: PLACES.map((at) => ({ at, group: 0 })), faces: [[0, 1, 2], [2, 3, 4], [4, 5, 6]].map((corners) => ({ shade: 0, order: 0, group: 0, clear: 0, colour: 900, corners })), groups: { points: false, faces: false } });

/** Where each point is at a step, from what is really stored. */
function moved(stored, files, sequence, step) {
  const model = readModel(stored), rig = files.get("1:5").get(0), data = files.get("0:4").get(step), count = rig[0];
  let at = 3 + count;
  const by = new Map(), smart = () => (data[at] < 128 ? data[at++] - 64 : (at += 2, data.readUInt16BE(at - 2) - 49152));
  for (let i = 0; i < count; i++) by.set(rig[1 + 2 * count + i], [1, 2, 4].map((axis) => (data[3 + i] & axis ? smart() : 0)));
  assert.equal(at, data.length);
  return model.points.map(({ at: place, group }) => place.map((n, axis) => n + (by.get(group)?.[axis] ?? 0)));
}
function made() {
  const files = new Map([["2:12", new Map()]]), store = { files: (index, group) => files.get(`${index}:${group}`), put: (index, group, some) => files.set(`${index}:${group}`, some) };
  const calm = new Calm(), models = [body(), body()].map((one) => writeModel(calm.body(one, breathes)));
  calm.put(store, { first: 7, frames: 4, rig: 5 });
  return { files, models };
}

test("a body breathes and sways by a little, and its feet stay", () => {
  const { files, models: [model] } = made(), far = [0, 0];
  assert.deepEqual(moved(model, files, 7, 0).slice(0, 7), PLACES, "it starts in its own pose");
  for (let step = 0; step < 96; step++) {
    const now = moved(model, files, 7, step);
    assert.deepEqual(now.slice(0, 2), PLACES.slice(0, 2));
    assert.deepEqual(now[5], now[6], "points in one place stay together");
    now.slice(0, 7).forEach((place, i) => [0, 1].forEach((axis) => { far[axis] = Math.max(far[axis], Math.abs(place[axis] - PLACES[i][axis])); }));
    assert.ok(now.slice(0, 7).every(([, y], i) => y >= PLACES[i][1]), "never higher than it stands");
  }
  assert.ok(far.every((n) => n >= 1 && n <= 4), far.join());
});

test("what the window measures is never seen, never moves and is as wide as the body gets", () => {
  const { files, models: [model] } = made(), { points, faces } = readModel(model), seen = faces.filter(({ clear }) => clear !== 255), still = points.slice(7);
  assert.equal(seen.length, 3);
  assert.ok(still.every(({ group }) => group === 0));
  const wide = Math.max(...still.map(({ at }) => at[0])), tall = Math.min(...still.map(({ at }) => at[1]));
  assert.equal(tall, -200);
  for (let step = 0; step < 96; step++) for (const [x] of moved(model, files, 7, step).slice(0, 7)) assert.ok(Math.abs(x) < wide);
  const taken = new Set(PLACES.map(String));
  assert.ok(still.every(({ at }) => !taken.has(String(at))));
});

test("two bodies never go in step, and one that moves in no way is left alone", () => {
  const { files } = made(), [one, two] = [7, 8].map((id) => files.get("2:12").get(id).toString("hex"));
  assert.notEqual(one, two);
  assert.deepEqual([...frame(5, [[0, 0, 0]], 12)], [0, 5, 1, 0]);
  assert.deepEqual([ease(0, 1, -1), ease(0, 1, 0.5), ease(0, 1, 2)], [0, 0.5, 1]);
});

test("the windows ask for the bodies and movements that are made", () => {
  assert.deepEqual(Object.values(KINDS).map(({ stands }) => stands), [0, 1, 2].map((i) => [40_014 + i, PETS.first + i]));
  assert.equal(FIGURES.first + 6, PETS.first);
  assert.ok(FIGURES.rig !== PETS.rig && FIGURES.frames !== PETS.frames);
});
