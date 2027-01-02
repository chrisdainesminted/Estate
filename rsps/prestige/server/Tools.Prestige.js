/**
 * The tools a pet keeps for its owner. While it's with them, every skill finds those tools as if they
 * were in the pack: the pack says it has them, and one that gets used up leaves the pet.
 */
const TOOLS = "prestige2010:tools", ROOM = 30;
const METALS = ["Bronze", "Iron", "Steel", "Black", "Mithril", "Adamant", "Rune", "Dragon"];
/** Plain tools only. Infernal and crystal ones hold charges, which the game looks for in the pack itself. */
const NAMES = [
  ...METALS.map((metal) => `${metal} axe`), ...METALS.map((metal) => `${metal} pickaxe`),
  "Harpoon", "Barb-tail harpoon", "Dragon harpoon", "Small fishing net", "Big fishing net", "Fishing rod", "Fly fishing rod", "Oily fishing rod", "Barbarian rod", "Lobster pot",
  "Hammer", "Saw", "Knife", "Chisel", "Tinderbox", "Needle", "Shears", "Glassblowing pipe", "Pestle and mortar",
  "Ring mould", "Amulet mould", "Necklace mould", "Bracelet mould", "Holy mould", "Unholy mould", "Sickle mould", "Tiara mould", "Bolt mould", "Ammo mould",
  "Spade", "Rake", "Seed dibber", "Secateurs", "Magic secateurs", "Gardening trowel", "Insect net", "Magic insect net", "Teasing stick", "Noose wand",
];
/** Tools somebody uses on something in their pack. The rest work where you stand: at a tree, a rock, an anvil. */
const IN_HAND = ["Knife", "Chisel", "Needle", "Glassblowing pipe", "Pestle and mortar", "Tinderbox", "Shears", "Hammer", "Saw"];

let kinds = new Set(), inHand = [];
/** `idOf(name)` answers the game's number for a thing, or nothing. */
function learn(idOf) {
  const known = (names) => names.map(idOf).filter((id) => id > 0);
  kinds = new Set(known(NAMES));
  inHand = known(IN_HAND);
}
const isTool = (id) => kinds.has(id);
const kept = (player) => player.getAttribute(TOOLS) ?? [];
const keeps = (player, id) => kept(player).includes(id);
const set = (player, tools) => player.setAttribute(TOOLS, tools);

/** Why the pet won't take one, or null. */
function refuses(player, id) {
  if (!isTool(id)) return "Your pet only keeps plain skilling tools.";
  if (keeps(player, id)) return "Your pet already keeps one of those.";
  return kept(player).length >= ROOM ? "Your pet can't carry any more tools." : null;
}
/** Moves one from the pack to the pet. Answers why not, or null. The pet only remembers which tool it was, so an upgraded one would lose its level. */
function store(player, slot) {
  const pack = player.getInventory(), item = pack.getItems()[slot], id = item?.getId() ?? -1;
  const no = refuses(player, id) ?? (item.getMetaValue?.("upgrade2010:level") > 0 ? "Your pet can't keep an upgraded tool. Carry or wield it, and it works all the same." : null);
  if (no) return no;
  pack.deleteAtSlot(slot, 1);
  set(player, [...kept(player), id]);
  return null;
}
function lose(player, id) {
  const tools = [...kept(player)], at = tools.indexOf(id);
  if (at < 0) return false;
  tools.splice(at, 1);
  set(player, tools);
  return true;
}
/** Gives one back. Answers why not, or null. */
function take(player, id, Item) {
  if (player.getInventory().getFreeSlots() < 1) return "You have no room for it in your pack.";
  if (lose(player, id)) player.getInventory().add(new Item(id, 1), true);
  return null;
}

/** Has a player's own pack count what their pet keeps, for as long as `helps(player)`. */
function lend(player, helps) {
  const pack = player.getInventory();
  if (pack.impLends) return;
  pack.impLends = true;
  const has = (id) => isTool(id) && keeps(player, id) && helps(player);
  for (const name of ["contains", "containsNumber"]) {
    const inPack = pack[name];
    pack[name] = function (id) { return inPack.call(this, id) || has(id); };
  }
  // Whatever takes a tool that isn't in the pack itself takes the pet's, so nothing is ever got for nothing.
  const remove = pack.deleteItemContainer;
  pack.deleteItemContainer = function (item, slot, ...more) {
    if (slot < 0 && item.getAmount() > 0 && has(item.getId())) lose(player, item.getId());
    return remove.call(this, item, slot, ...more);
  };
}
/** The tools in the pet's hands that could be used on something. */
const toolsInHand = (player) => inHand.filter((id) => keeps(player, id));

module.exports = { TOOLS, ROOM, NAMES, learn, isTool, kept, refuses, store, take, lend, toolsInHand };
