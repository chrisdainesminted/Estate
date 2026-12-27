/**
 * Achievements give points, and points open the relic tree, where a player picks one relic a column. A Royal seal swaps
 * one for another of the same column. All of it stays through a prestige.
 */
const Progress = require("./Progress.Relics");
const Tree = require("./Tree.Relics");
const Watch = require("./Watch.Relics");
const Perks = require("./Perks.Relics");
const { makeTree, makeList } = require("./Window.Relics");
const { SEAL } = require("../prestige/Ranks.Prestige");

const PROGRESS = "relics2010:progress", CHOSEN = "relics2010:chosen";
/** More achievements than this at the same moment get one line together. */
const FEW = 3;
let api, tree, list, lookAt;
/** What has just been done and isn't told yet, and each player's points, which only change with that. */
const news = new Map(), points = new WeakMap(), looked = new WeakSet();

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
const seeTree = (player) => ({ points: pointsOf(player), chosen: chosenOf(player) });
const has = (player, relic) => isReal(player) && Tree.has(relic, pointsOf(player), chosenOf(player));

/** Something that counts happened to somebody. */
function did(player, kind, facts, amount) {
  if (!isReal(player)) return;
  const done = Progress.count(stateOf(player), kind, facts, amount);
  if (!done.length) return;
  points.delete(player);
  news.set(player, [...(news.get(player) ?? []), ...done]);
}
/** Tells what was done since the last tick, and when a new relic is there to pick. */
function tell() {
  for (const [player, done] of news) {
    news.delete(player);
    if (!player.isRegistered()) continue;
    const gained = done.reduce((sum, one) => sum + one.points, 0), now = pointsOf(player);
    if (done.length > FEW) player.sendMessage(`<col=a05a00>You finished ${done.length} achievements, for ${gained.toLocaleString("en-US")} points!</col>`);
    else for (const one of done) player.sendMessage(`<col=a05a00>Achievement done: ${one.name}.</col> ${one.words}: ${one.points} points.`);
    const open = Tree.COLUMNS.filter((column) => column.points > now - gained && column.points <= now);
    if (open.some(({ relics }) => relics.length > 1)) player.sendMessage("<col=6a1fa0>You can pick a new relic!</col> Type ::relics to see them.");
    if (open.some(({ relics }) => relics.length === 1)) player.sendMessage("<col=6a1fa0>You have the last relic, Soul Steal!</col> Your Dominion weapon takes souls from now on.");
    api.emitCustomEvent("persistence:save", { player, reason: "achievement" });
    if (list.panel.isOpen(player)) list.draw(player);
    if (tree.panel.isOpen(player)) tree.draw(player);
  }
}

function pick(player, key) {
  const relic = Tree.RELICS.get(key), now = pointsOf(player), chosen = chosenOf(player);
  if (!relic || !Tree.isOpen(relic.column, now) || Tree.COLUMNS[relic.column].relics.length === 1) return;
  const here = Tree.picked(relic.column, now, chosen);
  if (here?.key === key) return;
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
}
/** A window opens over nothing else somebody is doing. */
function open(window, { player }) {
  if (!isReal(player)) return;
  const inOurs = tree.panel.isOpen(player) || list.panel.isOpen(player);
  if (!inOurs && player.busy()) return void player.sendMessage("Finish what you are doing first.");
  window.open(player);
}

module.exports = {
  name: "Relics",
  description: "379 achievements give points, and points open a tree of relics to pick from.",
  register(given, options = {}) {
    api = given;
    api.persistAttribute(PROGRESS);
    api.persistAttribute(CHOSEN);
    tree = makeTree({ pick, achievements: (player) => list.open(player) }, seeTree);
    list = makeList({ relics: (player) => tree.open(player) }, stateOf);
    tree.panel.register(api);
    list.panel.register(api);
    lookAt = Watch.register(api, did);
    Perks.register(api, has, options);
    api.onCustomEvent("relics2010:has", (query) => { if (has(query.player, query.relic)) query.has = true; });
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
  did, has, pick,
};
