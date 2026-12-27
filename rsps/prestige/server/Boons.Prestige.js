/** What the second prestige's ring and gloves do while they're worn. The gem has a file of its own, `Gem.Prestige.js`. */
const { BOONS } = require("./Ranks.Prestige");
const Bank = require("./Bank.Prestige");

/** How many times as fast the gloves are, by the rate their owner plays. */
const FASTER = { easy: 1.1, normal: 1.25, hard: 1.5 };
/** What the ring takes. */
const TAKES = { easy: "drops that stack", normal: "monsters' drops", hard: "your drops" };
const SKILLS = ["Woodcutting", "Mining", "Fishing"];
/** A soul's fragments and a wolf's bones in Soul Wars, which are what that game is played with. */
const PLAYED_WITH = [25201, 25199];
let api, core, chance, pickOf, rateOf, bossNames;
/** Who has been told where their loot goes, and that it couldn't. */
const told = new WeakSet(), warned = new WeakSet();

const itemsOf = (id) => Object.values(BOONS.find((boon) => boon.id === id).items);
/** Whether somebody has one there, and picked it: what's left from before a swap does nothing. */
const has = (player, id, place) => pickOf(player) === id && itemsOf(id).some((item) => place.contains(item));
/** The rate somebody plays, which says how much their things do. */
const tierOf = (player) => (rateOf(player) in FASTER ? rateOf(player) : "normal");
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
  const spot = Bank.spotFor(api, player, item.getId(), { any: true, meta: item.getMeta() });
  if (!spot) return false;
  ground.deregister(pile);
  spot.to.add(new Item(spot.id, amount, item.getMeta()), true);
  PluginManager.emitCustomEvent("ground-items:taken", { player, groundItem: pile, source: "pickup", itemId: spot.id, amount, discarded: 0 });
  return true;
}
/** The game's own mark for a boss misses some of the newer ones: those are in our list of teleports. */
function namesOfBosses(game = core) {
  const { beastOf } = require("../teleports/Beasts.Teleports");
  const beasts = require("../teleports/MagicTeleports.plugin").lists.find(({ name }) => name === "Bosses").places.map(beastOf).filter((beast) => beast?.itself);
  return new Set([...beasts.map(({ npc }) => game.CacheDefinitions.getNpc(npc)?.name).filter(Boolean), "Eldric the Ice King", "Shellbane Gryphon"]);
}
const isBoss = (boss, npcId) => boss || (bossNames ??= namesOfBosses()).has(core.CacheDefinitions.getNpc(npcId)?.name);
const stacks = (item) => { const { stackability, noteTemplate } = core.CacheDefinitions.getItem(item); return stackability === 1 || noteTemplate >= 0; };
/** What fell for somebody just now, at one place. */
const fallen = (player, cycle, at) => [...core.World.getItems()].filter((pile) => pile?.loot?.cycle === cycle && !pile.isPendingRemoval() && pile.getOwner() === player.getUsername() && (!at || pile.getPosition().equals(at)));
/** The game says so just before a kill's loot lands. Once it lies there, off it goes. */
function lands({ player, location, drops, boss, npcId }) {
  if (!wears(player, "ring") || drops.some(({ itemId }) => PLAYED_WITH.includes(itemId))) return;
  const cycle = core.World.getProcessCycle(), tier = tierOf(player), all = tier === "hard" || (tier === "normal" && !isBoss(boss, npcId));
  queueMicrotask(() => {
    if (!player.isRegistered()) return;
    const piles = fallen(player, cycle, location).filter((pile) => all || stacks(pile.getItem().getId()));
    if (!piles.length) return;
    const full = piles.map((pile) => bankPile(player, pile)).includes(false), noBank = Bank.hasNoBank(api, player);
    if (full && !warned.has(player)) player.sendMessage(`Your ${noBank ? "pack" : "bank"} is full, so some of your loot stays on the ground.`);
    else if (!full && !told.has(player)) player.sendMessage(`Your loot ring sends ${TAKES[tier]} to your ${noBank ? "pack" : "bank"}.`);
    if (full) warned.add(player); else { warned.delete(player); told.add(player); }
  });
}

// ---- the gloves ----

/** Whole ticks that come to so many `times` as quick over a while: at 1.5, 4 ticks turn into 3 twice and 2 once. */
function quicker(ticks, times, roll = chance) {
  const exact = ticks / times, whole = Math.floor(exact);
  return Math.max(1, whole + (roll() < exact - whole ? 1 : 0));
}
function works(request) {
  if ((!request.skill || SKILLS.includes(request.skill.getName())) && wears(request.player, "gloves")) request.ticks = quicker(request.ticks, FASTER[tierOf(request.player)]);
}

/** `picked(player)` is which of the three they have, if any, and `rate(player)` the rate they play. */
function register(given, { picked, rate, bosses = null, roll = Math.random }) {
  api = given;
  core = api.core;
  chance = roll;
  pickOf = picked;
  rateOf = rate;
  bossNames = bosses;
  api.onCustomEvent("npc-drops:landing", lands);
  api.onCustomEvent("skills:action-interval", works);
  api.onCustomEvent("fishing:interval", works);
}

module.exports = { register, quicker, namesOfBosses, has, tierOf, FASTER };
