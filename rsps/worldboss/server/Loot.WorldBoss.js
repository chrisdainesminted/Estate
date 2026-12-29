/** What a world boss leaves behind: who gets what, how they get it, and its pet. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Bank = require("../prestige/Bank.Prestige");
const { PET, CASKET, COINS, SUPPLIES, NEED, helpers, chest, hoard, petDrops } = require("./Rules.WorldBoss");
const { VAULT, OWN, KILL, PET: OWN_PET } = require("./Owed.WorldBoss");
const Titles = require("./Titles.WorldBoss");

let api, core, owed, window;
const numbers = new Map();
const noted = (id) => { const { note, noteTemplate, stackability } = core.CacheDefinitions.getItem(id); return stackability !== 1 && !(noteTemplate >= 0) && note > 0 ? note : id; };
const online = (name) => { const player = core.World.getPlayerByName(name); return player?.isRegistered() ? player : null; };
function everybody(text) { for (const player of core.World.getPlayers()) player?.getPacketSender().sendTypedMessage(core.ChatType.BROADCAST, text); }

/** Everything in it, the best first: [{ id, count }…]. */
function thingsOf({ coins, things, casket, gear }) {
  const best = gear ? [{ id: gear, count: 1 }] : casket ? [{ id: CASKET.item, count: 1 }] : [];
  return [...best, { id: COINS, count: coins }, ...things.map(([name, count]) => ({ id: numbers.get(name), count })).filter(({ id }) => id)];
}
const nameOf = ({ gear, casket }) => (gear ? core.CacheDefinitions.getItem(gear).name : casket ? CASKET.name : "");

/** Into the pack, as bank notes where there are any; what doesn't fit goes to the bank, or else on the ground where only they see it. */
function give(player, { id, count }, straight) {
  const pack = player.getInventory(), note = noted(id), piles = core.CacheDefinitions.getItem(note).stackability === 1;
  if (!straight && (pack.getFreeSlots() > 0 || (piles && pack.contains(note))) && pack.getAmount(note) + count <= 2 ** 31 - 1) { pack.add(new core.Item(note, count), true); return "pack"; }
  const spot = Bank.spotFor(api, player, id, { any: true });
  if (spot) { spot.to.add(new core.Item(spot.id, count), true); return "bank"; }
  core.ItemOnGroundManager.registerNonGlobals(player, new core.Item(note, count), player.getLocation().clone());
  return "ground";
}
/** Hands over what was in caskets. `straight`: all of it to the bank. */
function hand(player, caskets, straight) {
  if (!caskets.length) return;
  const where = new Set(caskets.flatMap((one) => thingsOf(one).map((thing) => give(player, thing, straight))));
  for (const one of caskets) {
    if (one.casket) everybody(`${player.getDisplayName()} found ${CASKET.name} in the sun vault!`);
    if (one.gear) everybody(`${player.getDisplayName()} opened ${CASKET.name} and found ${nameOf(one)}!`);
  }
  if (straight) player.sendMessage(`<col=b08000>What was in your casket from Solgrim is in your bank.</col>`);
  else if (where.has("bank")) player.sendMessage("What you couldn't carry is in your bank.");
  if (where.has("ground")) player.sendMessage("<col=b03000>There was no room for all of it. The rest is at your feet.</col>");
  api.emitCustomEvent("persistence:save", { player, reason: "world boss casket" });
}

/** Solgrim is dead: everybody who did enough has a casket waiting underground, and some have more. Answers the names of the best. */
function share(damage, random = Math.random) {
  const shares = helpers(damage);
  for (const { name, top } of shares) {
    owed.add(name, { kind: VAULT, ...chest(random) }, ...(top ? [{ kind: KILL }] : []), ...(petDrops(random) ? [{ kind: OWN_PET }] : []));
    const player = online(name);
    if (player) { settle(player); api.emitCustomEvent("relics2010:did", { player, kind: "boss", name: "Solgrim" }); }
  }
  for (const [name, done] of damage) if (done < NEED) online(name)?.sendMessage(`You did ${done} damage to Solgrim. It takes ${NEED} to open the casket under his throne.`);
  return shares.slice(0, 3).map(({ name }) => online(name)?.getDisplayName() ?? name);
}
/** Whatever needs no casket: a kill that counts, and his pet. */
function settle(player) {
  for (const { kind } of owed.take(player.getUsername(), ({ kind }) => kind === KILL || kind === OWN_PET)) {
    if (kind === KILL) Titles.count(player);
    else api.emitCustomEvent("pets:award", { player, itemId: PET.item });
  }
}
/** Whether somebody's casket underground is still shut. */
const waits = (player) => { const mine = owed.first(player.getUsername(), VAULT); return Boolean(mine) && !mine.open; };
/** Opens the one underground. What was in it is theirs once they have seen it. */
function openVault(player) {
  const mine = owed.first(player.getUsername(), VAULT);
  if (!mine || mine.open) return false;
  mine.open = true;
  owed.keep();
  window.show(player, thingsOf(mine), nameOf(mine));
  return true;
}
/** Opens one of their own. */
function openOwn(player, slot, random = Math.random) {
  if (player.busy()) return;
  const pack = player.getInventory();
  if (pack.getItems()[slot]?.getId() !== CASKET.item) return;
  take(player);
  pack.deleteAtSlot(slot, 1);
  const found = { kind: OWN, open: true, ...hoard(random) };
  owed.add(player.getUsername(), found);
  window.show(player, thingsOf(found), nameOf(found), "chest");
}
/** What somebody has seen of an open casket. */
const take = (player) => { if (player.isRegistered()) hand(player, owed.take(player.getUsername(), ({ open }) => open)); };
/** The stairs are shut: whoever is here gets what they left there in the bank, and the others as they come back. */
function forgotten() { for (const name of owed.names()) { const player = online(name); if (player) hand(player, owed.take(name, ({ kind, open }) => kind === VAULT && !open), true); } }
/** Somebody comes back. While the stairs are open they can still go and open theirs. */
function back(player, open) {
  settle(player);
  hand(player, owed.take(player.getUsername(), (one) => one.open || !open), true);
}

/** `parts`: { owed, window }, what everybody is still owed (Owed.WorldBoss) and the window of a casket (Casket.WorldBoss). */
function attach(given, parts) {
  api = given;
  core = api.core;
  ({ owed, window } = parts);
  api.onCustomEvent("pets:extensions", (request) => request.pets.push({ petId: PET.npc, itemId: PET.item, enumName: "DOMINION_SOLGRIM", reclaimable: false }));
  api.onServerStartup(() => {
    const wanted = new Set(SUPPLIES.map(([name]) => name));
    for (let id = 0; id < 30_000 && numbers.size < wanted.size; id++) {
      const thing = core.CacheDefinitions.getItem(id);
      if (thing && wanted.has(thing.name) && !numbers.has(thing.name) && !(thing.noteTemplate >= 0) && !(thing.placeholderTemplate >= 0)) numbers.set(thing.name, id);
    }
    const missing = [...wanted].filter((name) => !numbers.has(name));
    if (missing.length) console.warn(`[worldboss] nothing is called: ${missing.join(", ")}`);
  });
}

module.exports = { attach, share, settle, waits, openVault, openOwn, take, forgotten, back, thingsOf };
