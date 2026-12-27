/** What the second prestige's ring and gloves do while they're worn. The gem has a file of its own, `Gem.Prestige.js`. */
const { BOONS } = require("./Ranks.Prestige");
const Bank = require("./Bank.Prestige");

const FASTER = 1.5, SKILLS = ["Woodcutting", "Mining", "Fishing"];
/** A soul's fragments and a wolf's bones in Soul Wars, which are what that game is played with. */
const PLAYED_WITH = [25201, 25199];
let api, core, chance, pickOf;
/** Who has been told where their loot goes, and that it couldn't. */
const told = new WeakSet(), warned = new WeakSet();

const itemsOf = (id) => Object.values(BOONS.find((boon) => boon.id === id).items);
/** Whether somebody has one there, and picked it: what's left from before a swap does nothing. */
const has = (player, id, place) => pickOf(player) === id && itemsOf(id).some((item) => place.contains(item));
const wears = (player, id) => has(player, id, player.getEquipment());

// ---- the ring ----

/** A pile of loot, by the game's own rules for picking it up. False when there's nowhere for it. */
function bankPile(player, pile) {
  const { ItemOnGroundManager: ground, Item, PluginManager } = core;
  if (ground.pickupHandled(player, pile)) return true;
  const item = ground.rewardItem(player, pile), amount = item.getAmount(), itemId = pile.getItem().getId();
  const ask = { player, groundItem: pile, source: "pickup", itemId, amount, discard: 0, allow: true, error: null };
  PluginManager.emitCustomEvent("ground-items:take", ask);
  if (ask.allow !== true || ask.error != null || ask.amount !== amount) return true;
  const spot = Bank.spotFor(api, player, item.getId(), true);
  if (!spot) return false;
  ground.deregister(pile);
  spot.to.add(new Item(spot.id, amount, item.getMeta()), true);
  PluginManager.emitCustomEvent("ground-items:taken", { player, groundItem: pile, source: "pickup", itemId: spot.id, amount, discarded: 0 });
  return true;
}
/** What fell for somebody just now, at one place. */
const fallen = (player, cycle, at) => [...core.World.getItems()].filter((pile) => pile?.loot?.cycle === cycle && !pile.isPendingRemoval() && pile.getOwner() === player.getUsername() && (!at || pile.getPosition().equals(at)));
/** The game says so just before a kill's loot lands. Once it lies there, off it goes. */
function lands({ player, location, drops }) {
  if (!wears(player, "ring") || drops.some(({ itemId }) => PLAYED_WITH.includes(itemId))) return;
  const cycle = core.World.getProcessCycle();
  queueMicrotask(() => {
    if (!player.isRegistered()) return;
    const piles = fallen(player, cycle, location);
    if (!piles.length) return;
    const full = piles.map((pile) => bankPile(player, pile)).includes(false), noBank = Bank.hasNoBank(api, player);
    if (full && !warned.has(player)) player.sendMessage(`Your ${noBank ? "pack" : "bank"} is full, so some of your loot stays on the ground.`);
    else if (!full && !told.has(player)) player.sendMessage(`Your loot ring sends your drops to your ${noBank ? "pack" : "bank"}.`);
    if (full) warned.add(player); else { warned.delete(player); told.add(player); }
  });
}

// ---- the gloves ----

/** Whole ticks that come to `FASTER` times as quick over a while: 4 ticks turn into 3 twice and 2 once. */
function quicker(ticks, roll = chance) {
  const exact = ticks / FASTER, whole = Math.floor(exact);
  return Math.max(1, whole + (roll() < exact - whole ? 1 : 0));
}
function works(request) {
  if ((!request.skill || SKILLS.includes(request.skill.getName())) && wears(request.player, "gloves")) request.ticks = quicker(request.ticks);
}

/** `picked(player)` is which of the three they have, if any. */
function register(given, { picked, roll = Math.random }) {
  api = given;
  core = api.core;
  chance = roll;
  pickOf = picked;
  api.onCustomEvent("npc-drops:landing", lands);
  api.onCustomEvent("skills:action-interval", works);
  api.onCustomEvent("fishing:interval", works);
}

module.exports = { register, quicker, has, FASTER };
