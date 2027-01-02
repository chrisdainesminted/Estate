/**
 * Achievements give points, and points open the relic tree, where a player picks one relic a column. A Royal seal swaps
 * one for another of the same column. All of it stays through a prestige.
 */
const Progress = require("./Progress.Relics");
const Tree = require("./Tree.Relics");
const Watch = require("./Watch.Relics");
const Perks = require("./Perks.Relics");
const { makeTree, makeList, makeSide, SIDE } = require("./Window.Relics");
const { SEAL } = require("../prestige/Ranks.Prestige");
const { isTrimmed } = require("../completionist/Rules.Completionist");

const PROGRESS = "relics2010:progress", CHOSEN = "relics2010:chosen";
/** The relic in the trimmed Completionist cape: one more than the tree gives, from any of its columns, while the cape is worn. */
const EXTRA = "relics2010:extra", CAPE_SLOT = 1;
/** More achievements than this at the same moment get one line together. */
const FEW = 3;
/** The journal's fourth tab: the game keeps it for a guide to beginners that needs Tutorial Island, which is off here. */
const TAB = 3, TAB_BUTTON = (629 << 16) | 26;
let api, tree, list, side, lookAt;
/** What has just been done and isn't told yet, and each player's points, which only change with that. */
const news = new Map(), moved = new Set(), points = new WeakMap(), looked = new WeakSet();

const isReal = (player) => Boolean(player?.isPlayer?.()) && !player.isPlayerBot?.();
function stateOf(player) {
  let state = player.getAttribute(PROGRESS);
  if (!state?.counts || !Array.isArray(state.done)) player.setAttribute(PROGRESS, state = Progress.fresh());
  return state;
}
const chosenOf = (player) => player.getAttribute(CHOSEN) ?? {};
function pointsOf(player) {
  if (!points.has(player)) points.set(player, Progress.pointsOf(stateOf(player)));
  return points.get(player);
}
const isAlone = (player) => { const query = { player, mode: "none" }; api.emitCustomEvent("ironman:mode", query); return query.mode !== "none"; };
/** Whether somebody has earned the trimmed cape, worn or not. */
const hasRoom = (player) => { const query = { player, trimmed: false }; api.emitCustomEvent("completionist2010:has", query); return query.trimmed; };
const wearsIt = (player) => isTrimmed(player.getEquipment().getItems()[CAPE_SLOT]?.getId());
const seeTree = (player) => ({ points: pointsOf(player), chosen: chosenOf(player), room: hasRoom(player), extra: player.getAttribute(EXTRA) ?? null });
const seeList = (player) => ({ ...stateOf(player), iron: isAlone(player) });
const has = (player, relic) => isReal(player) && (Tree.has(relic, pointsOf(player), chosenOf(player)) || (player.getAttribute(EXTRA) === relic && wearsIt(player)));
/** How far somebody is with all of it: { done, all, columns, picked, left, bosses }. */
function standing(player) {
  const state = stateOf(player), left = Progress.left(state, isAlone(player)), points = pointsOf(player), chosen = chosenOf(player);
  return { all: Progress.ACHIEVEMENTS.length, done: Progress.ACHIEVEMENTS.length - left.length, left, columns: Tree.COLUMNS.length, picked: Tree.COLUMNS.filter((_, i) => Tree.picked(i, points, chosen)).length, bosses: state.counts.boss ?? 0 };
}

/** Something that counts happened to somebody. */
function did(player, kind, facts, amount) {
  if (!isReal(player)) return;
  const done = Progress.count(stateOf(player), kind, facts, amount, isAlone(player));
  moved.add(player);
  if (!done.length) return;
  points.delete(player);
  news.set(player, [...(news.get(player) ?? []), ...done]);
}
/** Tells what was done since the last tick, and when a new relic is there to pick. */
function tell() {
  for (const [player, done] of news) {
    news.delete(player);
    if (!player.isRegistered()) continue;
    api.emitCustomEvent("relics2010:finished", { player, done });
    const gained = done.reduce((sum, one) => sum + one.points, 0), now = pointsOf(player);
    if (done.length > FEW) player.sendMessage(`<col=a05a00>You finished ${done.length} achievements, for ${gained.toLocaleString("en-US")} points!</col>`);
    else for (const one of done) player.sendMessage(`<col=a05a00>Achievement done: ${one.name}.</col> ${one.words}: ${one.points} points.`);
    const open = Tree.COLUMNS.filter((column) => column.points > now - gained && column.points <= now);
    if (open.some(({ relics }) => relics.length > 1)) player.sendMessage("<col=6a1fa0>You can pick a new relic!</col> They are in your journal, under the orange star.");
    if (open.some(({ relics }) => relics.length === 1)) player.sendMessage("<col=6a1fa0>You have the last relic, Soul Steal!</col> Your Dominion weapon takes souls from now on.");
    api.emitCustomEvent("persistence:save", { player, reason: "achievement" });
    if (list.panel.isOpen(player)) list.draw(player);
    if (tree.panel.isOpen(player)) tree.draw(player);
  }
  for (const player of moved) if (player.isRegistered() && side.panel.isOpen(player)) side.draw(player);
  moved.clear();
}

function pick(player, key) {
  const relic = Tree.RELICS.get(key), now = pointsOf(player), chosen = chosenOf(player);
  if (!relic || !Tree.isOpen(relic.column, now) || Tree.COLUMNS[relic.column].relics.length === 1) return;
  const here = Tree.picked(relic.column, now, chosen);
  if (here?.key === key) return;
  if (hasRoom(player) && player.getAttribute(EXTRA) === key) return void player.sendMessage(`${relic.name} is in your cape. Put another relic in there first.`);
  if (here) {
    const pack = player.getInventory();
    if (!pack.contains(SEAL.item)) return void player.sendMessage(`You need a ${SEAL.name} in your pack to swap ${here.name}. Any boss may bring one.`);
    pack.deleteNumber(SEAL.item, 1);
  }
  player.setAttribute(CHOSEN, { ...chosen, [relic.column]: key });
  player.sendMessage(here ? `You swap ${here.name} for <col=a05a00>${relic.name}</col>. ${relic.does}` : `You pick <col=a05a00>${relic.name}</col>. ${relic.does}`);
  api.emitCustomEvent("persistence:save", { player, reason: "relic" });
  tree.look(player, null);
  tree.draw(player);
  moved.add(player);
}
/** Puts a relic in the trimmed cape. Another one in its place takes a Royal seal, as in the tree. */
function pickExtra(player, key) {
  const relic = Tree.RELICS.get(key), before = Tree.RELICS.get(player.getAttribute(EXTRA));
  if (!relic || !hasRoom(player) || Tree.COLUMNS[relic.column].relics.length === 1 || before === relic || Tree.has(key, pointsOf(player), chosenOf(player))) return;
  if (before) {
    const pack = player.getInventory();
    if (!pack.contains(SEAL.item)) return void player.sendMessage(`You need a ${SEAL.name} in your pack to swap ${before.name}. Any boss may bring one.`);
    pack.deleteNumber(SEAL.item, 1);
  }
  player.setAttribute(EXTRA, key);
  player.sendMessage(`Your cape holds <col=a05a00>${relic.name}</col> now. ${relic.does} It works while you wear the cape.`);
  api.emitCustomEvent("persistence:save", { player, reason: "relic" });
  tree.look(player, null);
  tree.draw(player);
  moved.add(player);
}
/** A window opens over nothing else somebody is doing. */
function open(window, { player }, ...more) {
  if (!isReal(player)) return;
  const inOurs = tree.panel.isOpen(player) || list.panel.isOpen(player);
  if (!inOurs && player.busy()) return void player.sendMessage("Finish what you are doing first.");
  window.open(player, ...more);
}
const openTab = (player) => api.emitCustomEvent("side-journal:mount", { player, groupId: SIDE, tabIndex: TAB });

module.exports = {
  name: "Relics",
  description: "379 achievements give points, and points open a tree of relics to pick from.",
  register(given, options = {}) {
    api = given;
    api.persistAttribute(PROGRESS);
    api.persistAttribute(CHOSEN);
    api.persistAttribute(EXTRA, null);
    tree = makeTree({ pick, pickExtra, achievements: (player) => list.open(player) }, seeTree);
    list = makeList({ relics: (player) => tree.open(player) }, seeList);
    side = makeSide({ icons: (player) => api.emitCustomEvent("icons2010:open", { player }), perks: (player) => api.emitCustomEvent("upgrade2010:perks", { player }), relics: (player) => open(tree, { player }), achievements: (player, group) => open(list, { player }, group) }, (player) => ({ ...seeTree(player), state: seeList(player) }));
    side.panel.register(api);
    api.onInterfaceActionButton(TAB_BUTTON, ({ player }) => { openTab(player); return true; });
    api.onCustomEvent("side-journal:restore-tab", ({ player, tabIndex }) => { if (tabIndex === TAB) openTab(player); });
    api.onCustomEvent("side-journal:mounted", ({ player, groupId }) => {
      player.getPacketSender().sendInterfaceActions(TAB_BUTTON, ["Relics"]);
      if (groupId === SIDE) side.draw(player);
    });
    tree.panel.register(api);
    list.panel.register(api);
    lookAt = Watch.register(api, did);
    Perks.register(api, has, options);
    api.onCustomEvent("relics2010:has", (query) => { if (has(query.player, query.relic)) query.has = true; });
    api.onCustomEvent("relics2010:standing", (query) => { Object.assign(query, standing(query.player)); });
    api.onCustomEvent("relics2010:tab", ({ player }) => openTab(player));
    api.onCustomEvent("relics2010:open", (event) => open(tree, event));
    api.onCustomEvent("achievements2010:open", (event) => open(list, event));
    api.registerCommand("relics", ({ player }) => open(tree, { player }), undefined, "Opens the relic tree.");
    api.registerCommand("achievements", ({ player }) => open(list, { player }), undefined, "Shows your achievements.");
    // What somebody already is counts from the moment they are in.
    api.onPlayerProcess(({ player }) => {
      if (looked.has(player) || !isReal(player)) return;
      looked.add(player);
      points.delete(player);
      lookAt(player);
    });
    api.onPlayerLogin(({ player }) => { looked.delete(player); points.delete(player); });
    const { core } = api;
    core.TaskManager.submit(new (class extends core.Task {
      constructor() { super(1, null, false); }
      execute() { tell(); }
    })());
  },
  did, has, pick, pickExtra, standing,
};
