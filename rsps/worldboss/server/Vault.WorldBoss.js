/** The staircase that opens under a beaten world boss, and the vault it leads to, with his casket. Everybody opens their own: others don't see it open. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const { climb } = require("../completionist/Cave.Completionist");
const { NEED } = require("./Rules.WorldBoss");

/** Five minutes, and a word a minute before the end. */
const STAYS = 500, LAST = 100, SCENERY = 10, DOWN = 827, UP = 828, SETTLE = 2;
/** Everything in it that can be used is so many tiles wide, and is put down by its south-west one. */
const WIDE = 3, corner = ([x, y]) => [x - (WIDE - 1) / 2, y - (WIDE - 1) / 2];

class Vault {
  /**
   * `boss`: one of Rules.WorldBoss.js. `place`: where he fights and what is under it, as Place.WorldBoss.js has it. `loot`: { waits(player), open(player) }:
   * whether their casket is still shut, and opening it. `players()`: everybody in the game. `shut()` once the stairs are gone.
   */
  constructor({ boss, place, loot, players, shut }) {
    Object.assign(this, { boss, place, loot, players, shut, open: false });
  }
  thing(id, [x, y], turn = 0) { return new Common.core.GameObject(id, new Common.core.Location(x, y, 0), SCENERY, turn, null); }
  /** Turned so that the steps show from where everybody arrives. */
  get stairs() { const { THINGS, MIDDLE, world } = this.place; return this.thing(THINGS.opening, world(corner(MIDDLE)), 2); }
  get stone() { const { LID, MIDDLE, world } = this.place; return this.thing(LID, world(MIDDLE)); }
  within(player) { const at = player.getLocation(), z = this.place.VAULT_ZONE; return at.getZ() === 0 && at.getX() >= z.minX && at.getX() <= z.maxX && at.getY() >= z.minY && at.getY() <= z.maxY; }
  here() { return this.players().filter((player) => player.isRegistered() && this.within(player)); }
  put(player, tile) { player.moveTo(new Common.core.Location(...tile, 0)); }
  swap(before, after) {
    const { ObjectManager } = Common.core;
    ObjectManager.deregister(before, true);
    ObjectManager.register(after, true);
  }

  /** The stone slides away. Whoever stood on it steps aside. */
  begin() {
    if (this.open) return;
    this.open = true;
    const { MIDDLE, ABOVE, world } = this.place, [mx, my] = world(MIDDLE), half = (WIDE - 1) / 2;
    for (const player of this.players()) {
      const at = player.getLocation();
      if (at.getZ() === 0 && Math.abs(at.getX() - mx) <= half && Math.abs(at.getY() - my) <= half) this.put(player, world(ABOVE));
    }
    this.swap(this.stone, this.stairs);
    this.round = {};
    const { round } = this, still = (act) => () => { if (this.open && this.round === round) act(); };
    Common.later(STAYS - LAST, still(() => { for (const player of this.players()) if (this.loot.waits(player)) player.sendMessage(`<col=b03000>The stairs under ${this.boss.under} close in one minute, and your casket is still shut.</col>`); }));
    Common.later(STAYS, still(() => this.end()));
  }
  /** It closes, and nobody stays below. */
  end() {
    if (!this.open) return;
    this.open = false;
    const { ABOVE, world } = this.place;
    for (const player of this.here()) { this.put(player, world(ABOVE)); player.sendMessage("The stairs close behind you."); }
    this.swap(this.stairs, this.stone);
    this.shut();
  }

  /** Shows somebody their own casket, open or shut. */
  dress(player) {
    const { THINGS, MIDDLE, below } = this.place;
    if (!player.isRegistered() || !this.within(player)) return;
    player.getPacketSender().sendObject(this.thing(this.loot.waits(player) ? THINGS.casket : THINGS.opened, below(corner(MIDDLE))));
  }
  arrive(player) {
    const { ABOVE, world } = this.place;
    if (!this.open) return void Common.later(1, () => { if (!this.open && player.isRegistered() && this.within(player)) this.put(player, world(ABOVE)); });
    Common.later(SETTLE, () => this.dress(player));
  }
  /** Somebody clicked something. Answers whether it was one of ours. */
  use(player, id) {
    const { THINGS, BELOW, ABOVE, world, below } = this.place;
    if (id === THINGS.opening) { if (this.open) climb(player, DOWN, () => { if (this.open) this.put(player, below(BELOW)); }); }
    else if (id === THINGS.stairs) climb(player, UP, () => this.put(player, world(ABOVE)));
    else if (id === THINGS.casket || id === THINGS.opened) this.unlock(player);
    else return false;
    return true;
  }
  unlock(player) {
    if (!this.loot.waits(player)) return void player.sendMessage(`${this.place.STUCK} It takes ${NEED} damage to ${this.boss.name} to open it, once each time he falls.`);
    if (player.busy()) return;
    player.getMovementQueue().reset();
    if (this.loot.open(player)) this.dress(player);
  }
}

module.exports = { Vault, STAYS };
