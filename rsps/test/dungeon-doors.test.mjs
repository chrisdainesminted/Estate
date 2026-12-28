import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const { Floor } = createRequire(import.meta.url)("../dungeoneering/server/Floor.Dungeoneering.js");

/** A floor with two players and rooms that hold one monster each. */
function floorOfTwo() {
  const floor = Object.create(Floor.prototype), log = [];
  Object.defineProperty(floor, "players", { value: ["ann", "bob"] });
  Object.assign(floor, { opened: new Set(), drawing: null, ticks: 5, open(room) { this.opened.add(room); this.drawing?.hidden.push({ setVisible: (seen) => log.push(`${room} ${seen}`) }); } });
  return { floor, log };
}

test("a room shows itself once everyone's screen has it", () => {
  const { floor, log } = floorOfTwo();
  floor.openRoom("cave");
  floor.drawing.then.set("ann", () => log.push("ann goes in"));
  floor.drawn("ann");
  assert.ok(floor.drawing.waitsFor.has("ann"), "word from the same tick is about the picture before");
  floor.ticks++;
  floor.drawn("ann");
  assert.deepEqual(log, []);
  floor.drawn("bob");
  assert.deepEqual(log, ["cave true", "ann goes in"]);
  assert.equal(floor.drawing, null);
  floor.drawn("bob");
});

test("a second room opened meanwhile shows with the first", () => {
  const { floor, log } = floorOfTwo();
  floor.openRoom("cave");
  floor.ticks++;
  floor.drawn("ann");
  floor.openRoom("hall");
  floor.ticks++;
  floor.drawn("bob");
  assert.deepEqual(log, []);
  floor.drawn("ann");
  assert.deepEqual(log, ["cave true", "hall true"]);
});
