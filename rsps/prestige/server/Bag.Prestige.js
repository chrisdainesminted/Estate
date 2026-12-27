/**
 * What a pet carries for its owner: whatever they put in its bag, until they send it to the bank. After
 * that trip it rests a while. How much it carries and how long it rests goes by the pet, in `Ranks.Prestige`.
 */
const Bank = require("./Bank.Prestige");

const BAG = "prestige2010:bag", TRIP = "prestige2010:pet-trip", MINUTE = 60000;
let api, core, now;

/** [{ id, amount, meta }…]: a pile takes one space, and so does each thing that doesn't stack. */
const inside = (player) => player.getAttribute(BAG) ?? [];
const set = (player, things) => player.setAttribute(BAG, things.length ? things : null);
const stacks = (id) => { const { stackability, noteTemplate } = core.CacheDefinitions.getItem(id); return stackability === 1 || noteTemplate >= 0; };
/** How long it still rests, in milliseconds. A clock set back never makes it longer than one rest. */
const resting = (player, { rest }) => { const left = (player.getAttribute(TRIP) ?? 0) + rest * MINUTE - now(); return left > 0 && left <= rest * MINUTE ? left : 0; };
/** "4 minutes", or "30 seconds" near the end. */
function inWords(left) {
  const [much, unit] = left > MINUTE ? [Math.ceil(left / MINUTE), "minute"] : [Math.ceil(left / 1000), "second"];
  return `${much} ${unit}${much === 1 ? "" : "s"}`;
}

/** Puts what lies in a slot of the pack in the bag: a pile whole. Answers why not, or null. The game itself tells of what can't be banked. */
function put(player, slot, pet) {
  const pack = player.getInventory(), item = pack.getItems()[slot];
  if (!item || item.getId() <= 0) return null;
  const id = item.getId(), amount = item.getAmount(), things = inside(player);
  if (item.isUnbankable() || item.isPresetItem() || core.PluginManager.emitCanBankItem(player, item, { quiet: true }) === false) return "You can't put that in the bag, as it can't go to a bank.";
  const pile = stacks(id) ? things.findIndex((one) => one.id === id && !one.meta) : -1, meta = item.getMeta() ?? null;
  if (pile >= 0 && !meta) {
    if (things[pile].amount + amount > 0x7fffffff) return "The bag can't hold any more of that.";
    set(player, things.map((one, i) => (i === pile ? { ...one, amount: one.amount + amount } : one)));
  } else {
    if (things.length >= pet.room) return `The bag is full: it holds ${pet.room}.`;
    set(player, [...things, { id, amount, meta }]);
  }
  pack.deleteAtSlot(slot, amount);
  return null;
}
/** Gives one of its things back. Answers why not, or null. */
function take(player, i) {
  const things = inside(player), one = things[i], pack = player.getInventory();
  if (!one) return null;
  const pile = stacks(one.id) && !one.meta ? pack.getAmount(one.id) : 0;
  if (!pile && pack.getFreeSlots() < 1) return "You have no room for it in your pack.";
  if (pile + one.amount > 0x7fffffff) return "Your pack can't hold any more of that.";
  set(player, things.filter((_, at) => at !== i));
  pack.add(new core.Item(one.id, one.amount, one.meta), true);
  return null;
}
/** Sends it all to the bank. Answers `{ no }`, or `{ sent, stayed, notes }`: it only rests when it brought something. */
function send(player, pet) {
  const things = inside(player), left = resting(player, pet);
  if (!things.length) return { no: "The bag is empty. Put something in it first." };
  if (left) return { no: `rests for another ${inWords(left)}.`, rests: true };
  const stay = [], notes = Bank.hasNoBank(api, player);
  for (const one of things) {
    const spot = Bank.spotFor(api, player, one.id, { meta: one.meta });
    if (spot) spot.to.add(new core.Item(spot.id, one.amount, one.meta), true); else stay.push(one);
  }
  const sent = things.length - stay.length;
  if (!sent) return { no: notes ? "Nothing in the bag has a bank note, or you have no room for them." : "Your bank is full." };
  set(player, stay);
  player.setAttribute(TRIP, now());
  return { sent, stayed: stay.length, notes };
}

function register(given, clock = Date.now) {
  api = given;
  core = api.core;
  now = clock;
  api.persistAttribute(BAG, null);
  api.persistAttribute(TRIP, null);
}
module.exports = { register, inside, put, take, send, resting, inWords };
