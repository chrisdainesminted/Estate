import test from "node:test";
import assert from "node:assert/strict";
import look from "../look/look.js";
import { turnOff, turnOn, UHD, X16 } from "../uhd/settings.ts";

const settings = (start) => {
  const saved = new Map(Object.entries(start));
  return { saved, getConfiguration: (group, key) => saved.get(`${group}.${key}`), setConfiguration: (group, key, value) => saved.set(`${group}.${key}`, String(value)), unsetConfiguration: (group, key) => saved.delete(`${group}.${key}`) };
};
const normal = () => Object.fromEntries(Object.entries(look.settings).map(([key, value]) => [key, String(value)]));

test("UHD adds detail, and never loose grass, mist or blur", () => {
  const mine = settings(normal());
  turnOn(mine);
  for (const [key, value] of Object.entries(UHD)) assert.equal(mine.saved.get(`hd.${key}`), value);
  for (const key of ["grass", "groundFog", "depthOfField"]) assert.equal(mine.saved.get(`hd.${key}`), "false");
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
