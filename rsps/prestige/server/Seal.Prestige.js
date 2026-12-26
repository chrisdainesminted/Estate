/**
 * The Dominion seal: while it's carried, what a player gathers goes straight to their bank, so a
 * full inventory never stops them. An Ultimate Ironman has no bank, and gets bank notes. Its Toggle
 * option turns that off and on.
 */
const { SEAL, RANKS } = require("./Ranks.Prestige");

const OFF = "prestige2010:seal-off", NAME = RANKS[1].name;
/** What a hunter gets back with a catch and lays again: that stays with them. */
const LAID_AGAIN = ["BIRD_SNARE", "BOX_TRAP", "RABBIT_SNARE", "NET_TRAP", "GUAM_TAR", "MARRENTILL_TAR", "TARROMIN_TAR", "HARRALANDER_TAR", "IRIT_TAR"];

let api, core, kept;
/** player -> what was last sent on, so each new thing is told once. */
const told = new WeakMap();

const isOn = (player) => player.getAttribute(OFF) !== true && player.getInventory().contains(SEAL);
const bankOf = (player, item) => player.getBank(core.Bank.getTabForItem(player, item));
function hasNoBank(player) {
  const query = { player, mode: "none" };
  api.emitCustomEvent("ironman:mode", query);
  return query.mode === "ultimate";
}

/** Where some of an item would go, `{ to, id, words }`, or null when there's nowhere for it. */
function place(player, item) {
  if (!isOn(player) || kept.has(item)) return null;
  const { note, noteTemplate, stackability } = core.CacheDefinitions.getItem(item);
  const notes = hasNoBank(player), id = notes ? note : item;
  if (notes && (stackability === 1 || noteTemplate >= 0 || !(note > 0))) return null;
  const to = notes ? player.getInventory() : bankOf(player, item);
  return to.getFreeSlots() > 0 || to.contains(id) ? { to, id, words: notes ? "turns the %s into bank notes" : "sends the %s to your bank" } : null;
}
/** Sends it on; false when it stays with whoever gathered it. */
function send(player, item, amount, later) {
  const spot = amount > 0 ? place(player, item) : null;
  if (!spot) return false;
  spot.to.add(new core.Item(spot.id, amount), true);
  if (told.get(player) !== item) {
    told.set(player, item);
    const say = () => player.sendMessage(`Your ${NAME} ${spot.words.replace("%s", core.CacheDefinitions.getItem(item).name.toLowerCase())}.`);
    // After the skill's own line about it, where it takes one.
    if (Array.isArray(later)) later.push(say); else say();
  }
  return true;
}

/** The game tells of all that's gathered before it's handed over, and takes off what somebody `stored`. Gems come with `announce`; planks and tree bark with neither. */
function gathered(request) {
  if ((request.skill || request.announce) && send(request.player, request.itemId, request.amount - request.stored, request.after)) request.stored = request.amount;
}
function picked(request) {
  if (send(request.player, request.itemId, request.amount - (request.stored || 0))) request.stored = request.amount;
}
function stolen(request) {
  if (!request.handled && send(request.player, request.itemId, request.amount)) request.handled = true;
}
/** Whether there's somewhere for one more, asked when the inventory is full. */
function room(request) {
  if (!request.room && request.skill && place(request.player, request.itemId)) request.room = true;
}

function toggle({ player }) {
  const off = player.getAttribute(OFF) !== true;
  player.setAttribute(OFF, off);
  told.delete(player);
  player.sendMessage(off ? "The seal rests. What you gather stays with you." : `The seal wakes. What you gather ${hasNoBank(player) ? "becomes bank notes" : "goes to your bank"}.`);
}

function register(given) {
  api = given;
  core = api.core;
  kept = new Set(LAID_AGAIN.map((name) => core.ItemIdentifiers[name]));
  api.persistAttribute(OFF, false);
  api.onCustomEvent("storage:gather", gathered);
  api.onCustomEvent("storage:room", room);
  api.onCustomEvent("farming:pick", picked);
  api.onCustomEvent("thieving:stall-reward", stolen);
  api.onItemAction(NAME, { Toggle: toggle });
}

module.exports = { register, hasNoBank };
