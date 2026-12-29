/**
 * What the world bosses still owe somebody: the casket underground they haven't opened, one of their own that is just
 * bursting open, or a kill that counts from while they were away. It is kept in the same file as the kills that wake them, so nothing is
 * lost when somebody leaves or the server restarts.
 */
const VAULT = "vault", OWN = "own", KILL = "kill", PET = "pet";

class Owed {
  /** `all`: everything in that file, and `keep(all)` writes it. */
  constructor(all, keep) {
    this.all = all;
    this.keep = () => keep(all);
    all.owed ??= {};
  }
  of(name) { return this.all.owed[name] ?? []; }
  names() { return Object.keys(this.all.owed); }
  add(name, ...things) {
    if (!things.length) return;
    this.all.owed[name] = [...this.of(name), ...things];
    this.keep();
  }
  first(name, kind) { return this.of(name).find((one) => one.kind === kind); }
  /** Takes these off the list, and answers those that were still on it: what isn't, has been handed out already. */
  take(name, wanted = () => true) {
    const mine = this.of(name), out = mine.filter(wanted);
    if (!out.length) return out;
    const left = mine.filter((one) => !out.includes(one));
    if (left.length) this.all.owed[name] = left; else delete this.all.owed[name];
    this.keep();
    return out;
  }
}

module.exports = { Owed, VAULT, OWN, KILL, PET };
