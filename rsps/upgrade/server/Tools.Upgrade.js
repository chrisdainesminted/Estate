/**
 * What a level does for a pickaxe, an axe or a harpoon: it tries for an ore, a log or a fish 5% more often with each. The chance of a
 * try and its XP stay as they are. It goes by the tool the game itself picks, wielded or carried.
 */
const path = require("path");
const Rules = require("./Rules.Upgrade");
const Levels = require("./Levels.Upgrade");
const { quicker } = require("../prestige/Boons.Prestige");

const fishing = () => require(path.join(__dirname, "../../skills/Fishing.plugin"));
/** How many times as fast somebody works with a tool that has one of these numbers: 1 for a plain one. */
function speed(player, ids) {
  const levels = [player.getEquipment(), player.getInventory()].flatMap(Levels.held).filter((item) => ids.includes(item.getId()) && Rules.isTool(Levels.kindOf(item.getId()) ?? {})).map(Levels.levelOf);
  return Rules.speedOf(Math.max(0, ...levels));
}

function register(api, roll) {
  const { Skill } = api.core;
  const faster = (request, ids) => { const times = speed(request.player, ids); if (times > 1) request.ticks = quicker(request.ticks, times, roll); };
  // These pickaxes need 3 ticks for a try and now and then 2: with a level it is 2 more often. All mining asks for the pickaxe this way.
  api.onCustomEvent("mining:pickaxe-row", (request) => {
    const { id, attemptIntervalTicks: ticks, fastRollChance: chance = 0 } = request.pickaxe, times = speed(request.player, [id]);
    if (times > 1) request.pickaxe = { ...request.pickaxe, fastRollChance: Rules.sooner(ticks, chance, times) };
  });
  const harpoon = (request, tool) => faster(request, fishing().findTool(request.player, tool)?.ids ?? []);
  api.onCustomEvent("fishing:interval", (request) => harpoon(request, request.tool));
  // Trees, and two minigames that keep their own time.
  api.onCustomEvent("skills:action-interval", (request) => {
    if (request.skill === Skill.WOODCUTTING) {
      const query = { player: request.player, axe: null };
      api.emitCustomEvent("woodcutting:axe", query);
      if (query.axe) faster(request, [query.axe.id]);
    } else if (request.skill === Skill.FISHING) harpoon(request, fishing().TOOLS.HARPOON);
  });
}

module.exports = { register };
