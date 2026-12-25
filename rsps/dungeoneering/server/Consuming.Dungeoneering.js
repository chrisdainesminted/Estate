/** Eating, drinking, burying and casting with what a floor gives. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Goods = require("./Goods.Dungeoneering");
const Work = require("./Work.Dungeoneering");
const Recipes = require("./Recipes.Dungeoneering");
const { floorOf } = require("./Floor.Dungeoneering");

const EAT = 829, DELAY = 3;

function eat(player, id, slot) {
  const heals = Recipes.HEALS.get(id);
  if (heals === undefined) return false;
  const { TimerKey } = Common.core, timers = player.getTimers();
  if (timers.has(TimerKey.FOOD) || timers.has(TimerKey.STUN)) return true;
  timers.extendOrRegister(TimerKey.FOOD, DELAY);
  player.getCombat().delayAttack(DELAY);
  Work.stop(player);
  Work.move(player, EAT);
  player.getInventory().deleteAtSlot(slot, 1);
  Common.message(player, `You eat the ${Work.nameOf(id).toLowerCase()}.`);
  const before = player.getHitpoints();
  player.heal(heals);
  const deeds = floorOf(player)?.deeds.get(player);
  if (deeds) deeds.healed += Math.max(0, player.getHitpoints() - before);
  return true;
}

/** What a potion does at each strength: [flat, share of the level]. */
const COMBAT = [[4, 0.1], [5, 0.14], [6, 0.2]], RESTORE = [[5, 0.12], [7, 0.17], [10, 0.24]], WORK = [[3, 0.02], [4, 0.04], [6, 0.06]];
/** How long a cure keeps poison off, in seconds. */
const CURE = [300, 600, 1200];
const RAISES = {
  magic: ["MAGIC"], ranged: ["RANGED"], melee: ["ATTACK", "STRENGTH"], defence: ["DEFENCE"], gatherer: ["WOODCUTTING", "MINING", "FISHING"],
  artisan: ["SMITHING", "CRAFTING", "FLETCHING", "CONSTRUCTION", "FIREMAKING"], naturalist: ["COOKING", "FARMING", "HERBLORE", "RUNECRAFTING"], survivalist: ["AGILITY", "HUNTER", "THIEVING", "SLAYER"],
};
const POINTS = new Set(["HITPOINTS", "PRAYER", "SUMMONING"]);
const potions = new Map(Object.keys(Recipes.BREWS).flatMap((kind) => [0, 1, 2].map((strength) => [Recipes.potion(kind, strength), { kind, strength }])));
for (const strength of [0, 1, 2]) potions.delete(Recipes.potion("poison", strength)); // goes on a weapon instead
potions.set(17566, { kind: "cure", strength: 0 });

function drink(player, id, slot) {
  const found = potions.get(id);
  if (!found) return false;
  const { TimerKey, Skill } = Common.core, timers = player.getTimers(), skills = player.getSkillManager();
  if (timers.has(TimerKey.POTION) || timers.has(TimerKey.STUN)) return true;
  timers.extendOrRegister(TimerKey.POTION, DELAY);
  Work.stop(player);
  Work.move(player, EAT);
  player.getInventory().deleteAtSlot(slot, 1);
  player.getInventory().addItem(Common.newItem(Goods.TOOLS.vial));
  Common.message(player, `You drink the ${Work.nameOf(id).toLowerCase()}.`);
  const { kind, strength } = found;
  const back = ([flat, share], skill) => skills.increaseCurrentLevel(skill, flat + Math.floor(skills.getMaxLevel(skill) * share), skills.getMaxLevel(skill));
  if (RAISES[kind]) {
    const [flat, share] = (["magic", "ranged", "melee", "defence"].includes(kind) ? COMBAT : WORK)[strength];
    for (const name of RAISES[kind]) {
      const skill = Skill[name], most = skills.getMaxLevel(skill), by = flat + Math.floor(most * share);
      if (skills.getCurrentLevel(skill) < most + by) skills.increaseCurrentLevel(skill, by, most + by);
    }
  } else if (kind === "restore") { for (const [name, skill] of Object.entries(Skill)) if (typeof skill?.getIndex === "function" && !POINTS.has(name)) back(RESTORE[strength], skill); }
  else if (kind === "rejuvenation") { back(RESTORE[strength], Skill.PRAYER); back(RESTORE[strength], Skill.SUMMONING); }
  else if (kind === "cure") {
    player.setPoisonDamage(0);
    const immunity = player.getCombat().getPoisonImmunityTimer();
    if (immunity.secondsRemaining() < CURE[strength]) immunity.start(CURE[strength]);
  }
  return true;
}

function bury(player, id, slot) {
  const xp = Recipes.BONE_XP.get(id);
  if (xp === undefined) return false;
  const { TimerKey } = Common.core, timers = player.getTimers();
  if (timers.has(TimerKey.FOOD)) return true;
  timers.extendOrRegister(TimerKey.FOOD, 2);
  Work.stop(player);
  Work.move(player, 827);
  Common.message(player, "You dig a hole in the ground...");
  player.getInventory().deleteAtSlot(slot, 1);
  Common.later(1, () => { Common.message(player, "You bury the bones."); Work.earn(player, "PRAYER", xp); });
  return true;
}

/** Spells ask for the world's own runes; a dungeon's stand in for them, and its staffs give one kind for nothing. */
const RUNES = { 556: "air", 555: "water", 557: "earth", 554: "fire", 558: "mind", 562: "chaos", 560: "death", 565: "blood", 559: "body", 564: "cosmic", 9075: "astral", 561: "nature", 563: "law", 566: "soul" };
const HAND = 3;
function gives(player, element) {
  const id = Things.oldItem(player.getEquipment().getItems()[HAND]?.getId() ?? -1);
  return id === Goods.STAFFS[element] || id === Goods.EMPOWERED[element];
}
const runeSource = {
  check: (player, missing) => !!floorOf(player) && missing.every((item) => { const rune = RUNES[item.getId()]; return rune && (gives(player, rune) || Work.has(player, Goods.RUNES[rune], item.getAmount())); }),
  consume: (player, missing) => { for (const item of missing) { const rune = RUNES[item.getId()]; if (!gives(player, rune)) Work.take(player, Goods.RUNES[rune], item.getAmount()); } },
};

/** Poisoned daggers and spears poison one time in four; the numbers are five for each point of the first hit. */
const POISON = [20, 25, 30];
function poisonWith(player, target) {
  const id = Things.oldItem(player.getEquipment().getItems()[HAND]?.getId() ?? -1);
  for (const first of [16757, 17063]) {
    const strength = ((id - first) % 8) / 2 - 1;
    if (id >= first && id < first + 88 && strength >= 0 && Common.oneIn(4)) return Common.core.CombatFactory.poisonEntity(target, POISON[strength]);
  }
}

const attach = (api) => {
  api.registerSpellRuneSource(runeSource);
  api.onPlayerDealtDamage(({ player, target }) => { if (target?.dungeonFloor) poisonWith(player, target); });
};

module.exports = { eat, drink, bury, attach };
