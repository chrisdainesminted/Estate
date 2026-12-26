/** Items and places, the way Summoning asks for them. Every number is a 2010 one. */
const dungeons = require("./Dungeons.Summoning");
const Common = dungeons("Common"), Dungeon = dungeons("Things");

/** Up to here both games have the same things under the same numbers, so the world's own are used. */
const SHARED = 11000;
const item = (id) => (id < SHARED ? id : Dungeon.item(id));
const oldItem = (id) => (id < SHARED ? id : Dungeon.oldItem(id));
/** Whether an item, by its number in this world, is one of Summoning's own: a pouch, a scroll, a charm or a part. */
const OWN = [12000, 14700];
const isSummoning = (id) => id >= SHARED && Dungeon.oldItem(id) >= OWN[0] && Dungeon.oldItem(id) < OWN[1];
const gfx = Dungeon.gfx, object = Dungeon.object, idOf = Dungeon.idOf;
const make = (id, amount = 1) => new Common.core.Item(item(id), amount);
const nameOf = (id) => Common.core.CacheDefinitions.getItem(item(id))?.name ?? "";

const count = (player, id) => player.getInventory().getAmount(item(id));
const take = (player, id, amount = 1) => player.getInventory().delete(item(id), amount);
/** Leaves something on the ground that only its owner sees at first. */
const drop = (player, id, amount, location, options) => Common.core.ItemOnGroundManager.registerLocation(player, make(id, amount), location, player.getPrivateArea(), options);
/** Puts something in the pack, and what doesn't fit at the player's feet. */
function give(player, id, amount = 1) {
  const inventory = player.getInventory(), stacks = make(id).getDefinition().isStackable();
  const fits = stacks ? (inventory.getFreeSlots() || count(player, id) ? amount : 0) : Math.min(amount, inventory.getFreeSlots());
  if (fits) inventory.addItem(make(id, fits));
  if (stacks && !fits) drop(player, id, amount, player.getLocation().clone());
  else for (let left = amount - fits; left > 0; left--) drop(player, id, 1, player.getLocation().clone());
}
/** Whether an item, by its number in this world, may be put in the bank from here. */
const mayBank = (player, id) => !Common.core.ItemDefinition.forId(id).isNoted() && Common.api.emitCanBankItem(player, new Common.core.Item(id, 1)) !== false;
/** Whether somebody has a bank to send things to. An Ultimate Ironman has none, and is told so. */
const hasBank = (player) => Common.api.emitCanBank(player, "familiar") !== false;
/** Puts items, by their number in this world, straight in the bank. Answers whether there was room. */
function bank(player, id, amount) {
  const { Bank, Item } = Common.core, tab = player.getBank(Bank.getTabForItem(player, id));
  const before = tab.getAmount(id);
  if (!before && !tab.getFreeSlots()) return false;
  tab.add(new Item(id, amount), false);
  const added = tab.getAmount(id) - before;
  if (added === amount) return true;
  if (added > 0) tab.delete(id, added);
  return false;
}
/** Asks to pick one of some items. `plain`: they are this world's numbers already. */
function choose(player, title, ids, chosen, plain = false) {
  const { CreationMenu } = Common.core, known = new Map(ids.map((id) => [plain ? id : item(id), id]));
  player.getPacketSender().sendCreationMenu(new CreationMenu(title, [...known.keys()], { execute: (id) => { if (known.has(id)) chosen(known.get(id)); } }, { maxAmount: 1 }));
}
function teleport(player, x, y) {
  const { Location, TeleportHandler, TeleportType } = Common.core, to = new Location(x, y, 0);
  if (!TeleportHandler.checkReqs(player, to)) return false;
  TeleportHandler.teleport(player, to, TeleportType.NORMAL, false);
  return true;
}
const poisoned = (player) => player.getPoisonDamage() > 0 || player.isVenomed?.() === true;
function cure(player) { player.setPoisonDamage(0); player.setVenomed?.(false); }

module.exports = { SHARED, isSummoning, item, oldItem, gfx, object, idOf, make, nameOf, count, take, give, drop, mayBank, hasBank, bank, choose, teleport, poisoned, cure };
