import assert from "node:assert/strict";
import { test } from "node:test";
import layout from "../dungeoneering/server/Layout.Dungeoneering.js";
import rooms from "../dungeoneering/server/Rooms.Dungeoneering.js";

const { SIZES, drawFloor, reachable, pathToBase } = layout;
const { STEP, chunkOf, fitting, turnTile, themeOf } = rooms;
const skillDoors = [{ skill: "mining", most: 60 }, { skill: "prayer", most: 45 }];

/** Many floors of every size and complexity. */
function* floors() {
  let seed = 1;
  for (const size of Object.keys(SIZES)) for (let complexity = 1; complexity <= 6; complexity++) for (const floor of [1, 10, 14, 25, 33, 40, 60]) {
    for (let i = 0; i < 4; i++) yield drawFloor({ floor, size, complexity, seed: seed++ * 7919, skillDoors });
  }
}

test("every floor can be finished, and its rooms fit their doors", () => {
  for (const f of floors()) {
    const what = `floor ${f.floor} ${f.size} complexity ${f.complexity} seed ${f.seed}`;
    assert.equal(reachable(f.rooms).size, f.rooms.length, what);
    const [fewest, most] = SIZES[f.size].critical;
    const critical = f.rooms.filter((room) => room.critical);
    assert.ok(critical.length >= fewest && critical.length <= most, what);
    assert.ok(f.boss.critical && f.base.critical && !f.boss.children.length, what);
    for (const room of f.rooms) {
      const want = [room.parent, ...room.children].filter(Boolean).map((next) => STEP.findIndex(([dx, dy]) => room.x + dx === next.x && room.y + dy === next.y));
      assert.ok(!want.includes(-1), what);
      assert.deepEqual(room.from.doors.map((side) => (side + room.turn) & 3).sort(), want.sort(), what);
      if (room.parent) assert.ok(pathToBase(room).includes(f.base), what);
    }
  }
});

test("all of the critical way is needed to get to the boss", () => {
  for (const f of floors()) {
    for (const shut of f.rooms.filter((room) => room.critical && room.parent && !room.boss)) {
      const lock = shut.lock;
      shut.lock = "never";
      assert.ok(!reachable(f.rooms).has(f.boss), `${f.floor} ${f.size} seed ${f.seed}: room ${shut.x},${shut.y} isn't needed`);
      shut.lock = lock;
    }
  }
});

test("doors on the critical way never ask for more than the group has", () => {
  let seen = 0;
  for (const f of floors()) for (const room of f.rooms) for (const door of room.doors) {
    assert.equal(door.kind === "key", room.from.kind !== "puzzle" && door.to.lock !== null);
    if (door.kind !== "skill") continue;
    seen++;
    assert.ok(f.complexity >= 5 && door.level >= 1);
    if (door.to.critical) assert.ok(door.level <= (door.skill === "mining" ? 60 : 45));
  }
  assert.ok(seen > 100);
});

test("complexity decides what a floor has", () => {
  const kinds = new Map();
  for (const f of floors()) for (const room of f.rooms) {
    kinds.set(room.from.kind, Math.min(kinds.get(room.from.kind) ?? 9, f.complexity));
    for (const { kind } of room.doors) kinds.set(kind, Math.min(kinds.get(kind) ?? 9, f.complexity));
  }
  assert.deepEqual([kinds.get("puzzle"), kinds.get("skill"), kinds.get("guardian"), kinds.get("key")], [6, 5, 3, 1]);
});

test("a boss only comes from its own floor on, and never twice in a row", () => {
  const met = new Set();
  let last = null;
  for (let i = 0; i < 400; i++) {
    const floor = 1 + (i % 60);
    const { boss, theme } = drawFloor({ floor, size: "small", complexity: 6, seed: i, lastBoss: last });
    const name = boss.from.boss;
    assert.ok(rooms.BOSS_ROOMS[theme][name][0] <= floor);
    assert.notEqual(name, last);
    met.add(last = name);
  }
  assert.equal(met.size, 30);
});

test("the same seed gives the same floor", () => {
  const shape = (f) => f.rooms.map((room) => [room.x, room.y, room.from.chunkX, room.from.chunkY, room.turn, room.key, room.lock, room.doors.map((d) => d.kind)]);
  const one = { floor: 20, size: "medium", complexity: 6, seed: 99, skillDoors };
  assert.deepEqual(shape(drawFloor(one)), shape(drawFloor(one)));
  assert.notDeepEqual(shape(drawFloor(one)), shape(drawFloor({ ...one, seed: 100 })));
});

test("rooms turn clockwise", () => {
  assert.deepEqual([turnTile(7, 15, 1), turnTile(0, 7, 1, 1, 2), turnTile(0, 7, 2, 1, 2), turnTile(0, 7, 3, 1, 2)], [[15, 8], [7, 15], [15, 7], [7, 0]]);
  assert.equal(fitting(rooms.NORMAL_ROOMS, [0, 2]).every(({ turn }) => turn === 1 || turn === 3), true);
  assert.deepEqual([1, 11, 12, 17, 18, 29, 30, 35, 36, 47, 48, 60].map(themeOf), [0, 0, 1, 1, 2, 2, 1, 1, 3, 3, 4, 4]);
  assert.deepEqual(chunkOf(rooms.START_ROOMS[1], 2, 4), [12, 656]);
});

test("puzzles only turn up on complicated floors, and only the ones asked for", () => {
  const seen = new Set();
  for (let seed = 1; seed < 400; seed++) {
    const frozen = drawFloor({ floor: 5, size: "large", complexity: 6, seed, skillDoors, puzzles: ["maze", "roots"] });
    for (const { from } of frozen.rooms) if (from.kind === "puzzle") seen.add(from.puzzle);
    if (seed % 9 === 0) assert.ok(!drawFloor({ floor: 5, size: "large", complexity: 5, seed, skillDoors }).rooms.some((room) => room.from.kind === "puzzle"));
  }
  assert.deepEqual([...seen], ["maze"]); // the roots never grew in the frozen dungeons
});
