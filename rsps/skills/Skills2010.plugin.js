"use strict";

// Summoning and Dungeoneering as real skills, and no Sailing. install.mjs changes the server's
// own skill list, so levels, experience, saving and total level already work. This changes the
// game's tables to match: what the skills are called, where they stand and which icon they have.
// It also keeps the Slayer masters to what our world has, and says what their shop sells.

/** The numbers the game knows our skills by. 0 to 22 are the others, 23 is Sailing. */
const SAILING = 23;
const SUMMONING = 24;
const DUNGEONEERING = 25;
/** Their icons, the same numbers as in frame/art.mjs. */
const SUMMONING_ICON = -20112;
const DUNGEONEERING_ICON = -20113;

/** Summoning's cell in the skills panel. */
const SUMMONING_CELL = 24;

/** The Slayer task for Frost Dragons. Their cave is at sea, but a teleport of ours goes there. Gryphons only live at sea. */
const FROST_DRAGONS = 130, GRYPHONS = 128;

/** The game's tables that list every skill: what a row holds, the row Sailing leaves, and ours. */
const TABLES = {
  // skill -> name
  680: { type: "s", drop: SAILING, rows: [[SUMMONING, "Summoning"], [DUNGEONEERING, "Dungeoneering"]] },
  // place in the skills panel -> skill
  681: { type: "S", drop: 24, rows: [[24, SUMMONING], [25, DUNGEONEERING]] },
  // place -> name
  108: { type: "s", drop: 24, rows: [[24, "Summoning"], [25, "Dungeoneering"]] },
  // skill -> icon
  255: { type: "d", drop: SAILING, rows: [[SUMMONING, SUMMONING_ICON], [DUNGEONEERING, DUNGEONEERING_ICON]] },
};

/** What the Buy tab of the Slayer masters' shop sells: item, price in Slayer points, and what its Info says. */
const GOODS = [
  [21183, 30, "Now and then a kill doesn't count towards your Slayer task, so the task lasts longer. It crumbles after 30 of those."],
  [21177, 30, "Now and then a kill counts twice towards your Slayer task, so the task is over sooner. It crumbles after 30 of those."],
  [4170, 50, "A staff that can cast Magic Dart, which also hurts Turoth and Kurasks. Level 55 Slayer and 50 Magic required."],
  [8901, 400, "Makes your melee attacks stronger and more accurate on a Slayer task. It is also a part of the Slayer helmet."],
  [4081, 150, "Makes your melee attacks stronger and more accurate against the undead."],
  [13116, 300, "Crushes the bones that monsters drop and gives you Prayer experience for them. It runs on ecto-tokens from the Ectofuntus."],
  [23083, 40, "Opens Konar's chest on top of Mount Karuulm."],
  [23490, 60, "Opens Larran's chests in the Wilderness."],
  [989, 25, "Opens the crystal chest in Taverley."],
  [12863, 500, "A box with the four parts of a dwarf cannon. An exchange clerk can unpack it for you: ask about item sets."],
];
/** The shop's own tables: place -> item, item -> how many at once, item -> price, item -> Info. */
const SHOP = {
  840: { type: "o", none: -1, rows: GOODS.map(([item], place) => [place, item]) },
  841: { type: "i", none: 1, rows: [] },
  842: { type: "i", none: 0, rows: GOODS.map(([item, price]) => [item, price]) },
  843: { type: "s", none: "", rows: GOODS.map(([item, , info]) => [item, info]) },
};

/** The rows of one table as our world has them. */
function changed(id, stock) {
  const { drop, rows } = TABLES[id];
  return [...stock].filter(([key]) => key !== drop && !rows.some(([ours]) => ours === key)).concat(rows);
}

/** What other code still asks about Sailing: level 1, no experience, and no way to change that. */
function forgetSailing({ Skill, SkillManager }) {
  const answers = { getCurrentLevel: 1, getMaxLevel: 1, getRestingLevel: 1, getExperience: 0, canGainExperience: false, isBoosted: false };
  const ignored = ["addExperience", "addExperiences", "updateSkill", "setLevel", "setMaxLevelCap", "setCurrentLevel", "setCurrentLevels",
    "setCurrentLevelCombat", "setMaxLevel", "setMaxLevels", "setExperience", "setExperiences", "increaseCurrentLevel",
    "increaseCurrentLevelMax", "decreaseCurrentLevel", "decreaseLevelMax"];
  const manager = SkillManager.prototype;
  for (const name of [...Object.keys(answers), ...ignored]) {
    const stock = manager[name];
    if (typeof stock !== "function") throw new Error(`[skills2010] TSPS has changed: no ${name} in its SkillManager.`);
    manager[name] = function (skill, ...rest) {
      if (skill === Skill.SAILING) return name in answers ? answers[name] : this;
      // Summoning points come back at an obelisk, not by themselves.
      if (skill === Skill.SUMMONING && rest[2] === "regeneration") return this;
      return stock.call(this, skill, ...rest);
    };
  }
}

/**
 * Slayer masters give Frost Dragons without the Sailing level they'd ask for, and Gryphons and what else is
 * for sailors to nobody. The game would read number 23 as Summoning here, so those ask for a level that nobody can have.
 * A master's list has to keep its rows, because the rewards window goes by their places.
 */
function changeTasks({ taskById }) {
  const dragons = taskById.get(FROST_DRAGONS), gryphons = taskById.get(GRYPHONS);
  dragons.statsAll = dragons.statsAll.filter(({ skill }) => skill !== SAILING);
  gryphons.statsAll = [...gryphons.statsAll, { skill: SAILING }];
  for (const { statsAll } of taskById.values()) for (const one of statsAll) if (one.skill === SAILING) one.level = Infinity;
}

module.exports = {
  name: "Skills2010",
  description: "Summoning and Dungeoneering in the skills panel, and no Sailing.",
  SUMMONING,
  DUNGEONEERING,
  changed,
  forgetSailing,
  changeTasks,
  GOODS,
  register(api) {
    forgetSailing(api.core);
    api.onServerStartup(() => changeTasks(require("../skills/slayer/Data.Slayer").get()));
    const { CacheDefinitions } = api.core;
    const stock = CacheDefinitions.getEnumValues.bind(CacheDefinitions);
    const ours = Object.fromEntries(Object.keys(TABLES).map((id) => [id, new Map(changed(id, stock(Number(id))))]));
    for (const [id, { rows }] of Object.entries(SHOP)) ours[id] = new Map(rows);
    CacheDefinitions.getEnumValues = (id) => ours[id] ?? stock(id);
    const rows = Object.entries(ours).map(([id, table]) => ({
      enumId: Number(id), valueType: (TABLES[id] ?? SHOP[id]).type, defaultValue: SHOP[id]?.none ?? (TABLES[id].type === "s" ? "" : -1), entries: [...table],
    }));
    // Summoning's cell was Sailing's, so without this it opens the Sailing guide.
    api.onCustomEvent("skills:stat-clicked", (event) => {
      if (event.childId !== SUMMONING_CELL) return;
      event.handled = true;
      event.player.sendMessage("There is no Summoning guide yet.");
    });
    api.onPlayerLogin(({ player }) => {
      if (player.getSession?.()) player.getPacketSender().sendContentData("skills2010", [{ key: "enumOverrides", rows }]);
    });
  },
};
