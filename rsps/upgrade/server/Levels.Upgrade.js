/**
 * The level an item has, which the item itself carries wherever it goes. Charging, repairing or growing into
 * something else makes some items anew, without it: `look` then gives the new one what the old one had.
 */
const Rules = require("./Rules.Upgrade");

/** What an item carries: its level, a mark no other item has, and the perks of an ascended weapon. */
const LEVEL = "upgrade2010:level", MARK = "upgrade2010:mark", PERKS = "upgrade2010:perks";
let core;
const kinds = new Map();
/** What each player carried last time: every upgraded item, and how many there were of each thing that can be. */
const last = new WeakMap();

const levelOf = (item) => { const level = item?.getMetaValue?.(LEVEL); return Number.isInteger(level) ? Math.max(0, Math.min(Rules.ASCENDED, level)) : 0; };
const plainId = (id) => core.ItemDefinition.unnotedId(id);
/** What the ring makes of an item, bank note or not: see `classify` in the rules. */
function kindOf(id) {
  if (!kinds.has(id)) {
    const item = core.ItemDefinition.forId(plainId(id));
    kinds.set(id, Rules.classify({ name: item.getName(), slot: item.getEquipmentType().getSlot(), level: Math.max(0, ...(item.getRequirements() ?? [])), bonuses: item.getBonuses(), stacks: item.isStackable(), price: item.getGuidePrice() }));
  }
  return kinds.get(id);
}
function setLevel(item, level) {
  item.setMetaValue(LEVEL, level || undefined);
  item.setMetaValue(MARK, level ? item.getMetaValue(MARK) ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}` : undefined);
}

const perksOf = (item) => (levelOf(item) === Rules.ASCENDED ? Rules.perksIn(item.getMetaValue(PERKS), Rules.styleOf(kindOf(item.getId()))) : []);
const addPerk = (item, key) => item.setMetaValue(PERKS, [...perksOf(item).map((one) => one.key), key].join(","));

/** Makes an item plain, for good: nothing it turns into has its level any more. */
function clear(player, item) {
  last.get(player)?.marked.delete(item.getMetaValue(MARK));
  setLevel(item, 0);
  item.setMetaValue(PERKS, undefined);
}

const held = (container) => (container?.getItems() ?? []).filter((item) => item && item.getId() > 0 && item.getAmount() > 0);
const carriedBy = (player) => [player.getInventory(), player.getEquipment()];
const isIn = (what, mark) => { try { return Boolean(JSON.stringify(what)?.includes(mark)); } catch { return false; } };
/** Whether an item with this mark is anywhere at all: with any player, in a bank, in a trade, on the ground, or in a bag or something else that one of these keeps. */
function exists(mark) {
  const has = (container) => held(container).some((item) => isIn(item.getMeta(), mark));
  for (const player of core.World.getPlayers()) if (player && [...carriedBy(player), ...player.getBanks(), player.getTrading?.()?.getContainer()].some(has)) return true;
  // What a player keeps elsewhere is among their attributes.
  if ([...core.World.getPlayers()].some((player) => player?.attributes && [...player.attributes.values()].some((value) => value && typeof value === "object" && isIn(value, mark)))) return true;
  return [...(core.World.getItems?.() ?? [])].some((ground) => isIn(ground?.getItem?.()?.getMeta?.(), mark));
}

/** Moves the level of anything that turned into something else since the last tick. Answers whether it did. */
function look(player) {
  const before = last.get(player), marked = new Map(), counts = new Map(), plain = [];
  for (const container of carriedBy(player)) {
    for (const item of held(container)) {
      const level = levelOf(item);
      if (level) marked.set(item.getMetaValue(MARK), { id: item.getId(), level, perks: item.getMetaValue(PERKS) });
      if (!kindOf(item.getId())) continue;
      counts.set(item.getId(), (counts.get(item.getId()) ?? 0) + 1);
      if (!level) plain.push({ item, container });
    }
  }
  let moved = false;
  for (const [mark, old] of before?.marked ?? []) {
    if (marked.has(mark)) continue;
    const name = core.ItemDefinition.forId(old.id).getName();
    const now = plain.find(({ item }) => item.getId() !== old.id && plainId(item.getId()) !== plainId(old.id) && !levelOf(item) && counts.get(item.getId()) > (before.counts.get(item.getId()) ?? 0) && Rules.related(name, core.ItemDefinition.forId(item.getId()).getName()));
    if (!now || exists(mark)) continue;
    const group = kindOf(now.item.getId()).group, level = Rules.carried(old.level, kindOf(old.id)?.group ?? group, group);
    if (!level) continue;
    now.item.setMetaValue(MARK, mark);
    setLevel(now.item, level);
    now.item.setMetaValue(PERKS, old.perks);
    marked.set(mark, { id: now.item.getId(), level, perks: old.perks });
    now.container.refreshItems();
    if (now.container === player.getEquipment()) core.BonusManager.update(player);
    if (level < old.level) player.sendMessage(`Your ${now.item.getDefinition().getName()} keeps some of what the ${name} had: it is <col=6a1fa0>${Rules.named(now.item.getDefinition().getName(), level)}</col> now.`);
    moved = true;
  }
  last.set(player, { marked, counts });
  return moved;
}

/** Adds what the levels and perks of worn items bring to the worn totals. Tools only get faster: see Tools.Upgrade.js. */
function strengthen({ player, bonuses }) {
  let more;
  for (const item of held(player.getEquipment())) {
    const level = levelOf(item);
    if (!level || !kindOf(item.getId()) || Rules.isTool(kindOf(item.getId()))) continue;
    more ??= bonuses.map(() => 0);
    Rules.extra(item.getDefinition().getBonuses(), level).forEach((bonus, at) => { more[at] += bonus; });
    Rules.flat(perksOf(item)).forEach((bonus, at) => { more[at] += bonus; });
  }
  more?.forEach((bonus, at) => { if (bonus) bonuses[at] = Rules.rounded(bonuses[at] + bonus, at); });
}

/** What the perks of somebody's worn weapon bring, as fourteen bonuses, or null. */
function perksWorn(player) {
  const perks = held(player.getEquipment()).flatMap(perksOf);
  return perks.length ? Rules.flat(perks) : null;
}

/** Every upgraded item in a container, as [slot, item, level]. */
const listOf = (items) => items.flatMap((item, slot) => { const level = levelOf(item); return level && item.getAmount() > 0 ? [[slot, item.getId(), level]] : []; });

module.exports = { LEVEL, MARK, PERKS, levelOf, setLevel, perksOf, addPerk, clear, kindOf, plainId, look, strengthen, perksWorn, listOf, held, init: (given) => { core = given; kinds.clear(); } };
