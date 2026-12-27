/**
 * The Royal seal, which any boss may bring. A boss kill is what the game's own Boss Kill Log counts, so a
 * raid is one and its helpers are none, and with it the few bosses too new for that log and those below Daemonheim.
 */
const path = require("path");
const { SEAL } = require("./Ranks.Prestige");
const Bank = require("./Bank.Prestige");

/** Seals somebody has found and doesn't hold yet. */
const OWED = "prestige2010:seals";
/** Counts the log leaves out: Yama, the Mad Angel, the Maggot King, Brutus and the depths of Mokhaiotl. */
const NEWER = ["total_yama_kills", "total_mad_angel_kills", "total_maggot_king_kills", "total_cowboss_kills", "total_dom_levels"];
/** How often to look, in ticks. More than `MOST` at once is no kill, but a save being read or somebody setting a count. */
const EVERY = 5, MOST = 3;
let api, core, chance, countsOf, isLockedIn, varps, completions, ticks = 0;
/** What each player had last time, and who has been told there's no room. */
const last = new WeakMap(), told = new WeakSet();

const plugin = (name) => require(path.join(__dirname, "../..", name));
const owed = (player) => player.getAttribute(OWED) ?? 0;

/** Every boss's count, in one fixed order. */
function counts(player) {
  varps ??= [...new Set([...plugin("interface/data/kill-log.json").boss.rows.map(({ varp }) => varp), ...NEWER])].map((name) => core.CacheDefinitions.getVarpId(name)).filter(Number.isInteger);
  completions ??= plugin("minigames/tfa/Records.FracturedArchive").completionsOf;
  const sender = player.getPacketSender();
  return [...varps.map((varp) => sender.getVarp(varp)), completions(player)];
}
/** How many bosses somebody has killed since last time. */
function killed(player) {
  const now = countsOf(player), before = last.get(player);
  // The first look may come before all of a save has been read.
  last.set(player, { now, seen: Boolean(before) });
  if (!before?.seen) return 0;
  return now.reduce((sum, count, i) => { const more = count - before.now[i]; return more > 0 && more <= MOST ? sum + more : sum; }, 0);
}
function roll(player, kills = 1) {
  let found = 0;
  for (let i = 0; i < kills; i++) if (chance() < 1 / SEAL.oneIn) found++;
  if (found) player.setAttribute(OWED, owed(player) + found);
}
/** Where what's in the pack is lost on the way out. */
const lockedIn = (player) => Boolean(require("../dungeoneering/Floor.Dungeoneering").floorOf(player) || plugin("minigames/gauntlet/RunState.Gauntlet").runOf(player));
function hand(player) {
  if (!owed(player) || isLockedIn(player)) return;
  const pack = player.getInventory(), banks = !pack.getFreeSlots(), spot = banks ? Bank.spotFor(api, player, SEAL.item, { any: true }) : { to: pack };
  if (!spot) {
    if (!told.has(player)) player.sendMessage(`You found a ${SEAL.name}! You get it as soon as you have room for it.`);
    return void told.add(player);
  }
  told.delete(player);
  player.setAttribute(OWED, owed(player) - 1);
  spot.to.add(new core.Item(SEAL.item, 1), true);
  player.sendMessage(`<col=a05a00>You find a ${SEAL.name}!</col> ${banks ? "It's in your bank. " : ""}King Roald would swap a prestige item for it.`);
}
/** To be called every tick. */
function look() {
  if (++ticks % EVERY) return;
  for (const player of core.World.getPlayers()) {
    if (!player?.isRegistered() || player.isPlayerBot?.()) continue;
    roll(player, killed(player));
    hand(player);
  }
}

function register(given, { roll: random = Math.random, kills = counts, locked = lockedIn } = {}) {
  api = given;
  core = api.core;
  chance = random;
  countsOf = kills;
  isLockedIn = locked;
  api.persistAttribute(OWED, 0);
  api.onCustomEvent("dungeoneering:boss-died", ({ players }) => players.forEach((player) => roll(player)));
}

module.exports = { register, look, OWED, EVERY };
