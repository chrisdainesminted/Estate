/** What the pages need to know about the world, out of the same lists the game goes by. */
const Boards = require("./Boards.Website");
const { MODES, RATES } = require("../modes/Choices.Modes");
const Tree = require("../relics/Tree.Relics"), Progress = require("../relics/Progress.Relics");
const Upgrade = require("../upgrade/Rules.Upgrade");
const { BOSSES } = require("../worldboss/Rules.WorldBoss");

const SAY = { Runecrafting: "Runecraft" };
const bossesOf = () => [...new Set(Progress.ACHIEVEMENTS.flatMap(({ kind, where, names }) => (kind === "each" ? names ?? [] : kind === "boss" && where?.name ? [where.name] : [])))].filter((name) => !BOSSES.some((boss) => boss.name === name)).sort((a, b) => a.replace(/^The /, "").localeCompare(b.replace(/^The /, "")));

function make(core) {
  return {
    skills: core.Skill.values().map((skill) => SAY[skill.getName()] ?? skill.getName()),
    modes: MODES.map(({ id, name, lines }) => ({ id, name, line: lines[0], more: lines[1] })), rates: RATES.map(({ id, name, times, line }) => ({ id, name, times, line })),
    bosses: bossesOf(), raids: Boards.RAIDS, worldBosses: BOSSES.map(({ name }) => name),
    achievements: { all: Progress.ACHIEVEMENTS.length, points: Progress.ACHIEVEMENTS.reduce((sum, { points }) => sum + points, 0) },
    relics: Tree.COLUMNS,
    // The names of what is in each group, from the least to the best.
    upgrade: {
      groups: ["Barrows, dragon gear and dragon tools (to III)", "Whip and other level 70 gear", "Godswords, Bandos and Armadyl", "Fang, rapier, Masori and Ancestral", "Torva, Elysian and Zaryte crossbow", "Twisted bow, Scythe and Tumeken's shadow"],
      kinds: Object.keys(Upgrade.KINDS), levels: Upgrade.NUMERALS.slice(1), perLevel: Upgrade.PER_LEVEL, faster: Upgrade.speedOf(1) - 1,
      tries: Upgrade.GROUPS.map((_, group) => Object.fromEntries(Object.keys(Upgrade.KINDS).map((kind) => [kind, Upgrade.NUMERALS.slice(1, 1 + Upgrade.mostFor({ group })).map((_, level) => { const { chance, costs } = Upgrade.tryFor({ group, kind }, level); return { chance, costs: costs.map(({ name, need }) => ({ name, need })) }; })]))),
    },
  };
}
module.exports = { make };
