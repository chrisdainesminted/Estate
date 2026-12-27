/**
 * The Royal seal, which any boss may bring. A boss kill is what the game's own Boss Kill Log counts, so a
 * raid is one and its helpers are none, and with it the few bosses too new for that log and those below Daemonheim.
 * Whatever else goes with a kill hears of it here too, as "prestige2010:killed" { player, boss }.
 */
const path = require("path");
const { SEAL } = require("./Ranks.Prestige");
const { makeOwed } = require("./Owed.Prestige");

const OWED = "prestige2010:seals";
/** Counts the log leaves out. */
const NEWER = [["Yama", "total_yama_kills"], ["The Mad Angel", "total_mad_angel_kills"], ["The Maggot King", "total_maggot_king_kills"], ["Brutus", "total_cowboss_kills"], ["Doom of Mokhaiotl", "total_dom_levels"]];
/** How often to look, in ticks. More than `MOST` at once is no kill, but a save being read or somebody setting a count. */
const EVERY = 5, MOST = 3;
let api, core, chance, countsOf, owed, bosses, completions, ticks = 0;
/** What each player had last time. */
const last = new WeakMap();

const plugin = (name) => require(path.join(__dirname, "../..", name));

/** [name, count] of everything in the log, and what it leaves out. */
const rowsOf = () => [...plugin("interface/data/kill-log.json").boss.rows.map(({ name, varp }) => [name, varp]), ...NEWER];
const names = () => rowsOf().map(([name]) => name);
/** Every boss's count, in one fixed order. */
function counts(player) {
  if (!bosses) {
    const seen = new Set(), rows = rowsOf();
    bosses = rows.map(([name, varp]) => ({ name, varp: core.CacheDefinitions.getVarpId(varp) })).filter(({ varp }) => Number.isInteger(varp) && !seen.has(varp) && seen.add(varp));
  }
  completions ??= plugin("minigames/tfa/Records.FracturedArchive").completionsOf;
  const sender = player.getPacketSender();
  return [...bosses.map(({ name, varp }) => [name, sender.getVarp(varp)]), ["Fractured Archive", completions(player)]];
}
/** Which bosses somebody has killed since last time, one by one. */
function killed(player) {
  const now = countsOf(player), before = last.get(player);
  // The first look may come before all of a save has been read.
  last.set(player, { now, seen: Boolean(before) });
  if (!before?.seen) return [];
  return now.flatMap(([name, count], i) => { const more = count - before.now[i][1]; return more > 0 && more <= MOST ? Array(more).fill(name) : []; });
}
/** `boss` is its name in the log, or null for one below Daemonheim. */
function fell(player, boss) {
  if (chance() < 1 / SEAL.oneIn) {
    owed.add(player, 1);
    api.emitCustomEvent("relics2010:did", { player, kind: "seal" });
  }
  api.emitCustomEvent("prestige2010:killed", { player, boss });
}
/** To be called every tick. */
function look() {
  if (++ticks % EVERY) return;
  for (const player of core.World.getPlayers()) {
    if (!player?.isRegistered() || player.isPlayerBot?.()) continue;
    for (const boss of killed(player)) fell(player, boss);
    owed.hand(player);
  }
}

function register(given, { roll: random = Math.random, kills = counts, locked } = {}) {
  api = given;
  core = api.core;
  chance = random;
  countsOf = kills;
  owed = makeOwed({
    api, key: OWED, item: SEAL.item, locked,
    full: () => `You found a ${SEAL.name}! You get it as soon as you have room for it.`,
    got: (_, inBank) => `<col=a05a00>You find a ${SEAL.name}!</col> ${inBank ? "It's in your bank. " : ""}King Roald would swap a prestige item for it.`,
  });
  api.onCustomEvent("dungeoneering:boss-died", ({ players }) => players.forEach((player) => fell(player, null)));
}

module.exports = { register, look, names, OWED, EVERY };
