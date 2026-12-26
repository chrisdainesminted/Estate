/** Making things on a floor: at the furnace, anvil, wheel, altar and obelisk, over a fire, and out of the pack. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Goods = require("./Goods.Dungeoneering");
const Work = require("./Work.Dungeoneering");
const Recipes = require("./Recipes.Dungeoneering");

const { TOOLS } = Goods;
const { TIERS } = Recipes;
const range = (from, amount) => Array.from({ length: amount }, (_, i) => from + i);
const held = (player, recipes) => recipes.filter((recipe) => Work.most(player, recipe));

/** How each kind of work looks; the numbers up to 10,000 are movements both worlds share. */
const swings = (id) => (player) => () => Work.move(player, id);
const LOOKS = {
  smelt: { swing: swings(899), every: 3 }, smith: { swing: swings(898), every: 4 }, spin: { swing: swings(894), every: 3 }, sew: { swing: swings(1249), every: 3 },
  carve: { swing: swings(1248), every: 3 }, join: { swing: () => undefined, every: 2 }, string: { swing: swings(6678), every: 2 }, mix: { swing: swings(363), every: 2 },
  imbue: { swing: (player) => () => { Common.animate(player, 13659); Common.show(player, 2571); }, every: 3 }, staff: { swing: (player) => () => Common.animate(player, 13662), every: 3 },
  infuse: { swing: (player) => () => { Work.move(player, 725); Common.show(player, 1207); }, every: 3 }, top: { swing: () => undefined, every: 1 },
};
const look = (player, name) => ({ swing: LOOKS[name].swing(player), every: LOOKS[name].every });
const offer = (player, recipes, name, words) => { Work.offer(player, recipes, look(player, name), words); return true; };

// ---- things in the start hall ----

function smith(player, floor) {
  const metals = TIERS.filter((tier) => Work.has(player, Goods.bar(tier)));
  if (!metals.length) return Common.message(player, "You need metal bars to smith something.");
  if (!Work.has(player, TOOLS.hammer)) return Common.message(player, "You need a hammer to smith something.");
  Work.pickItem(player, "Which metal?", metals.map(Goods.bar), (bar) => {
    const { weapons, armour } = Recipes.smith[metals.find((tier) => Goods.bar(tier) === bar)];
    const from = (recipes) => offer(player, recipes, "smith");
    // The simpler floors hand out armour instead of having it made.
    if (floor.complexity < 4) return from(weapons);
    Work.ask(player, "What would you like to smith?", [["Weapons, tools and arrowtips", () => from(weapons)], ["Armour", () => from(armour)]]);
  });
}

function imbue(player, option) {
  const { elemental, combat, other } = Recipes.imbue;
  const runes = (recipes) => (Work.has(player, TOOLS.essence, Recipes.ESSENCE_AT_ONCE) ? offer(player, recipes, "imbue") : Common.message(player, `You need at least ${Recipes.ESSENCE_AT_ONCE} rune essence to make runes.`));
  const staffs = () => offer(player, held(player, Recipes.imbueStaff), "staff", { none: "You need a wooden staff to imbue." });
  if (option === "Imbue-Elemental-Runes") return runes(elemental);
  if (option === "Imbue-Combat-Runes") return runes(combat);
  if (option === "Imbue-Other-Runes") return runes(other);
  if (option === "Imbue-Staff") return staffs();
  Work.ask(player, "What would you like to make?", [["Elemental runes", () => runes(elemental)], ["Combat runes", () => runes(combat)], ["Other runes", () => runes(other)], ["Staffs", staffs]]);
}

function obelisk(player, option) {
  if (option === "Renew-points") {
    const { SUMMONING } = Common.core.Skill;
    const skills = player.getSkillManager();
    Work.move(player, 645);
    skills.increaseCurrentLevel(SUMMONING, skills.getMaxLevel(SUMMONING), skills.getMaxLevel(SUMMONING));
    return Common.message(player, "You touch the obelisk, and your summoning points come back.");
  }
  offer(player, held(player, [...Recipes.infuse, ...Recipes.scrolls]), "infuse", { none: "You need a pouch, spirit shards, a charm and something for the familiar to take its shape from." });
}

function fillVials(player) {
  if (!Work.has(player, TOOLS.vial)) return Common.message(player, "You need an empty vial.");
  Work.move(player, 832);
  Work.work(player, { every: 1, step: () => { if (!Work.has(player, TOOLS.vial)) return false; Work.take(player, TOOLS.vial); Work.give(player, TOOLS.water); return Work.has(player, TOOLS.vial); } });
}

/** Points of use by the name on them. Answers whether it was one. */
function useStation(player, floor, name, option) {
  if (name === "Furnace") offer(player, held(player, Recipes.smelt), "smelt", { title: "What would you like to smelt?", none: "You need ore to smelt." });
  else if (name === "Anvil") smith(player, floor);
  else if (name === "Spinning wheel") offer(player, held(player, Recipes.spin), "spin", { title: "What would you like to spin?", none: "You need something to spin." });
  else if (name === "Runecrafting altar") imbue(player, option);
  else if (name === "Summoning obelisk") obelisk(player, option);
  else if (name === "Water trough") fillVials(player);
  else return false;
  return true;
}

// ---- fires and cooking ----

const FIRE = 49940, FIRE_LASTS = [100, 200];
/** The empty ranges of the rooms; ten with wood in them come after each, then ten lit ones. */
const RANGES = [49971, 49992, 50013, 53823], RANGE_LOOKS = 21;
Things.alsoUses(range(FIRE, 10), RANGES.map((first) => range(first, RANGE_LOOKS)));

const tierOfBranch = (id) => TIERS.find((tier) => Goods.branch(tier) === id);
function light(player, floor, branch) {
  const tier = tierOfBranch(branch);
  if (!Work.has(player, TOOLS.tinderbox)) return Common.message(player, "You need a tinderbox to light this.");
  if (!Work.skilled(player, "FIREMAKING", Recipes.at(tier), "burn these branches")) return;
  const spot = player.getLocation().clone();
  if (floor.objectAt(spot)) return Common.message(player, "You can't light a fire here.");
  Work.move(player, 733);
  Common.message(player, "You try to light the branches.");
  Work.work(player, {
    every: 3, swing: () => Work.move(player, 733), still: true,
    step: () => {
      if (!Work.has(player, branch) || floor.objectAt(spot)) return false;
      if (!Common.chance(Math.min(0.95, 0.5 + (Common.levelNow(player, "FIREMAKING") - Recipes.at(tier)) * 0.02))) return true;
      Work.take(player, branch);
      const fire = floor.placeAt(FIRE + tier, spot);
      Work.earn(player, "FIREMAKING", Recipes.FIRE_XP[tier]);
      Common.message(player, "The fire catches and the branches begin to burn.");
      const queue = player.getMovementQueue();
      const step = [[-1, 0], [1, 0], [0, -1], [0, 1]].find(([x, y]) => queue.canWalk(x, y));
      Common.later(1, () => { if (step) queue.walkStep(...step); });
      Common.later(Common.between(...FIRE_LASTS), () => { if (floor.ended) return; floor.remove(fire); floor.drop(TOOLS.ashes, 1, spot); });
      return false;
    },
  });
}

/** A range and how it is: { first, state: 0 empty, 1 with wood, 2 lit, tier }. */
function rangeOf(id) {
  const first = RANGES.find((one) => id >= one && id < one + RANGE_LOOKS);
  if (first === undefined) return null;
  const at = id - first;
  return { first, state: at === 0 ? 0 : at <= 10 ? 1 : 2, tier: at === 0 ? 0 : (at - 1) % 10 };
}

function cook(player, raw, onRange) {
  const { id, burnt, level, xp } = Recipes.COOK.get(raw);
  if (!Work.skilled(player, "COOKING", level, "cook this")) return;
  const start = (amount) => {
    let left = amount;
    Work.work(player, {
      every: 4, first: 2, swing: () => Work.move(player, onRange ? 896 : 897),
      step: () => {
        if (!Work.has(player, raw)) return false;
        const burns = burnt !== null && Common.chance(Math.max(0, (onRange ? 0.4 : 0.5) - (Common.levelNow(player, "COOKING") - level) * 0.015));
        Work.take(player, raw);
        Work.give(player, burns ? burnt : id);
        Common.message(player, burns ? `You accidentally burn the ${Work.nameOf(id).toLowerCase()}.` : `You cook the ${Work.nameOf(id).toLowerCase()}.`);
        if (!burns) Work.earn(player, "COOKING", xp);
        return --left > 0 && Work.has(player, raw);
      },
    });
  };
  const amount = Work.count(player, raw);
  if (amount === 1) return start(1);
  const { CreationMenu } = Common.core;
  player.getPacketSender().sendCreationMenu(new CreationMenu("How many would you like to cook?", [Things.item(id)], { execute: (_, chosen) => start(chosen) }, { maxAmount: amount }));
}

/** Something from the pack used on something in the room. Answers whether that did anything. */
function useOnObject(player, floor, itemId, object, name) {
  const id = Things.idOf(object);
  if (name === "Farming patch" || /^Farming patch/.test(name)) return require("./Gathering.Dungeoneering").plant(player, floor, object, itemId);
  if (name === "Fire") { if (!Recipes.COOK.has(itemId)) return false; cook(player, itemId, false); return true; }
  const stove = rangeOf(id);
  if (stove) {
    if (stove.state === 2 && Recipes.COOK.has(itemId)) { cook(player, itemId, true); return true; }
    const tier = tierOfBranch(itemId);
    if (stove.state === 0 && tier !== undefined) {
      if (!Work.skilled(player, "FIREMAKING", Recipes.at(tier), "burn these branches")) return true;
      Work.move(player, 832);
      Work.take(player, itemId);
      floor.placeAt(stove.first + 1 + tier, object.getLocation(), object.getFace());
      Common.message(player, "You put the branches in the range.");
      return true;
    }
    if (stove.state === 1 && itemId === TOOLS.tinderbox) {
      Work.move(player, 832);
      floor.placeAt(stove.first + 11 + stove.tier, object.getLocation(), object.getFace());
      Work.earn(player, "FIREMAKING", Recipes.FIRE_XP[stove.tier]);
      Common.message(player, "You light the range.");
      return true;
    }
    Common.message(player, ["The range is empty. Put some branches in it first.", "The branches in the range need lighting.", "You can't cook that."][stove.state]);
    return true;
  }
  if (name === "Water trough" && itemId === TOOLS.vial) { fillVials(player); return true; }
  return useStation(player, floor, name, itemId >= 16977 && itemId < 16997 ? "Imbue-Staff" : undefined);
}

// ---- out of the pack ----

const POISONS = Recipes.TIERS.slice(0, 3).map((strength) => Recipes.potion("poison", strength));
/** The poisoned sort of a weapon, or none: daggers and spears have three each, two numbers apart. */
function poisoned(id, strength) {
  for (const first of [16757, 17063]) if (id >= first && id < first + 88 && (id - first) % 8 === 0) return id + 2 * (strength + 1);
  return null;
}

function useOnItem(player, floor, used, on) {
  const [a, b] = [used, on];
  const other = (tool) => (a === tool ? b : b === tool ? a : null);
  const poison = POISONS.findIndex((id) => id === a || id === b);
  if (poison >= 0) {
    const weapon = a === POISONS[poison] ? b : a, better = poisoned(weapon, poison);
    if (better === null) return false;
    Work.take(player, POISONS[poison]);
    Work.take(player, weapon);
    Work.give(player, better);
    Work.give(player, TOOLS.vial);
    Common.message(player, "You coat the weapon in poison.");
    return true;
  }
  const branch = other(TOOLS.tinderbox);
  if (branch !== null && tierOfBranch(branch) !== undefined) { light(player, floor, branch); return true; }
  const wood = other(TOOLS.knife);
  if (wood !== null && tierOfBranch(wood) !== undefined) return offer(player, Recipes.carve[tierOfBranch(wood)], "carve");
  const cloth = other(TOOLS.needle);
  if (cloth !== null) {
    for (const [from, lists] of [[Goods.cloth, Recipes.sew], [Goods.hide, Recipes.stitch]]) {
      const tier = TIERS.find((one) => from(one) === cloth);
      if (tier !== undefined) return offer(player, lists[tier], "sew");
    }
  }
  const recipe = Recipes.together(a, b);
  if (!recipe) return false;
  const name = recipe.skill === "HERBLORE" ? "mix" : recipe.skill === "COOKING" ? "top" : recipe.loose ? "join" : "string";
  if (Work.most(player, recipe) <= 1) Work.make(player, recipe, 1, look(player, name));
  else offer(player, [recipe], name, { title: "How many would you like to make?" });
  return true;
}

function cleanHerb(player, id, slot) {
  const recipe = Recipes.clean.find((one) => one.uses[0][0] === id);
  if (!recipe) return false;
  if (!Work.skilled(player, "HERBLORE", recipe.level, "clean this herb")) return true;
  player.getInventory().deleteAtSlot(slot, 1);
  Work.give(player, recipe.id);
  Work.earn(player, "HERBLORE", recipe.xp);
  return true;
}

module.exports = { useStation, useOnObject, useOnItem, cleanHerb, light };
