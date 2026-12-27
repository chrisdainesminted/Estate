/**
 * Hears what the game says about players and passes it on as what achievements count: `did(player, kind, facts, amount)`.
 * Our own modules say it themselves, with one event: "relics2010:did" { player, kind, amount, ...facts }.
 */
const path = require("path");
const plugin = (name) => require(path.join(__dirname, "../..", name));

const DIARIES = ["karamja", "ardougne", "falador", "fremennik", "kandarin", "desert", "lumbridge", "morytania", "varrock", "wilderness", "western", "kourend"];
const TIERS = ["easy", "medium", "hard", "elite"];
const BOSS_TASK = 98, MASTERS = ["Duradel", "Krystilia"], HELMET = /slayer helmet/i;
/** What our list calls a skill where the game has another word for it. */
const SKILL_NAMES = { Runecrafting: "Runecraft" };
/** What a skill's own work is called here, by the kind the game gives it. */
const MADE = { SMITHING: { smelt: "smelt", smith: "smith" }, HERBLORE: { mix: "mix" } }, ALWAYS = { CRAFTING: "craft", FLETCHING: "fletch" };
/** Where armour is worn: head, body, shield, legs, hands and feet. */
const ARMOUR = new Set([0, 4, 5, 7, 9, 10]);

function register(api, did) {
  const { core } = api, { Skill } = core;
  const itemName = (id) => core.ItemDefinition.forId(id)?.getName?.() ?? "", npcName = (id) => core.CacheDefinitions.getNpc(id)?.name ?? "";
  const on = (event, act) => api.onCustomEvent(event, (what) => { if (what?.player?.isPlayer?.()) act(what); });
  const counted = (event, kind, facts = () => ({}), amount = () => 1) => on(event, (what) => did(what.player, kind, facts(what), amount(what)));
  const item = ({ itemId }) => ({ item: itemName(itemId) }), many = ({ amount }) => amount ?? 1;

  // Skills.
  on("woodcutting:success", ({ player, logId, itemId }) => did(player, "chop", { item: itemName(itemId ?? logId) }));
  on("mining:success", ({ player, itemId, amount }) => { if (itemId > 0) did(player, "mine", { item: itemName(itemId) }, amount ?? 1); });
  counted("fishing:success", "fish", item, many);
  counted("cooking:success", "cook", item, many);
  counted("firemaking:success", "burn", item);
  on("skills:produced", ({ player, skill, itemId, amount = 1, kind }) => {
    const [name] = Object.keys({ ...MADE, ...ALWAYS }).filter((one) => Skill[one] === skill), as = ALWAYS[name] ?? MADE[name]?.[kind];
    if (as) did(player, as, { item: [itemName(itemId), kind] }, amount);
    if (as && ARMOUR.has(core.CacheDefinitions.getItem?.(itemId)?.wearPos)) did(player, "armour", {}, amount);
  });
  counted("runecrafting:success", "runes", ({ runeId }) => ({ item: itemName(runeId) }), ({ runeAmount = 1, bonusRunes = 0 }) => runeAmount + bonusRunes);
  counted("agility:lap", "laps", ({ course }) => ({ course }), ({ count }) => count ?? 1);
  on("thieving:success", ({ player, method, target, npcId }) => {
    if (method === "stall") did(player, "stalls");
    else if (method === "pickpocket") did(player, "pockets", { npc: [target, npcName(npcId)] });
  });
  const typeOf = (crop) => plugin("skills/farming/Data.Farming.js").CROPS[crop]?.type;
  counted("farming:harvest", "harvest", ({ crop }) => ({ type: typeOf(crop) }));
  counted("farming:check-health", "grow", ({ type }) => ({ type }));
  counted("hunter:success", "hunt", ({ npcId }) => ({ npc: npcName(npcId) }));
  counted("construction:furniture-built", "build");
  counted("prayer:buried", "bury", item);
  counted("bone-altars:offered", "bury", item);

  // Spells.
  let spells;
  const spellName = (spell) => {
    spells ??= new Map(Object.getOwnPropertyNames(core.CombatSpells).map((key) => [core.CombatSpells[key], key.replace(/_/g, " ")]));
    return spells.get(spell) ?? spell?.name ?? "";
  };
  for (const event of ["magic:cast-committed", "magic:item-spell-cast"]) counted(event, "cast", ({ spell }) => ({ spell: spellName(spell) }));
  counted("magic:lunar-cast", "cast", ({ name }) => ({ spell: name }));

  // Fights.
  api.onNpcDeath(({ npc, killer }) => {
    if (!killer?.isPlayer?.()) return;
    did(killer, "kill", { npc: npc.getDefinition().getName() });
    if (core.Wilderness?.isIn(npc)) did(killer, "wildKills");
  });
  on("prestige2010:killed", ({ player, boss }) => did(player, "boss", { name: boss ?? "Daemonheim" }));

  // Slayer. A task is gone by the time it's called done, so what it was is looked up at every kill.
  const bossTasks = new WeakSet(), { Data, State } = { Data: () => plugin("skills/slayer/Data.Slayer.js"), State: () => plugin("skills/slayer/State.Slayer.js") };
  const look = (player) => {
    const query = { player, task: null, points: 0 };
    api.emitCustomEvent("slayer:current-task", query);
    if (query.task) bossTasks[query.task.taskId === BOSS_TASK ? "add" : "delete"](player);
  };
  on("slayer:on-task-kill", ({ player }) => { look(player); did(player, "onTask"); });
  on("slayer:task-completed", ({ player, master }) => {
    did(player, "tasks", { master: MASTERS.find((name) => Data().masterForNpcName(name)?.id === master) ?? "", boss: bossTasks.has(player) });
    bossTasks.delete(player);
    did(player, "streak", {}, Math.max(...["slayer_tasks_completed", "slayer_wilderness_tasks_completed"].map((name) => State().varbit(player, name))));
  });
  counted("slayer:superior-killed", "superior");
  counted("slayer:points-earned", "slayerPoints", undefined, ({ points }) => points);
  counted("slayer:unlocked", "unlock");

  // The rest of the world.
  counted("treasure-trails:casket-opened", "caskets", ({ tier }) => ({ tier: tier?.name ?? tier }));
  counted("pets:obtained", "pets", ({ itemId }) => ({ id: itemId }));
  counted("pest-control:won", "pest");
  counted("guardians-of-the-rift:rift-closed", "rifts");
  counted("giants-foundry:sword-handed-in", "foundry");
  counted("hallowed-sepulchre:floor-completed", "sepulchre", undefined, ({ floor }) => floor);
  counted("home2010:drunk", "pool");
  counted("prestige2010:done", "prestige", undefined, ({ rank }) => rank);
  on("relics2010:did", ({ player, kind, amount, ...facts }) => did(player, kind, facts, amount));

  // What somebody already is or has.
  const skillsNow = (player) => {
    const manager = player.getSkillManager(), levels = Skill.values().map((skill) => [SKILL_NAMES[skill.getName()] ?? skill.getName(), manager.getMaxLevel(skill)]);
    for (const [skill, level] of levels) did(player, "level", { skill }, level);
    did(player, "total", {}, levels.reduce((sum, [, level]) => sum + level, 0));
    did(player, "all", {}, Math.min(...levels.map(([, level]) => level)));
    did(player, "combat", {}, manager.getCombatLevel());
  };
  const worn = (player) => { if (player.getEquipment().getItems().some((one) => one?.getId() > 0 && HELMET.test(itemName(one.getId())))) did(player, "wear", { item: "Slayer helmet" }); };
  const quests = (player) => did(player, "quests", {}, plugin("quests/QuestRuntime.js").getRegisteredQuests().filter((quest) => quest.isComplete(player)).length);
  const log = (player) => did(player, "log", {}, plugin("achievements/collectionlog/Progress.CollectionLog.js").uniqueCount(player));
  const diaries = (player) => {
    for (const tier of TIERS) {
      did(player, "diary", { tier }, DIARIES.filter((diary) => {
        const query = { player, diary, tier, complete: false };
        api.emitCustomEvent("diary:is-complete", query);
        return query.complete === true;
      }).length);
    }
  };
  api.onPlayerLevelUp(({ player }) => skillsNow(player));
  on("equipment:changed", ({ player }) => worn(player));
  on("quest:completed", ({ player }) => quests(player));
  on("collection-log:slot-filled", ({ player }) => log(player));
  on("diary:task", ({ player }) => queueMicrotask(() => diaries(player)));
  /** Everything at once, for when somebody logs in. */
  return (player) => {
    for (const one of [skillsNow, worn, quests, log, diaries]) {
      try { one(player); } catch (error) { console.error(`[relics] Could not look at ${one.name}`, error); }
    }
    api.emitCustomEvent("relics2010:look", { player });
  };
}

module.exports = { register, DIARIES, TIERS };
