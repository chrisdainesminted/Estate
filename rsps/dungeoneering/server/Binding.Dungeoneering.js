/** Bound things: a few pieces of dungeon gear that come back on every floor. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Record = require("./Record.Dungeoneering");
const { floorOf } = require("./Floor.Dungeoneering");

/** Where the bound versions of things are. */
const RANGES = [[15775, 16272], [19865, 19866]], FIRST = 15700, LAST = 18420;
/** Arrows and runes have a place of their own, for this many. */
const MOST_AMMO = 125;
let boundOf = null;
/** What each thing becomes when it's bound, matched by name. */
function versions() {
  if (boundOf) return boundOf;
  boundOf = new Map();
  const { CacheDefinitions } = Common.core, name = (old) => (CacheDefinitions.hasItem(Things.item(old)) ? CacheDefinitions.getItem(Things.item(old))?.name ?? "" : "");
  const bound = new Map();
  for (const [from, to] of RANGES) for (let old = from; old <= to; old++) if (/ \(b\)$/.test(name(old)) && !bound.has(name(old))) bound.set(name(old).slice(0, -4), old);
  for (let old = FIRST; old <= LAST; old++) { const as = bound.get(name(old)); if (as && as !== old) boundOf.set(old, as); }
  return boundOf;
}
const isBound = (old) => RANGES.some(([from, to]) => old >= from && old <= to);
const stacks = (id) => Common.core.ItemDefinition.forId(id).isStackable();

function bind(player, old, slot) {
  const as = versions().get(old), record = Record.recordOf(player), item = player.getInventory().getItems()[slot];
  if (!as) return Common.message(player, "This can't be bound.");
  if (item?.getId() !== Things.item(old)) return;
  if (stacks(item.getId())) {
    if (record.ammo && record.ammo.id !== as) return Common.message(player, "You already have other ammunition bound. Destroy that first.");
    const amount = Math.min(item.getAmount(), MOST_AMMO - (record.ammo?.amount ?? 0));
    if (amount <= 0) return Common.message(player, `You can't bind more than ${MOST_AMMO} of these.`);
    record.ammo = { id: as, amount: (record.ammo?.amount ?? 0) + amount };
    player.getInventory().delete(item.getId(), amount);
    player.getInventory().addItem(Common.newItem(as, amount));
  } else {
    const slots = Record.bindSlots(player);
    if (record.bound.length >= slots) {
      const next = Record.BIND_LEVELS[slots];
      return Common.message(player, `You can only bind ${slots === 1 ? "one thing" : `${slots} things`}. Destroy a bound one first${next ? `, or reach Dungeoneering level ${next} for another` : ""}.`);
    }
    record.bound.push({ id: as, amount: 1 });
    player.getInventory().deleteAtSlot(slot, 1);
    player.getInventory().addItem(Common.newItem(as));
  }
  Common.did(player, "bind");
  Common.message(player, "You bind it to yourself. It will be with you on every floor from now on.");
}
function askToDestroy(player, old, slot) {
  const shut = () => player.getPacketSender().sendInterfaceRemoval();
  Common.api.sendMultiChatboxPrompt(player, "Destroy this? You won't get it back on the next floor.", "Yes, destroy it", () => {
    shut();
    const item = player.getInventory().getItems()[slot], record = Record.recordOf(player);
    if (item?.getId() !== Things.item(old)) return;
    player.getInventory().deleteAtSlot(slot, item.getAmount());
    if (record.ammo?.id === old) record.ammo = null;
    const at = record.bound.findIndex(({ id }) => id === old);
    if (at >= 0) record.bound.splice(at, 1);
    Common.message(player, "It crumbles to nothing.");
  }, "No, keep it", shut);
}

function act(event) {
  if (event.handled || !floorOf(event.player)) return;
  const old = Things.oldItem(event.itemId);
  if (event.option === "Bind") bind(event.player, old, event.slot);
  else if (event.option === "Destroy" && isBound(old)) askToDestroy(event.player, old, event.slot);
  else return;
  event.handled = true;
}
const attach = (api) => api.onItemAction(act);

module.exports = { attach, bind, isBound, versions, MOST_AMMO };
