/**
 * What the oak owes everybody. It is written in a file before anything is handed over, each thing with a number of its own. A player's own save
 * says which numbers they have had, and is written together with their pack and bank: so after a crash neither can be ahead of the other, and
 * nothing is lost or given twice. What a player had is taken out of the file as they next log in, when their save is sure to hold it.
 */
const fs = require("fs");
const path = require("path");

const HAD = "oak2010:had", PET = "pet";

class Owed {
  constructor(file) {
    this.file = file;
    this.all = { next: 1, owed: {}, ...(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {}) };
  }
  keep() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(`${this.file}.new`, JSON.stringify(this.all));
    fs.renameSync(`${this.file}.new`, this.file);
  }
  /** `list`: [{ name, things: [[item, count]…], pet }]. All of it is written at once. */
  add(list) {
    for (const { name, things, pet } of list) {
      const more = [...things.map(([item, count]) => ({ n: this.all.next++, item, count })), ...(pet ? [{ n: this.all.next++, item: PET, count: 1 }] : [])];
      if (more.length) this.all.owed[name] = [...(this.all.owed[name] ?? []), ...more];
    }
    this.keep();
  }
  /** What somebody hasn't had yet, by the numbers in their save. */
  waiting(name, had) { return (this.all.owed[name] ?? []).filter(({ n }) => !had.includes(n)); }
  /** Somebody comes back: what their save says they had is off the list. */
  clear(name, had) {
    const mine = this.all.owed[name], left = mine?.filter(({ n }) => !had.includes(n));
    if (!mine || left.length === mine.length) return;
    if (left.length) this.all.owed[name] = left; else delete this.all.owed[name];
    this.keep();
  }
}

/** Into the pack, unless what is in it is lost where they are; else to the bank. Answers where it went, or null with no room anywhere. */
function put(api, player, id, count, safe) {
  const { core } = api, Bank = require("../prestige/Bank.Prestige"), { note, noteTemplate, stackability } = core.CacheDefinitions.getItem(id);
  // Several of a kind come as bank notes.
  const as = count > 1 && stackability !== 1 && !(noteTemplate >= 0) && note > 0 ? note : id, piles = core.CacheDefinitions.getItem(as).stackability === 1, pack = player.getInventory();
  if (safe && (pack.getFreeSlots() > 0 || (piles && pack.contains(as))) && pack.getAmount(as) + count <= 2 ** 31 - 1) { pack.add(new core.Item(as, count), true); return "pack"; }
  const spot = Bank.spotFor(api, player, id, { any: true });
  if (!spot || (spot.to === pack && (!safe || (count > 1 && !spot.notes && stackability !== 1))) || spot.to.getAmount(spot.id) + count > 2 ** 31 - 1) return null;
  spot.to.add(new core.Item(spot.id, count), true);
  return spot.to === pack ? "pack" : "bank";
}

module.exports = { Owed, put, HAD, PET };
