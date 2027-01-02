/** The Daily Oath: a board on the square at home. This joins its rules and window to the game. */
const path = require("path");
const Rules = require("./Rules.Oath");
const Window = require("./Window.Oath");

const SAVED = "oath2010:tasks", TOKEN = 51024, SHARD = 51025;
const ORANGE = "c04000", GREEN = "006000";
/** What our own work says it is, with `relics2010:did`, as a deed here. */
const OURS = { floors: "floor", boss: "boss" };

let core, api, window, Islands;

const levelsOf = (player) => {
  const skills = player.getSkillManager();
  return { combat: skills.getCombatLevel(), ...Object.fromEntries(Rules.SKILLING.map(({ skill }) => [skill, skills.getMaxLevel(core.Skill[skill.toUpperCase()])])) };
};
const person = (player) => Boolean(player?.isPlayer?.() && player.isRegistered?.() && !player.isPlayerBot?.());
/** Today's save, rolled first if it wasn't yet. */
function stateOf(player) {
  const saved = player.getAttribute(SAVED), state = Rules.roll(saved, () => levelsOf(player));
  if (state !== saved) player.setAttribute(SAVED, state);
  return state;
}
const hasNoBank = (player) => { const query = { player, mode: "none" }; api.emitCustomEvent("ironman:mode", query); return query.mode === "ultimate"; };
const atHome = (player) => {
  const at = player.getLocation(), { minX, maxX, minY, maxY } = Islands.ZONE;
  return at.getX() >= minX && at.getX() <= maxX && at.getY() >= minY && at.getY() <= maxY && !player.getPrivateArea?.();
};

/** Puts one pile in their pack at home, or in their bank anywhere else, where the pack may be a lent one. Answers where, or null. */
function give(player, id, count) {
  const { Bank, Item } = core, pack = player.getInventory();
  if (atHome(player)) {
    const stacks = core.ItemDefinition.forId(id).isStackable(), has = pack.getAmount(id);
    if (stacks ? (has ? has + count <= 2147483647 : pack.getFreeSlots() > 0) : pack.getFreeSlots() >= count) {
      for (let i = 0; i < (stacks ? 1 : count); i++) pack.add(new Item(id, stacks ? count : 1), true);
      return "pack";
    }
  }
  if (hasNoBank(player)) return null;
  const tab = player.getBank(Bank.getTabForItem(player, id));
  if (!(tab.contains(id) ? tab.getAddableAmount(new Item(id, count)) >= count : tab.getFreeSlots() > 0)) return null;
  tab.add(new Item(id, count), true);
  return "bank";
}
/**
 * Hands over what is owed, in one line that may start with what it is for. What fits nowhere stays owed.
 * `quiet`: nothing is said of what stays.
 */
function handOver(player, { quiet = false, lead = "Daily Oath:" } = {}) {
  const state = player.getAttribute(SAVED);
  if (!state?.owed.tokens && !state?.owed.shards) return;
  const owed = { ...state.owed }, got = [], where = new Set();
  for (const [key, id, name] of [["tokens", TOKEN, "upgrade token"], ["shards", SHARD, "rune shard"]]) {
    const count = owed[key];
    if (!count) continue;
    // Written as paid before it is handed over.
    player.setAttribute(SAVED, { ...state, owed: { ...owed, [key]: 0 } });
    const to = give(player, id, count);
    if (!to) { player.setAttribute(SAVED, { ...state, owed: { ...owed } }); continue; }
    owed[key] = 0;
    where.add(to);
    got.push(`${count} ${name}${count > 1 ? "s" : ""}`);
  }
  if (got.length) {
    player.sendMessage(`${lead} <col=${GREEN}>${got.join(" and ")}</col> ${where.has("bank") ? (where.has("pack") ? "are in your pack and your bank" : "went to your bank") : "went into your pack"}.`);
    api.emitCustomEvent("persistence:save", { player, reason: "daily oath" });
  }
  if (!quiet && (owed.tokens || owed.shards)) {
    if (!got.length && lead !== "Daily Oath:") player.sendMessage(lead);
    player.sendMessage("Daily Oath: you have no room for your reward. Make some, then read the board at home.");
  }
}

/** Somebody did something that a task may ask for. */
function did(player, deed, amount = 1) {
  if (!person(player)) return;
  const result = Rules.count(stateOf(player), deed, amount);
  if (!result) return;
  player.setAttribute(SAVED, result.state);
  const finished = [];
  for (const { task, done, big } of result.news) {
    const what = Rules.words(task);
    if (done) finished.push(`<col=${ORANGE}>${what}${big ? " (this week)" : ""}. Done!</col>`);
    else player.sendMessage(`<col=${ORANGE}>Daily Oath:</col> ${what}, ${task.n.toLocaleString("en-US")} of ${task.need.toLocaleString("en-US")}.`);
  }
  if (finished.length) handOver(player, { lead: `Daily Oath: ${finished.join(" ")}` });
  if (window.panel.isOpen(player)) window.draw(player);
}

/** Opens the window, from the board or with ::oath. */
function look(player) {
  player.setAttribute(SAVED, Rules.fit(stateOf(player), levelsOf(player)));
  handOver(player);
  window.open(player);
}
const isBoard = (object) => {
  if (object.getId() !== Islands.BOARD.id || object.getPrivateArea?.()) return false;
  const [x, y] = Islands.world(Islands.BOARD.at), at = object.getLocation();
  return Math.abs(at.getX() - x) <= 1 && Math.abs(at.getY() - y) <= 1;
};

module.exports = {
  name: "Oath",
  description: "The Daily Oath at home: three small tasks a day and a bigger one a week, for upgrade tokens and rune shards.",
  register(given) {
    api = given;
    core = api.core;
    Islands = require(path.join(__dirname, "../home/Islands.Home"));
    window = Window.make((player) => ({ state: stateOf(player), left: Rules.left() }));
    window.panel.register(api);
    api.persistAttribute(SAVED, null);

    api.onBeforeObjectInteraction((event) => {
      if (!isBoard(event.object)) return;
      event.handled = true;
      look(event.player);
    });
    api.registerCommand("oath", ({ player }) => { look(player); return true; }, core.PlayerRights.NONE, "See your daily and weekly tasks");
    api.onPlayerLogin(({ player }) => { if (person(player)) { stateOf(player); handOver(player, { quiet: true }); } });
    api.onZoneEnter(Islands.ZONE, ({ player }) => { if (person(player)) handOver(player, { quiet: true }); });

    const name = (id) => core.ItemDefinition.forId(id)?.getName?.().toLowerCase();
    const on = (event, act) => api.onCustomEvent(event, (what) => { if (person(what?.player)) act(what); });
    on("woodcutting:success", ({ player, logId, itemId }) => did(player, { kind: "chop", item: name(itemId ?? logId) }));
    on("mining:success", ({ player, itemId, amount }) => { if (itemId > 0) did(player, { kind: "mine", item: name(itemId) }, amount ?? 1); });
    on("fishing:success", ({ player, itemId, amount }) => did(player, { kind: "fish", item: name(itemId) }, amount ?? 1));
    on("cooking:success", ({ player, amount }) => did(player, { kind: "cook" }, amount ?? 1));
    on("firemaking:success", ({ player }) => did(player, { kind: "burn" }));
    on("skills:produced", ({ player, skill, amount, kind }) => {
      const { Skill } = core;
      const made = skill === Skill.CRAFTING ? "craft" : skill === Skill.FLETCHING ? "fletch" : skill === Skill.SMITHING && kind === "smelt" ? "smelt" : skill === Skill.HERBLORE && kind === "mix" ? "mix" : null;
      if (made) did(player, { kind: made }, amount ?? 1);
    });
    on("runecrafting:success", ({ player, runeAmount = 1, bonusRunes = 0 }) => did(player, { kind: "runes" }, runeAmount + bonusRunes));
    on("agility:lap", ({ player, count }) => did(player, { kind: "laps" }, count ?? 1));
    on("thieving:success", ({ player, method }) => did(player, { kind: method === "stall" ? "stalls" : method === "pickpocket" ? "pockets" : "" }));
    on("hunter:success", ({ player }) => did(player, { kind: "hunt" }));
    on("prayer:buried", ({ player }) => did(player, { kind: "bury" }));
    on("bone-altars:offered", ({ player }) => did(player, { kind: "bury" }));
    api.onNpcDeath(({ npc, killer }) => { if (killer?.isPlayer?.()) did(killer, { kind: "kill", npc: npc.getDefinition().getName()?.toLowerCase() }); });
    on("prestige2010:killed", ({ player, boss }) => { if (boss) did(player, { kind: "boss", boss: boss.toLowerCase() }); });
    on("relics2010:did", ({ player, kind, amount, name: boss }) => { if (OURS[kind]) did(player, { kind: OURS[kind], boss: boss?.toLowerCase() }, amount ?? 1); });
  },
  _test: { stateOf, did, look, handOver, SAVED },
};
