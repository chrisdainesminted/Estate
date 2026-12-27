import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { ourSpells, readSettings, writeSettings } from "../teleports/spells.mjs";

const require = createRequire(import.meta.url);
const { LISTS, CHANGES } = require("../teleports/server/Places.Teleports.js");
const { arrange, tabsFor, TABS, noteOf, ONE_LINE, PICTURE, TAB_PICTURE } = require("../teleports/server/Window.Teleports.js");
const { BEASTS, STAND_INS, beastOf } = require("../teleports/server/Beasts.Teleports.js");
const { SHOPS } = require("../home/server/Shops.Home.js");
const home = require("../home/server/Home.plugin.js");

/** An item as the game keeps it: its model, then its settings. The model's number holds a 249 to trip over. */
const spell = (name, more = []) => writeSettings(Buffer.from([44, 0, 249, 63, 110]), 5, new Map([[601, name], [602, "words"], [604, 25], [599, 1752], [600, 1832], [365, 563], [366, 1], ...more]));

test("the magic book has a symbol for bosses, skilling, training and the Wilderness", () => {
  assert.deepEqual(LISTS.filter((list) => list.spell).map((list) => list.letter), ["B", "S", "T", "W"]);
  const drawn = (number, kind, name) => assert.ok(existsSync(new URL(`../windows/sprites/${number}-${kind}-${name.toLowerCase()}.png`, import.meta.url)), name);
  for (const { letter, name, spell } of LISTS) {
    drawn(TAB_PICTURE[letter], "tab", name);
    if (spell) drawn(PICTURE[letter], "teleport", name);
  }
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

test("places stand four in a row under their heading", () => {
  const { parts, height } = arrange(["One", ..."abcde".split("").map((name) => ({ name })), "Two", { name: "f" }]);
  const at = Object.fromEntries(parts.map(({ heading, place, at: [x, y] }) => [heading ?? place.name, [x, y]]));
  assert.deepEqual(at, { One: [0, 0], a: [0, 24], b: [116, 24], c: [232, 24], d: [348, 24], e: [0, 142], Two: [0, 260], f: [0, 284] });
  assert.equal(height, 402);
});

test("the tabs fill the window, side by side", () => {
  const tabs = tabsFor(LISTS), [last, wide] = tabs.at(-1);
  assert.equal(tabs[0][0], TABS.x);
  assert.equal(last + wide, TABS.x + TABS.width);
  tabs.forEach(([x, width], i) => {
    assert.ok(width >= TABS.picture + TABS.words[LISTS[i].letter] + 6, LISTS[i].name);
    if (i) assert.equal(x, tabs[i - 1][0] + tabs[i - 1][1] + TABS.gap);
  });
});

test("a crevice of the Lizardman Caves leads to its other side, from either end", () => {
  const { otherSide } = require("../teleports/server/Crevices.Teleports.js"), at = (x, y) => ({ getX: () => x, getY: () => y });
  assert.deepEqual(otherSide(1298, 9959, at(1299, 9959)), [1295, 9959]);
  assert.deepEqual(otherSide(1296, 9959, at(1295, 9959)), [1299, 9959]);
  assert.equal(otherSide(1305, 9974, at(1305, 9973)), undefined);
});

test("a dungeon is on one tab only", () => {
  const names = (letter) => LISTS.find((list) => list.letter === letter).places.map((place) => place.name).filter(Boolean);
  const dungeons = names("D");
  assert.ok(dungeons.length > 50);
  for (const letter of ["B", "T", "W"]) assert.deepEqual(names(letter).filter((name) => dungeons.includes(name)), []);
});

test("bosses are on one tab only, and that tab warns of the Wilderness", () => {
  const keys = (letter) => LISTS.find((list) => list.letter === letter).places.filter((place) => typeof place === "string" && !place.startsWith("# "));
  assert.deepEqual(keys("W").filter((key) => keys("B").includes(key)), []);
  assert.ok(keys("B").includes("king-black-dragon"));
  assert.deepEqual(LISTS.filter((list) => list.warns).map((list) => list.letter), ["B"]);
});

test("every monster belongs to a place, and what a card says fits on it", () => {
  const places = LISTS.flatMap((list) => list.places), names = new Set(places.map((place) => place.name ?? place));
  for (const id of [...Object.keys(BEASTS), ...Object.keys(STAND_INS), ...Object.keys(CHANGES)]) assert.ok(names.has(id), id);
  assert.deepEqual(beastOf({ key: "vorkath", name: "Vorkath" }), { npc: BEASTS.vorkath, itself: true });
  assert.equal(beastOf({ key: "the-inferno", name: "The Inferno" }).itself, false);
  assert.equal(beastOf({ name: "Varrock East Mine" }), undefined);
  for (const { name, note } of places) if (note) assert.ok(noteOf({ name, note }).length <= 20, `${name}: ${note}`);
  assert.equal(noteOf({ name: "x".repeat(ONE_LINE + 1), note: "Level 5" }), "");
  assert.equal(noteOf({ name: "x".repeat(ONE_LINE + 1), note: "Wilderness, level 5", wild: 5 }), "Wilderness, level 5");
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

test("every look of a window has its pictures", () => {
  const { LOOKS, ART, TITLES } = require("../dungeoneering/server/Panels.Dungeoneering.js");
  const drawn = new Set(readdirSync(new URL("../windows/sprites/", import.meta.url)).map((file) => Number.parseInt(file, 10)));
  const needed = [...Object.values(LOOKS).flatMap(({ window, corners, plates }) => [window, ...corners, ...Object.values(plates ?? {})]), ...Object.values(ART), ...Object.values(TITLES)];
  assert.deepEqual(needed.filter((number) => !drawn.has(number)), []);
});
