import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { readModel, writeModel } from "../cache/model.mjs";
import { BRIDGES, makeLand, squares } from "../home/land.mjs";
import { pieces } from "../home/store.mjs";
import { sunset } from "../home/sky.mjs";

const Islands = createRequire(import.meta.url)("../home/server/Islands.Home.js");
const { TILES, FACING, turned } = Islands;
const land = makeLand((name) => name);
/** The game's things that nobody can walk through, as [x, y, wide, deep]. */
const SOLID = new Map([[630, [2, 2]], [36568, [2, 2]], [409, [2, 1]], [31858, [2, 2]], [29241, [2, 2]], [11730, [2, 2]], [11729, [2, 2]], [11734, [2, 2]], [11731, [2, 2]], [10822, [3, 3]], [1276, [2, 2]], [51772, [4, 4]], [36681, [2, 2]], [Islands.PORTAL, [4, 2]], [10060, [1, 1]], [10061, [1, 1]], ["fountain", [7, 7]], ...Islands.USABLE.map(({ piece, size }) => [piece, [size, size]]), [4735, [1, 1]], [4736, [1, 1]], [4738, [1, 1]]]);
const blocked = new Set();
for (const [id, x, y, turn] of land.things) {
  const size = SOLID.get(id);
  if (!size) continue;
  const [wide, deep] = turn & 1 ? [size[1], size[0]] : size;
  for (let a = 0; a < wide; a++) for (let b = 0; b < deep; b++) blocked.add((x + a) * TILES + y + b);
}
for (const { keeperAt } of Islands.SHOPS) blocked.add(keeperAt[0] * TILES + keeperAt[1]);
const open = (x, y) => land.walkable(x, y) && !blocked.has(x * TILES + y);

/** Every tile one can walk to from where players arrive. */
const reached = new Set();
{
  const [x, y] = Islands.ARRIVAL, queue = [[x, y]];
  reached.add(x * TILES + y);
  for (const [a, b] of queue) for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) {
    if (!open(c, d) || reached.has(c * TILES + d)) continue;
    reached.add(c * TILES + d);
    queue.push([c, d]);
  }
}
const near = ([x, y], far = 1) => { for (let a = -far; a <= far; a++) for (let b = -far; b <= far; b++) if (reached.has((x + a) * TILES + y + b)) return true; return false; };

test("everybody and everything at home can be walked to over the bridges", () => {
  for (const island of Islands.ISLANDS) assert.ok(near([island.x + (island === Islands.TEMPLE ? 0 : 5), island.y], 2), island.name);
  for (const name of ["TURAEL", "DURADEL", "JON", "KING", "PIKKUPSTIX", "OBELISK", "PORTAL_AT"]) assert.ok(near(Islands[name], 2), name);
  for (const { at } of [Islands.POOL, Islands.ALTAR, Islands.OCCULT, ...Islands.STALLS]) assert.ok(near(at, 1), String(at));
  for (const { at, size, name } of Islands.USABLE) assert.ok(near(at, (size + 1) / 2), name);
  for (const { keeperAt, shop } of Islands.SHOPS) assert.ok(near(keeperAt), `shop ${shop}`);
});

test("each exchange stand can be used from its front, and nobody gets behind its counter", () => {
  for (const { at, facing } of Islands.STANDS) for (const [x] of [Islands.CLERK, Islands.BANKER]) {
    const place = (step) => { const [dx, dy] = turned(step, facing); return (at[0] + dx) * TILES + at[1] + dy; };
    assert.ok(reached.has(place([x, Islands.COUNTER - 1])));
    assert.ok(!reached.has(place([x, 0])));
  }
});

test("nobody walks off an island, or onto water", () => {
  for (const at of reached) {
    const x = Math.floor(at / TILES), y = at % TILES, tile = land.tile(x, y);
    assert.ok(tile.overlay !== undefined || tile.underlay !== undefined, `${x},${y} has no ground`);
    assert.notEqual(tile.overlay, 6, `${x},${y} is water`);
    assert.ok(!tile.flags);
  }
  assert.ok(reached.size > 6000);
});

test("bridges are whole tiles long, so that they meet both islands", () => {
  for (const { first, last, length } of BRIDGES) { assert.equal(length % 2, 1); assert.equal(last - first + 1, length); }
});

test("only the temple's steps lead up to its floor", () => {
  const [x, y] = Islands.HALL_AT, { floor, steps } = Islands.HALL;
  for (let dx = -floor.x; dx <= floor.x; dx++) assert.equal(reached.has((x + dx) * TILES + y + floor.south - 1), Math.abs(dx) <= steps.x);
  for (let dy = floor.south; dy <= floor.north; dy++) for (const dx of [-floor.x - 1, floor.x + 1]) assert.ok(!reached.has((x + dx) * TILES + y + dy));
});

test("home fills its own map squares and is the same every time", () => {
  const all = squares(land);
  assert.equal(all.length, 25);
  for (const [, ground] of all) assert.equal(ground.length, 4 * 4096);
  assert.deepEqual(squares(makeLand((name) => name)), all);
});

test("every piece fits in the game's kind of model, and the waterfalls have a picture that moves", () => {
  for (const [name, model] of Object.entries(pieces(7))) {
    const back = readModel(writeModel(model));
    assert.equal(back.faces.length, model.faces.length, name);
    assert.deepEqual(back.points.map(({ at }) => at), model.points.map(({ at }) => at), name);
    assert.deepEqual(back.faces.map(({ corners }) => corners), model.faces.map(({ corners }) => corners), name);
    assert.equal(name.startsWith("fall:"), model.faces.some(({ texture }) => texture === 7));
  }
  assert.ok(writeModel(sunset()).length > 1000);
});

test("the view add-on knows where home is", () => {
  const code = readFileSync(new URL("../home/Home2010Plugin.ts", import.meta.url), "utf8"), { ZONE } = Islands;
  for (const [name, value] of Object.entries(ZONE)) assert.ok(code.includes(`${name}: ${value}`), name);
  const [x, y] = Islands.world(Islands.ARRIVAL), { spawn } = JSON.parse(readFileSync(new URL("../world/world.local.json", import.meta.url), "utf8"));
  assert.deepEqual([spawn.x, spawn.y], [x, y]);
  assert.ok(FACING.S.person === 6);
});
