import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { gear, storeStats, plain, TIER_LEVELS } = require("../dungeoneering/server/Gear.Dungeoneering.js");
const { SPECIES, SLAYER, speciesOf, SPELLS, MASTYX } = require("../dungeoneering/server/Monsters.Dungeoneering.js");
const { THEMES } = require("../dungeoneering/server/Rooms.Dungeoneering.js");

test("gear is read from its name", () => {
  const rapier = gear("Primal rapier");
  assert.equal(rapier.tier, TIER_LEVELS.length - 1);
  assert.deepEqual(rapier.needs, { ATTACK: 99 });
  assert.equal(rapier.weapon, "SWORD");
  assert.equal(gear("Novite platebody").needs.DEFENCE, TIER_LEVELS[0]);
  assert.equal(gear("Raw heim crab"), null);
});

test("better metal gives better numbers", () => {
  const strength = (name) => Object.values(storeStats(gear(name))).reduce((sum, value) => sum + value, 0);
  assert.ok(strength("Primal platebody") > strength("Promethium platebody"));
  assert.ok(strength("Promethium platebody") > strength("Novite platebody"));
});

test("a bound item counts as the item itself", () => {
  assert.equal(plain("Primal rapier (b)"), plain("Primal rapier"));
});

test("every theme has close fighters, archers and mages of its own", () => {
  for (const theme of THEMES.keys()) {
    const here = Object.values(SPECIES).filter((species) => species.themes.includes(theme));
    for (const style of ["ranged", "magic"]) assert.ok(here.some((species) => species.style === style), `${style} in theme ${theme}`);
    assert.ok(here.filter((species) => !species.style).length >= 5);
  }
});

test("no monster belongs to two species", () => {
  const all = [...Object.values(SPECIES), ...Object.values(SLAYER)].flatMap((species) => species.ids);
  assert.equal(new Set(all).size, all.length);
  for (const id of all) assert.equal(speciesOf.get(id).anims.length, 3);
});

test("spells and hunted creatures are complete", () => {
  assert.equal(SPELLS.length, 16);
  assert.equal(MASTYX.length, 10);
  assert.equal(MASTYX[9].hide, 17442);
});

test("every pouch holds a familiar of its own, and every scroll belongs to one", () => {
  const Familiars = require("../dungeoneering/server/Familiars.Dungeoneering.js");
  const Recipes = require("../dungeoneering/server/Recipes.Dungeoneering.js");
  assert.equal(Familiars.BY_POUCH.size, 60);
  assert.equal(Familiars.BY_SCROLL.size, 60);
  assert.deepEqual(Recipes.infuse.map(({ id }) => id).sort(), [...Familiars.BY_POUCH.keys()].sort());
  assert.deepEqual(Recipes.scrolls.map(({ id }) => id).sort(), [...Familiars.BY_SCROLL.keys()].sort());
  for (const { id, uses } of Recipes.scrolls) assert.deepEqual(Familiars.BY_SCROLL.get(id), Familiars.BY_POUCH.get(uses[0][0]));
  for (const [pouch, { name, tier }] of Familiars.BY_POUCH) assert.equal(Familiars.levelFor(name, tier), Recipes.infuse.find(({ id }) => id === pouch).level);
  const numbers = Object.values(Familiars.KINDS).flatMap(({ first }) => Recipes.TIERS.map((tier) => first + 2 * tier));
  assert.equal(new Set(numbers).size, 60);
});

test("familiars that fight have a blow for their scroll, and the others something else", () => {
  const { KINDS, BLOWS, POWERS } = require("../dungeoneering/server/Familiars.Dungeoneering.js");
  for (const [name, { fights }] of Object.entries(KINDS)) assert.ok(fights ? BLOWS[name] && !POWERS[name] : POWERS[name] && !BLOWS[name], name);
});

test("deeper floors are harder, up to the party's own level", () => {
  const { Floor, depth } = require("../dungeoneering/server/Floor.Dungeoneering.js");
  assert.equal(depth(1), 0.7);
  assert.equal(depth(60), 1);
  const floor = Object.assign(Object.create(Floor.prototype), { combat: [100, 120], plan: { floor: 1 }, builtFor: 1 });
  assert.equal(Math.round(floor.averageCombat), 77);
  assert.equal(floor.totalCombat, floor.averageCombat);
});

test("what complexity and difficulty take off", () => {
  const { shares } = require("../dungeoneering/server/Rewards.Dungeoneering.js");
  const run = (given) => shares({ size: "small", complexity: 6, team: 5, opened: 9, critical: 6, all: 14, killed: 1, guardians: 1, deaths: 0, ...given });
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((complexity) => run({ complexity }).complexity), [-0.5, -0.45, -0.4, -0.35, -0.3, 0]);
  assert.equal(run({}).team, 0.19);
  assert.equal(Math.round(run({ builtFor: 3 }).team * 1000), Math.round((0.095 - 0.2) * 1000));
  assert.equal(run({ team: 1 }).team, 0);
});
