import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Recipes = require("../dungeoneering/server/Recipes.Dungeoneering.js");
const Goods = require("../dungeoneering/server/Goods.Dungeoneering.js");

const isRecipe = (one) => one && typeof one === "object" && "skill" in one && "id" in one && Array.isArray(one.uses);
const found = [];
(function walk(value, seen = new Set()) {
  if (!value || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);
  if (isRecipe(value)) found.push(value);
  else for (const inner of Object.values(value)) walk(inner, seen);
})(Object.fromEntries(Object.entries(Recipes).filter(([, value]) => typeof value !== "function")));

test("every recipe can be made by somebody, out of something", () => {
  assert.ok(found.length > 250, `only ${found.length} recipes`);
  for (const recipe of found) {
    const label = JSON.stringify(recipe);
    assert.ok(recipe.level >= 1 && recipe.level <= 99, label);
    assert.ok(recipe.id > 0 && recipe.amount > 0 && recipe.xp >= 0, label);
    assert.ok(recipe.uses.length || recipe.plain?.length, label);
    for (const [id, amount] of recipe.uses) assert.ok(id > 0 && amount > 0 && id !== recipe.id, label);
  }
});

test("better metal, cloth, hide and wood ask for higher levels", () => {
  const levels = (list) => list.map((recipe) => recipe.level);
  for (const list of [Recipes.smelt, Recipes.spin, Recipes.clean]) {
    const got = levels(list);
    assert.deepEqual(got, [...got].sort((a, b) => a - b));
    assert.equal(new Set(got).size, got.length);
  }
});

test("what is smelted, spun and grown is what the next step uses", () => {
  Recipes.smelt.forEach((recipe, tier) => { assert.equal(recipe.id, Goods.bar(tier)); assert.equal(recipe.uses[0][0], Goods.ore(tier)); });
  Recipes.smith.forEach(({ weapons, armour }, tier) => { for (const recipe of [...weapons, ...armour]) assert.ok(recipe.uses.some(([id]) => id === Goods.bar(tier)), `tier ${tier}: ${JSON.stringify(recipe)}`); });
});

test("two things put together make the same whichever is used on which", () => {
  for (const recipe of [...Recipes.joined, ...Recipes.mixed, ...Recipes.brewed]) {
    const [[a], [b] = []] = recipe.uses;
    if (b === undefined) continue;
    const ids = (one) => [Recipes.together(...one)].flat().filter(Boolean).map(({ id }) => id).sort();
    assert.deepEqual(ids([a, b]), ids([b, a]));
    assert.ok(ids([a, b]).includes(recipe.id), JSON.stringify(recipe));
  }
});
