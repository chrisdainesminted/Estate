/**
 * The Eternal spots around home's pool: one click trains a skill until the player does something else. They give
 * about half the experience an hour of training the normal way at that level, and never an item.
 */
const path = require("path");
const { ETERNAL } = require("./Islands.Home");

/** Ticks between two gains, and how many of them fit in an hour. */
const CYCLE = 5, AN_HOUR = 6000 / CYCLE, SHARE = 0.5;
const tool = (name, animation, level = 1) => ({ name, animation, level });
const RODS = ["Fishing rod", "Fly fishing rod", "Oily fishing rod", "Barbarian rod"].map((name) => tool(name, 622));
/** What the game's own skill counts as its tools, best first. */
const fromSkill = (file, list, animationOf) => () => require(path.join(__dirname, "../../skills", file))[list].map((entry) => ({ id: entry.id, level: entry.requiredLevel, animation: animationOf(entry) }));

/**
 * What one can train: the skill, what the player is told, the tools (the first they have counts; none are needed
 * without a list), and about how much experience an hour of the normal way gives from a level on, before the
 * server's own rates.
 */
const WORK = {
  Chop: { skill: "WOODCUTTING", says: "You swing your axe at the tree.", needs: "an axe that you can use", tools: fromSkill("Woodcutting.plugin", "AXES_BEST_FIRST", (axe) => axe.animationId), hour: [[1, 8000], [15, 20000], [30, 38000], [45, 50000], [60, 60000], [75, 70000], [90, 80000]] },
  Mine: { skill: "MINING", says: "You swing your pickaxe at the rock.", needs: "a pickaxe that you can use", tools: fromSkill("Mining.plugin", "PICKAXES_DESC", (pickaxe) => pickaxe.animation.getId()), hour: [[1, 8000], [15, 20000], [30, 32000], [45, 42000], [60, 50000], [75, 60000], [90, 70000]] },
  Fish: {
    skill: "FISHING", says: "You start to fish.", needs: "a net, rod, harpoon or lobster pot",
    tools: [tool("Dragon harpoon", 618, 61), tool("Harpoon", 618, 35), tool("Barb-tail harpoon", 618, 35), tool("Lobster pot", 619, 40), ...RODS, tool("Big fishing net", 620, 16), tool("Small fishing net", 621)],
    hour: [[1, 6000], [20, 20000], [40, 32000], [58, 42000], [76, 50000], [90, 60000]],
  },
  Cook: { skill: "COOKING", says: "You start to cook over the flame.", animation: 897, hour: [[1, 20000], [20, 60000], [40, 100000], [60, 140000], [80, 190000], [90, 220000]] },
  Burn: { skill: "FIREMAKING", says: "You start to feed the flame.", needs: "a tinderbox", tools: [tool("Tinderbox", 733)], hour: [[1, 30000], [15, 60000], [30, 100000], [45, 140000], [60, 190000], [75, 240000], [90, 280000]] },
  Smith: { skill: "SMITHING", says: "You start to hammer on the anvil.", needs: "a hammer", tools: [tool("Hammer", 898), tool("Imcando hammer", 898)], hour: [[1, 12000], [15, 25000], [30, 45000], [50, 70000], [70, 100000], [85, 130000]] },
  Craft: { skill: "CRAFTING", says: "You start to work at the bench.", needs: "a needle or a chisel", tools: [tool("Needle", 1249), tool("Chisel", 886)], hour: [[1, 12000], [20, 45000], [40, 85000], [60, 120000], [80, 160000]] },
  "Craft-runes": { skill: "RUNECRAFTING", says: "You start to draw runes out of the rift.", animation: 791, hour: [[1, 6000], [14, 10000], [27, 17000], [44, 25000], [65, 35000], [77, 42000], [90, 50000]] },
  "Steal-from": { skill: "THIEVING", says: "You start to help yourself.", animation: 832, hour: [[1, 10000], [25, 35000], [45, 60000], [65, 90000], [85, 120000]] },
};

/** What one gain is worth at a level, before the server's own rates. */
function gain(work, level) {
  const [, hour] = work.hour.findLast(([from]) => level >= from);
  return (hour * SHARE) / AN_HOUR;
}

let api, core, idOf;
/** player -> what they're doing. */
const sessions = new Map();

const levelOf = (player, work) => player.getSkillManager().getMaxLevel(core.Skill[work.skill]);
const has = (player, id) => player.getInventory().contains(id) || Boolean(player.getEquipment().getItems().some((item) => item?.getId() === id));
/** The movement a player works with, or null without the right tool. In the pack, worn, or kept by their pet: all count. */
function animationOf(player, work) {
  if (!work.tools) return work.animation;
  if (typeof work.tools === "function") work.tools = work.tools();
  for (const each of work.tools) each.id ??= idOf(each.name);
  return work.tools.find(({ id, level }) => id > 0 && level <= levelOf(player, work) && has(player, id))?.animation ?? null;
}

function stop(player, still = true) {
  if (!sessions.delete(player)) return;
  if (still) player.performAnimation(core.Animation.DEFAULT_RESET_ANIMATION);
}
function start(player, object, option) {
  const work = WORK[option];
  if (!work) return;
  stop(player, false);
  const animation = animationOf(player, work);
  if (animation === null) return void player.sendMessage(`You need ${work.needs}. Your pack, your hands and your pet all count.`);
  sessions.set(player, { work, object, ticks: 0 });
  player.performAnimation(new core.Animation(animation));
  api.emitCustomEvent("relics2010:did", { player, kind: "eternal", id: option });
  player.sendMessage(`${work.says} You'll go on until you do something else.`);
}
function step() {
  for (const [player, session] of sessions) {
    if (!player.isRegistered() || player.getHitpoints() <= 0) { sessions.delete(player); continue; }
    const moves = player.getMovementQueue();
    if (moves.size() > 0 || moves.isMovings?.() || !session.object.isWithinInteractionDistance(player.getLocation())) { stop(player); continue; }
    if (++session.ticks % CYCLE) continue;
    const animation = animationOf(player, session.work);
    if (animation === null) { stop(player); player.sendMessage(`You need ${session.work.needs}.`); continue; }
    player.performAnimation(new core.Animation(animation));
    player.getSkillManager().addExperiences(core.Skill[session.work.skill], gain(session.work, levelOf(player, session.work)));
  }
}

/** Whether this was a click on one of the spots, which it then answers. */
function click({ player, object, clickType }) {
  const spot = ETERNAL.find(({ id }) => id === object.getId());
  if (!spot) return false;
  start(player, object, spot.options[clickType - 1]);
  return true;
}

function attach(given, itemCalled) {
  [api, core, idOf] = [given, given.core, itemCalled];
  api.onServerStartup(() => core.TaskManager.submit(new (class extends core.Task {
    constructor() { super(1, null, false); }
    execute() { step(); }
  })()));
  api.onPlayerDisconnect(({ player }) => sessions.delete(player));
  // Whatever else a player starts ends it, and shows its own movement.
  for (const event of ["player:interaction-cleared", "player:emote"]) api.onCustomEvent(event, ({ player }) => stop(player, false));
}

module.exports = { attach, click, gain, WORK, CYCLE, AN_HOUR, sessions };
