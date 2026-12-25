/** Gathering and making things on a floor. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const { gear } = require("./Gear.Dungeoneering");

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
module.exports = { bestTool };
