/** What players do that everybody may see on the website: { at, name, icon, side, text }. The side is "skill" or "boss", which gives its colour. */
const KILLS = new Set([1, 100, 500, 1000, 2500, 5000]), HARD = 50, TOP = 99;
const TIMES = ["", "for the first time", "a second time", "a third and last time"];

function register(api, { shown, tell }) {
  const say = (player, side, text) => { if (shown(player)) tell(player, side, text); };
  const levels = new WeakMap();
  const now = (player) => api.core.Skill.values().map((skill) => player.getSkillManager().getMaxLevel(skill));
  api.onPlayerLogin(({ player }) => { levels.set(player, now(player)); });
  api.onPlayerLevelUp(({ player }) => {
    const before = levels.get(player), after = now(player);
    levels.set(player, after);
    if (!before) return;
    if (after.every((level) => level >= TOP) && before.some((level) => level < TOP)) return say(player, "skill", "reached 99 in every skill");
    api.core.Skill.values().forEach((skill, i) => { if (after[i] >= TOP && before[i] < TOP) say(player, "skill", `reached 99 ${skill.getName() === "Runecrafting" ? "Runecraft" : skill.getName()}`); });
  });
  api.onCustomEvent("prestige2010:done", ({ player, rank }) => { levels.set(player, now(player)); say(player, "skill", `prestiged ${TIMES[rank] ?? ""}`); });
  // The count goes up while the others hear of the kill, so it's read after them.
  api.onCustomEvent("prestige2010:killed", ({ player, boss }) => queueMicrotask(() => {
    const times = player.getAttribute("relics2010:progress")?.counts?.[`boss name=${boss}`];
    if (boss && KILLS.has(times)) say(player, "boss", times === 1 ? `beat ${boss} for the first time` : `beat ${boss} ${times.toLocaleString("en-US")} times`);
  }));
  api.onCustomEvent("relics2010:finished", ({ player, done }) => { for (const one of done) if (one.points >= HARD && one.kind !== "level" && one.kind !== "all") say(player, one.group === "Skilling" ? "skill" : "boss", `finished the achievement ${one.name}`); });
}
module.exports = { register };
