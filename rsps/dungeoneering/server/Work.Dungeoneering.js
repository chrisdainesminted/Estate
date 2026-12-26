/** Working at something on a floor: the loop behind every skill, what is in the pack, and the window that asks what to make. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const { gear } = require("./Gear.Dungeoneering");
const { floorOf } = require("./Floor.Dungeoneering");

const jobs = new WeakMap();
function stop(player) {
  const job = jobs.get(player);
  if (!job) return;
  jobs.delete(player);
  job.over = true;
  if (job.still) player.performAnimation(new Common.core.Animation(-1));
}

/**
 * Has a player work at something where they stand: `swing` as each go starts, `step` as it ends,
 * `every` ticks later. Ends once `step` answers false, or the player walks off or does something else.
 */
function work(player, { every, first = every, swing, step, still = false }) {
  stop(player);
  const floor = floorOf(player), from = player.getLocation().clone();
  const job = { over: false, ticks: 0, still };
  jobs.set(player, job);
  swing?.();
  Common.everyTick(() => {
    if (job.over) return false;
    if (floor.ended || floorOf(player) !== floor || player.getHitpoints() <= 0 || !player.getLocation().equals(from)) { stop(player); return false; }
    if (++job.ticks < first || (job.ticks - first) % every) return true;
    if (step() === false) { job.over = true; if (jobs.get(player) === job) stop(player); return false; }
    swing?.();
    return true;
  });
}

/** A movement the old body and the new one share, by its number in either. */
const move = (player, id) => player.performAnimation(new Common.core.Animation(id));

const count = (player, id) => player.getInventory().getAmount(Things.item(id));
const has = (player, id, amount = 1) => count(player, id) >= amount;
const take = (player, id, amount = 1) => player.getInventory().delete(Things.item(id), amount);
const nameOf = (id) => Common.core.CacheDefinitions.getItem(Things.item(id)).name;
/** Puts something in the pack, or at the player's feet when it doesn't fit. */
function give(player, id, amount = 1) {
  const inventory = player.getInventory(), item = Common.newItem(id, amount);
  const stacks = item.getDefinition().isStackable();
  const fits = stacks ? (inventory.getFreeSlots() || inventory.contains(item.getId()) ? amount : 0) : Math.min(amount, inventory.getFreeSlots());
  if (fits) inventory.addItem(Common.newItem(id, fits));
  if (fits < amount) floorOf(player)?.drop(id, amount - fits, player.getLocation());
  return fits > 0;
}
function earn(player, skill, amount) {
  if (!amount) return;
  Common.xp(player, skill, amount);
  const deeds = floorOf(player)?.deeds.get(player);
  if (deeds) deeds.skilling += amount;
}

const SKILL_NAMES = { RUNECRAFTING: "Runecrafting" };
const skillName = (skill) => SKILL_NAMES[skill] ?? Common.capital(skill.toLowerCase());
const an = (word) => `${/^(?!uni)[aeiou]/i.test(word) ? "an" : "a"} ${word}`;
/** Whether a player's level is high enough; tells them when it isn't. */
function skilled(player, skill, level, what) {
  if (Common.levelNow(player, skill) >= level) return true;
  Common.message(player, `You need ${an(skillName(skill))} level of ${level} to ${what}.`);
  return false;
}

/** What swinging each kind of pickaxe and hatchet looks like, from novite to primal. */
const SWING = { pickaxe: 13074, hatchet: 13118 };
const PLAIN_TOOLS = { hammer: 17883, tinderbox: 17678 };
/** The best tool of a kind that a player has with them and can use: { id, tier, anim }. */
function bestTool(player, kind) {
  const carried = [...player.getInventory().getValidItems(), ...player.getEquipment().getValidItems()];
  if (PLAIN_TOOLS[kind]) return carried.some((item) => item.getId() === Things.item(PLAIN_TOOLS[kind])) ? { id: PLAIN_TOOLS[kind], tier: 0 } : null;
  const skill = kind === "pickaxe" ? "MINING" : "WOODCUTTING";
  let best = null;
  for (const item of carried) {
    const found = gear(item.getDefinition().getName() ?? "");
    if (found?.kind !== kind || found.tier === null) continue;
    if (Common.level(player, skill) < Object.values(found.needs)[0]) continue;
    if (!best || found.tier > best.tier) best = { id: Things.oldItem(item.getId()), tier: found.tier, anim: SWING[kind] + found.tier };
  }
  return best;
}

// ---- making things ----

/** The most a pack can make of a recipe. */
function most(player, recipe) {
  if (recipe.plain) return recipe.plain.reduce((sum, id) => sum + count(player, id), 0);
  return Math.min(...recipe.uses.map(([id, amount]) => {
    const here = count(player, id);
    return recipe.loose ? Math.ceil(here / amount) : Math.floor(here / amount);
  }));
}

/** Makes one lot. Answers false when it can't. */
function makeOne(player, recipe) {
  if (!most(player, recipe)) return false;
  if (recipe.plain) take(player, recipe.plain.find((id) => has(player, id)));
  const part = recipe.loose ? Math.min(1, ...recipe.uses.map(([id, amount]) => count(player, id) / amount)) : 1;
  for (const [id, amount] of recipe.uses) take(player, id, Math.round(amount * part));
  give(player, recipe.id, Math.round(recipe.amount * part) * (recipe.more?.(Common.levelNow(player, recipe.skill)) ?? 1));
  earn(player, recipe.skill, recipe.xp * part);
  if (recipe.also) earn(player, recipe.also, recipe.xp * part);
  return true;
}

/** Starts making `amount` of a recipe, once the player can. `look`: { swing, every }. */
function make(player, recipe, amount, { swing, every = 3 }) {
  if (!skilled(player, recipe.skill, recipe.level, `make ${/s$/.test(nameOf(recipe.id)) ? "these" : "this"}`)) return;
  if (recipe.tool && !has(player, recipe.tool)) return Common.message(player, `You need ${an(nameOf(recipe.tool).toLowerCase())} to make this.`);
  if (!most(player, recipe)) {
    const [id, needed] = recipe.uses.find(([id, needed]) => !has(player, id, needed)) ?? [];
    return Common.message(player, id ? `You need ${needed} x ${nameOf(id).toLowerCase()} to make this.` : "You don't have what you need to make this.");
  }
  let left = Math.min(amount, most(player, recipe));
  work(player, { every, first: Math.min(every, 2), swing, step: () => makeOne(player, recipe) && --left > 0 && most(player, recipe) > 0 });
}

const MOST_CHOICES = 18;
/** Asks which of some recipes to make, and how many. */
function offer(player, recipes, look, { title = "What would you like to make?", none = "You don't have anything to make here." } = {}) {
  const list = recipes.slice(0, MOST_CHOICES);
  if (!list.length) return Common.message(player, none);
  const byItem = new Map(list.map((recipe) => [Things.item(recipe.id), recipe]));
  const { CreationMenu } = Common.core;
  player.getPacketSender().sendCreationMenu(new CreationMenu(title, [...byItem.keys()], { execute: (id, amount) => { const recipe = byItem.get(id); if (recipe && floorOf(player)) make(player, recipe, amount, look); } }, { maxAmount: Math.max(1, ...list.map((recipe) => most(player, recipe))) }));
}
/** Asks to pick one item out of some, with no amount. */
function pickItem(player, title, ids, chosen) {
  if (ids.length === 1) return chosen(ids[0]);
  const { CreationMenu } = Common.core;
  player.getPacketSender().sendCreationMenu(new CreationMenu(title, ids.map(Things.item), { execute: (id) => { if (floorOf(player)) chosen(Things.oldItem(id)); } }, { maxAmount: 1 }));
}
/** Asks a question with a few answers: [text, action] each. */
function ask(player, title, answers) {
  Common.api.sendMultiChatboxPrompt(player, title, ...answers.flatMap(([text, action]) => [text, () => { player.getPacketSender().sendInterfaceRemoval(); action?.(); }]));
}

const attach = (api) => api.onCustomEvent("player:interaction-cleared", ({ player }) => stop(player));

module.exports = { work, stop, move, count, has, take, give, earn, nameOf, an, skilled, bestTool, most, make, makeOne, offer, pickItem, ask, attach };
