/** What the website shows of a player's save, and the lists it puts them in. Nothing here touches the game, so it can be tested alone. */
const Icons = require("../icons/List.Icons");
const Progress = require("../relics/Progress.Relics");
const Tree = require("../relics/Tree.Relics");
const { modeOf, rateOf, PRESTIGE } = require("../modes/Choices.Modes");
const { BOSSES } = require("../worldboss/Rules.WorldBoss");

const HOUR = 3_600_000, BOSS = "boss name=";
const RAIDS = ["Chambers of Xeric", "Theatre of Blood", "Tombs of Amascut", "The Gauntlet", "The Corrupted Gauntlet"];
/** The pictures in `icons/art`, by icon. */
const COLOURS = { easy: "blue", normal: "red", hard: "gold" };
const PICTURES = {
  veteran: (step) => `veteran-${step === 2 ? "gold" : "silver"}`, prestige: (step, rate) => `prestige-${step}-${COLOURS[rate] ?? "red"}`,
  bosses: () => "boss-slayer", achievements: () => "achiever",
};
const sum = (list) => list.reduce((all, one) => all + one, 0);
const raidOf = (boss) => RAIDS.find((raid) => boss === raid || boss.startsWith(`${raid}:`));

function iconOf(choice, amounts, rate) {
  const icon = Icons.shownOf(choice, amounts);
  return icon ? PICTURES[icon.key](Icons.stepOf(icon, amounts), rate) : null;
}
/** One player out of a save, or null for who isn't shown: staff, and accounts that never chose how to play. */
function playerOf(key, save) {
  const has = save?.attributes ?? {}, rate = has["modes2010:rate"], skills = save?.skills;
  if (key.includes(":") || save.unmade || (save.rights?.id ?? 0) > 0 || !rateOf(rate) || !skills?.maxLevel) return null;
  const progress = has["relics2010:progress"] ?? {}, counts = progress.counts ?? {}, done = progress.done ?? [];
  const bosses = Object.fromEntries(Object.entries(counts).filter(([what]) => what.startsWith(BOSS)).map(([what, times]) => [what.slice(BOSS.length), times]));
  const world = Object.fromEntries(BOSSES.map((boss) => [boss.name, has[boss.key === "solgrim" ? "worldboss2010:kills" : `worldboss2010:kills-${boss.key}`] ?? 0]));
  const points = Progress.pointsOf({ counts, done }), chosen = has["relics2010:chosen"] ?? {};
  const hours = Math.floor((has["account-summary:play-time"] ?? 0) / HOUR), prestige = has[PRESTIGE] ?? 0;
  return {
    key, name: save.displayName || key, mode: modeOf(has["ironman:mode"]) ? has["ironman:mode"] : "none", rate, prestige, hours,
    levels: skills.maxLevel, xp: skills.experience.map(Math.floor), total: sum(skills.maxLevel), allXp: sum(skills.experience.map(Math.floor)),
    kills: counts.boss ?? 0, bosses, raids: sum(Object.entries(bosses).filter(([boss]) => raidOf(boss)).map(([, times]) => times)), world, worldKills: sum(Object.values(world)),
    achievements: done.length, points, relics: Tree.COLUMNS.map((_, column) => Tree.picked(column, points, chosen)?.key ?? null),
    icon: iconOf(has["icons2010:choice"], { veteran: hours, prestige, bosses: counts.boss ?? 0, achievements: done.length }, rate),
  };
}

/** How a list is sorted: [what counts, what decides between equals]. `skills` are the names, as the game numbers them. */
function measure(side, by, skills) {
  if (side === "boss") {
    if (by === "raids") return [(p) => p.raids, (p) => p.kills];
    if (by === "world") return [(p) => p.worldKills, (p) => p.kills];
    if (by && by !== "all") return [(p) => (RAIDS.includes(by) ? sum(Object.entries(p.bosses).filter(([boss]) => raidOf(boss) === by).map(([, times]) => times)) : Object.hasOwn(p.bosses, by) ? p.bosses[by] : 0), (p) => p.kills];
    return [(p) => p.kills, (p) => p.raids];
  }
  if (by === "achievements") return [(p) => p.points, (p) => p.achievements];
  const skill = skills.indexOf(by);
  return skill < 0 ? [(p) => p.total, (p) => p.allXp] : [(p) => p.levels[skill], (p) => p.xp[skill]];
}
const SIZE = 25;
/** One page of a list: { rows, all, page }. Who has nothing of it yet isn't in it. */
function board(players, { side, by, mode, rate, page = 0 }, skills) {
  const [first, second] = measure(side, by, skills);
  const listed = players.filter((p) => first(p) > 0 && (!mode || p.mode === mode) && (!rate || p.rate === rate))
    .sort((a, b) => first(b) - first(a) || second(b) - second(a) || a.name.localeCompare(b.name));
  const at = Math.max(0, Math.min(Math.floor(page) || 0, Math.ceil(listed.length / SIZE) - 1));
  const rows = listed.slice(at * SIZE, (at + 1) * SIZE).map((p, i) => ({ rank: at * SIZE + i + 1, name: p.name, icon: p.icon, mode: p.mode, rate: p.rate, value: first(p), more: second(p) }));
  return { rows, all: listed.length, page: at, size: SIZE };
}
/** Where somebody stands in the three lists that count most, from 1, or null. */
function ranks(players, player, skills) {
  const place = (side, by) => { const [first, second] = measure(side, by, skills); return first(player) > 0 ? 1 + players.filter((p) => first(p) > first(player) || (first(p) === first(player) && second(p) > second(player))).length : null; };
  return { total: place("skill"), kills: place("boss"), points: place("skill", "achievements") };
}

module.exports = { RAIDS, playerOf, board, ranks, iconOf, raidOf };
