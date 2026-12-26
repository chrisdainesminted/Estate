import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { ourSpells, readSettings, writeSettings } from "../teleports/spells.mjs";

const require = createRequire(import.meta.url);
const { LISTS } = require("../teleports/server/Places.Teleports.js");
const { arrange, PICTURE } = require("../teleports/server/Window.Teleports.js");
const { SHOPS } = require("../home/server/Shops.Home.js");
const home = require("../home/server/Home.plugin.js");

/** An item as the game keeps it: its model, then its settings. The model's number holds a 249 to trip over. */
const spell = (name, more = []) => writeSettings(Buffer.from([44, 0, 249, 63, 110]), 5, new Map([[601, name], [602, "words"], [604, 25], [599, 1752], [600, 1832], [365, 563], [366, 1], ...more]));

test("the magic book has a letter for bosses, skilling, training and the Wilderness", () => {
  assert.deepEqual(LISTS.filter((list) => list.spell).map((list) => list.letter), ["B", "S", "T", "W"]);
  for (const { letter } of LISTS) assert.ok(existsSync(new URL(`../teleports/letters/${PICTURE[letter]}-teleport-${letter.toLowerCase()}.png`, import.meta.url)));
});

test("four city teleports become ours and cost nothing, and every book goes home the same way", () => {
  const items = new Map([[3286, "Varrock Teleport"], [3289, "Lumbridge Teleport"], [3292, "Falador Teleport"], [3296, "Camelot Teleport"], [7, "Lunar Home Teleport"], [8, "Ardougne Teleport"]].map(([id, name]) => [id, spell(name, [[367, 556], [368, 3]])]));
  const before = Buffer.from(items.get(8));
  ourSpells(items);
  const { settings } = readSettings(items.get(3292));
  assert.equal(settings.get(601), "Training Teleports");
  assert.equal(settings.get(604), 1);
  assert.equal(settings.get(599), PICTURE.T);
  for (const rune of [365, 366, 367, 368, 369, 370]) assert.ok(!settings.has(rune));
  assert.equal(readSettings(items.get(7)).settings.get(601), "Home Teleport");
  assert.deepEqual(items.get(8), before);
});

test("places are listed once each and have somewhere to go", () => {
  for (const { name, places } of LISTS) {
    const names = places.filter((place) => typeof place !== "string" || !place.startsWith("# ")).map((place) => place.name ?? place);
    assert.equal(new Set(names).size, names.length, name);
    for (const place of places) if (typeof place !== "string") assert.ok(place.event || place.tile?.length === 3, place.name);
  }
});

test("places stand two in a row under their heading", () => {
  const { parts, height } = arrange(["One", { name: "a" }, { name: "b" }, { name: "c" }, "Two", { name: "d" }], 200);
  const at = Object.fromEntries(parts.map(({ heading, place, at: [x, y] }) => [heading ?? place.name, [x, y]]));
  assert.deepEqual(at, { One: [0, 0], a: [0, 24], b: [100, 24], c: [0, 62], Two: [0, 100], d: [0, 124] });
  assert.equal(height, 162);
});

test("the home shops keep their own numbers and names", () => {
  assert.equal(new Set(SHOPS.map((shop) => shop.id)).size, SHOPS.length);
  for (const { name, stock } of SHOPS) assert.ok(stock.length > 10, name);
});

test("the tips at login tell of this world and not of boats", () => {
  const tips = ["Did you know? Boats have an escape option.</col>", "Did you know? You can hide your roofs.</col>"];
  home.tell(tips);
  const first = [...tips];
  home.tell(tips);
  assert.deepEqual(tips, first);
  assert.ok(tips.length > 5 && tips.every((tip) => tip.startsWith("Did you know? ") && tip.endsWith("</col>") && !/boat/i.test(tip)));
});
