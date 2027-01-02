import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import look from "../look/look.js";
import { turnOff, turnOn, UHD, X16 } from "../uhd/settings.ts";
import { game, prints } from "../uhd/textures/list.ts";

const settings = (start) => {
  const saved = new Map(Object.entries(start));
  return { saved, getConfiguration: (group, key) => saved.get(`${group}.${key}`), setConfiguration: (group, key, value) => saved.set(`${group}.${key}`, String(value)), unsetConfiguration: (group, key) => saved.delete(`${group}.${key}`) };
};
const normal = () => Object.fromEntries(Object.entries(look.settings).map(([key, value]) => [key, String(value)]));

test("UHD adds detail and grass, and never mist or blur", () => {
  const mine = settings(normal());
  turnOn(mine);
  for (const [key, value] of Object.entries(UHD)) assert.equal(mine.saved.get(`hd.${key}`), value);
  for (const key of ["groundFog", "depthOfField"]) assert.equal(mine.saved.get(`hd.${key}`), "false");
});

test("x16 is a switch of its own: it comes and goes without touching UHD", () => {
  const mine = settings(normal());
  turnOn(mine);
  turnOn(mine, true, X16);
  assert.equal(mine.saved.get("hd.sceneResolutionScale"), "200");
  turnOff(mine, X16);
  assert.equal(mine.saved.has("hd.sceneResolutionScale"), false);
  assert.equal(mine.saved.get("hd.groundTextures"), "true");
  turnOff(mine);
  assert.deepEqual(Object.fromEntries(mine.saved), normal());
});

test("switched off, everything is as it was", () => {
  const mine = settings(normal());
  turnOn(mine);
  // The next visit starts it again, which must not take UHD for what the player had.
  turnOn(mine);
  assert.equal(turnOff(mine), true);
  assert.deepEqual(Object.fromEntries(mine.saved), normal());
});

test("what a player changed while it was on stays theirs, and HD goes off again if it was off", () => {
  const mine = settings({ ...normal(), "hd.drawDistance": "50" });
  turnOn(mine, false);
  mine.setConfiguration("hd", "drawDistance", "120");
  assert.equal(turnOff(mine), false);
  assert.equal(mine.saved.get("hd.drawDistance"), "120");
  assert.equal(mine.saved.get("hd.groundTextures"), "false");
});

test("the golden sun, the mirroring water, the sun's rays, the sharper pictures and the thick grass come and go with UHD", () => {
  const plugin = readFileSync(new URL("../uhd/Uhd2010Plugin.ts", import.meta.url), "utf8"), all = readFileSync(new URL("../uhd/evening.ts", import.meta.url), "utf8");
  assert.match(plugin, /startUp[^}]*evening\(true\)/);
  assert.match(plugin, /shutDown[^}]*evening\(false\)/);
  assert.match(all, /golden\.on = mirror\.on = rays\.on = textures\.on = on;\s*lush\(on\);/);
  for (const part of ["golden", "mirror", "rays", "textures"]) assert.match(readFileSync(new URL(`../uhd/${part}.ts`, import.meta.url), "utf8"), /\bon: false/, "HD without UHD has none of them");
});

test("leaves and tufts on the ground keep their own colour", () => assert.equal(UHD.recolorGroundObjects, "false"));

test("every picture in the list is there, and no tree is left with the game's dotted leaves", () => {
  for (const { picture } of [...Object.values(game), ...Object.values(prints)]) {
    for (const part of ["", "-bumps"]) assert.ok(existsSync(new URL(`../uhd/textures/${picture}${part}.webp`, import.meta.url)), picture + part);
  }
  // Trees, bushes, the willow (30) and the dark woods (209, 210).
  for (const number of [8, 30, 33, 41, 60, 89, 90, 123, 124, 127, 128, 209, 210, 211, 212, 213, 214]) assert.match(game[number]?.picture ?? "", /^leaves-/, `the game's picture ${number}`);
});

test("the search for what water mirrors never stops at the water it began on", () => {
  const code = readFileSync(new URL("../uhd/mirror.ts", import.meta.url), "utf8");
  const search = code.slice(code.indexOf("for (var i = 0; i < 44"), code.indexOf("let shine"));
  assert.match(code, /fn hidden[^}]*dotAt\(probe\.xy\)\.a > 1\.02\) \{ return -1\.0; \}/);
  assert.equal(search.match(/hidden\(/g).length, 3);
  assert.doesNotMatch(search, /depthAt/);
  // Nor does it ever show the water's own flat blue as something mirrored.
  assert.match(search, /own\.a <= 1\.02/);
});

test("the sun's rays start where the sun is on the screen, and there are none with it behind one", async () => {
  const { sunOnScreen } = await import("../uhd/rays.ts"), { home } = await import("../uhd/golden.ts"), { SUN } = await import("../home/sky.mjs");
  const same = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], look = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, -1, 0];
  assert.deepEqual(sunOnScreen([0, 0, 1], same, look), [0.5, 0.5, 1]);
  assert.equal(sunOnScreen([0, 0, -1], same, look)[2], 0);
  assert.equal(sunOnScreen([3, 0, 1], same, look)[2], 0);
  const left = sunOnScreen([1.3, 0, 1], same, look)[2];
  assert.ok(left > 0 && left < 1, "it fades as it leaves the screen");
  // Home's painted sun is the one of home/sky.mjs.
  const [east, down, north] = home.painted;
  assert.ok(Math.abs(Math.atan2(east, north) - SUN.around) < 1e-9 && Math.abs(-Math.asin(down) - SUN.up) < 1e-9);
});

const browser = (start = {}) => {
  const saved = new Map(Object.entries(start));
  return { saved, getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, String(value)) };
};

test("everybody gets UHD and half the ambient light once, and what they change after that stays", () => {
  // A new player, and one who had UHD and HD off and their own light.
  for (const start of [{}, { "rl.config.runelite.uhd2010plugin": "false", "rl.config.pluginHub.hdplugin": "false", "rl.config.hd.ambientBrightness": "130", "rl.config.hd.drawDistance": "40" }]) {
    const mine = browser(start);
    look.apply(mine);
    assert.equal(mine.getItem("rl.config.runelite.uhd2010plugin"), "true");
    assert.equal(mine.getItem("rl.config.pluginHub.hdplugin"), "true");
    assert.equal(mine.getItem("rl.config.hd.ambientBrightness"), "50");
    assert.equal(mine.getItem("rl.config.runelite.uhd16x2010plugin"), null, "x16 stays off");
    assert.equal(mine.getItem("rl.config.hd.drawDistance"), start["rl.config.hd.drawDistance"] ?? "80");
    for (const key of Object.keys(look.once)) mine.setItem(`rl.config.${key}`, "theirs");
    look.apply(mine);
    for (const key of Object.keys(look.once)) assert.equal(mine.getItem(`rl.config.${key}`), "theirs");
  }
});

test("a player with a settings profile of their own gets it there", () => {
  const mine = browser({ "rl.profiles": JSON.stringify({ active: "1-2", profiles: [] }) });
  look.apply(mine);
  assert.equal(mine.getItem("rl.profile.1-2.runelite.uhd2010plugin"), "true");
  assert.equal(mine.getItem("rl.profile.1-2.hd.ambientBrightness"), "50");
});

test("the UHD switch is on unless a player switched it off, and x16 is off", () => {
  const plugin = (name) => readFileSync(new URL(`../uhd/${name}.ts`, import.meta.url), "utf8");
  assert.match(plugin("Uhd2010Plugin"), /enabledByDefault: true/);
  assert.match(plugin("Uhd16x2010Plugin"), /enabledByDefault: false/);
});
