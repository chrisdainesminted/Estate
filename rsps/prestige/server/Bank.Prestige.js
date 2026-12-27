/** Where things go when something of ours takes them: to the bank or, for an Ultimate Ironman, who has none, into the pack as bank notes. */
function hasNoBank(api, player) {
  const query = { player, mode: "none" };
  api.emitCustomEvent("ironman:mode", query);
  return query.mode === "ultimate";
}
/**
 * Where some of an item would go, `{ to, id, notes }`, or null when there's nowhere for it. With
 * `any`, an Ultimate Ironman gets what has no bank note as it is. One with `meta`, such as charges, never joins a pile.
 */
function spotFor(api, player, item, { any = false, meta = null } = {}) {
  const { core } = api, { note, noteTemplate, stackability } = core.CacheDefinitions.getItem(item), isNote = noteTemplate >= 0;
  if (!hasNoBank(api, player)) {
    const id = isNote ? note : item, to = player.getBank(core.Bank.getTabForItem(player, id));
    return to.getFreeSlots() > 0 || (!meta && to.contains(id)) ? { to, id, notes: false } : null;
  }
  const notes = stackability !== 1 && !isNote && note > 0;
  if (!notes && !any) return null;
  const to = player.getInventory(), id = notes ? note : item, piles = notes || isNote || stackability === 1;
  return to.getFreeSlots() > 0 || (piles && !meta && to.contains(id)) ? { to, id, notes } : null;
}

module.exports = { hasNoBank, spotFor };
