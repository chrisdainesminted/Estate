/** What somebody has found and doesn't hold yet: it goes into their pack, else into their bank, else it waits for them. */
const path = require("path");
const Bank = require("./Bank.Prestige");

/** Where what's in the pack is lost on the way out. */
const lockedIn = (player) => Boolean(require("../dungeoneering/Floor.Dungeoneering").floorOf(player) || require(path.join(__dirname, "../..", "minigames/gauntlet/RunState.Gauntlet")).runOf(player));

/**
 * `item` waits under the player's own `key`. `full(count)` tells them it does, and `got(count, inBank)` that they have
 * it. With `together`, all of it goes at once, and with `banked` straight to the bank.
 */
function makeOwed({ api, key, item, full, got, together = false, banked = false, locked = lockedIn }) {
  const { core } = api, told = new WeakSet(), owed = (player) => player.getAttribute(key) ?? 0;
  api.persistAttribute(key, 0);
  return {
    add: (player, count) => { if (count) player.setAttribute(key, owed(player) + count); },
    hand(player) {
      const waiting = owed(player);
      // The bank is safe wherever they are, for those who have one.
      if (!waiting || (!(banked && !Bank.hasNoBank(api, player)) && locked(player))) return;
      const pack = player.getInventory(), fits = !banked && (pack.getFreeSlots() > 0 || (together && pack.contains(item))), spot = fits ? { to: pack } : Bank.spotFor(api, player, item, { any: true });
      if (!spot) {
        if (!told.has(player)) player.sendMessage(full(waiting));
        return void told.add(player);
      }
      told.delete(player);
      const count = together ? waiting : 1;
      player.setAttribute(key, waiting - count);
      spot.to.add(new core.Item(item, count), true);
      player.sendMessage(got(count, !fits));
    },
  };
}

module.exports = { makeOwed, lockedIn };
