import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { golden, goldenHour, home, shown } from "../uhd/golden.ts";

const { SQUARES } = createRequire(import.meta.url)("../home/server/Islands.Home.js");

function sky() {
  const calls = [], hd = { sky: { update: (options, light, frame) => calls.push({ light, frame }) } };
  goldenHour(hd);
  const area = { hasSky: true }, at = (x, y, where = area) => { hd.sky.update({}, { ambient: 1 }, { area: where, position: [x, y] }); return calls.at(-1); };
  return at;
}

test("home's evening light comes from the sun painted in its sky, everywhere else's from the west", () => {
  assert.deepEqual(home.land, [SQUARES.x * 64, SQUARES.y * 64, (SQUARES.x + SQUARES.size) * 64 - 1, (SQUARES.y + SQUARES.size) * 64 - 1]);
  const at = sky();
  golden.on = true;
  try {
    const town = at(3222, 3218);
    assert.deepEqual(town.frame.area.profile.sunAngles, golden.sun);
    assert.equal(home.here, false);
    const islands = at(4640, 3978);
    assert.deepEqual(islands.frame.area.profile.sunAngles, home.sun);
    assert.equal(islands.light.ambient, home.light.ambient);
    assert.equal(home.here, true);
    assert.deepEqual(at(3222, 3218).frame.area.profile.sunAngles, golden.sun, "and back again");
    assert.equal(at(3222, 9618, { hasSky: false }).light.ambient, 1, "caves keep theirs");
  } finally { golden.on = false; }
  assert.equal(at(4640, 3978).light.ambient, 1, "off, it changes nothing");
});

test("a colour comes out of HD's softening as it was painted", () => {
  const softened = (x) => (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  shown(0xf4a468).forEach((x, i) => assert.ok(Math.abs(softened(x) ** (1 / 2.2) - [0xf4, 0xa4, 0x68][i] / 255) < 0.03));
});
