/** What the world remembers about a dungeoneer: floors done, tokens and bound things. */
const Common = require("./Common.Dungeoneering");

const KEY = "dungeoneering:record";
const FLOORS = 60;
/** Slots for bound gear, and the Dungeoneering level each one after the first asks for. */
const BIND_LEVELS = [1, 20, 50, 90, 120];
const fresh = () => ({ done: [], previous: 0, tokens: 0, bound: [], ammo: null, wearing: null, complexity: 1, bosses: {} });

function recordOf(player) {
  const saved = player.getAttribute(KEY);
  if (saved?.done) return saved;
  const record = { ...fresh(), ...(saved ?? {}) };
  player.setAttribute(KEY, record);
  return record;
}
const level = (player) => Common.level(player, "DUNGEONEERING");
/** The deepest floor a level lets somebody on: a new one every second level. */
const deepest = (player) => Math.min(FLOORS, Math.floor((level(player) + 1) / 2));
const bindSlots = (player) => BIND_LEVELS.filter((needed) => level(player) >= needed).length + (Common.relic(player, "deep-delver") ? 1 : 0);
const attach = (api) => api.persistAttribute(KEY);

module.exports = { FLOORS, BIND_LEVELS, recordOf, level, deepest, bindSlots, attach };
