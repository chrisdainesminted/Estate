import assert from "node:assert/strict";
import { test } from "node:test";
import { GOLD, stone, vine } from "../home/pieces.mjs";
import { OBJECTS, USABLE_IDS } from "../home/store.mjs";
import { SURFACE_EDITS } from "../home/surfaces.mjs";
import { SMOOTH_SKY } from "../home/sky.mjs";
import { lush, thicker } from "../uhd/grass.ts";

const [[, [[, code]]]] = SURFACE_EDITS;
const profile = JSON.parse(code.match(/\.push\((.*) as unknown as FaceProfile\) - 1/)[1]);
/** The surface HD picks for a colour: the first that fits, or none (0). */
const surfaceOf = (colour) => {
  const values = [255, (colour >> 10) & 63, (colour >> 7) & 7, colour & 127];
  const holds = { 0: (a, b) => a === b, 3: (a, b) => a <= b, 5: (a, b) => a >= b };
  return profile[2][1].find(([, any]) => any.some((all) => all.every(([field, is, value]) => holds[is](values[field], value))))?.[0][0] ?? 0;
};

test("in HD home's stone looks like stone and its vines like leaves, in every shade they come in", () => {
  const shades = Array.from({ length: 101 }, (_, i) => i / 100);
  const stones = new Set(shades.map((r) => surfaceOf(stone(r)))), vines = new Set(shades.map((r) => surfaceOf(vine(r))));
  assert.equal(stones.size, 1);
  assert.equal(vines.size, 1);
  assert.ok([...stones][0] > 0 && [...stones][0] !== [...vines][0] && [...vines][0] > 0);
  assert.equal(surfaceOf(GOLD), [...stones][0], "the golden tops are stone too");
});

test("every piece of home has it, and nothing else in the game", () => {
  const ids = JSON.parse(code.match(/for \(const id of (\[.*?\])\)/)[1]);
  assert.deepEqual(ids, [...OBJECTS, ...USABLE_IDS]);
  assert.equal(new Set(ids).size, ids.length);
});

test("a version of HD that draws its grass differently is left as it is", () => {
  assert.equal(thicker("something else"), "something else");
  lush(true);
  assert.ok(globalThis.uhdGrass.many > 1);
  lush(false);
  assert.equal(globalThis.uhdGrass, undefined);
});

test("the smooth sky has every colour of the painted one", () => {
  assert.equal(SMOOTH_SKY.match(/colour = mix\(colour, vec3<f32>\([^)]*\), smoothstep/g).length, 8);
  assert.ok(!/undefined|NaN/.test(SMOOTH_SKY));
});
