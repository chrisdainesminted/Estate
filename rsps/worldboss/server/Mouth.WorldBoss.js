/** The mouth of Skarn's cave, which opens somewhere else in the Wilderness each time. All that anybody hears is a hint. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const { climb } = require("../completionist/Cave.Completionist");
const Den = require("./Den.WorldBoss");

const SCENERY = 10, IN = 827, OUT = 828;

class Mouth {
  /** `state`: something that is kept, where `spot` is the number of the last place, so that it never opens there twice in a row. `players()`: everybody in the game. */
  constructor({ state, players, random = Math.random }) { Object.assign(this, { state, players, random, open: false }); }
  get spot() { return Den.MOUTHS[this.state.spot] ?? Den.MOUTHS[0]; }
  get hint() { return `The ground shakes ${this.spot.hint}.`; }
  get rock() { const { GameObject, Location } = Common.core; return new GameObject(Den.MOUTH, new Location(...this.spot.at, 0), SCENERY, 0, null); }
  put(player, tile) { player.moveTo(new Common.core.Location(...tile, 0)); }

  begin() {
    if (this.open) return;
    const others = Den.MOUTHS.map((_, i) => i).filter((i) => i !== this.state.spot);
    this.state.spot = others[Math.floor(this.random() * others.length)];
    this.open = true;
    const { at: [x, y] } = this.spot;
    // Nobody ends up inside of it.
    for (const player of this.players()) { const here = player.getLocation(); if (here.getZ() === 0 && here.getX() >= x && here.getX() < x + 3 && here.getY() >= y && here.getY() < y + 3) this.out(player); }
    Common.core.ObjectManager.register(this.rock, true);
  }
  /** It falls shut, and whoever is still inside is outside again. */
  end() {
    if (!this.open) return;
    this.open = false;
    Common.core.ObjectManager.deregister(this.rock, true);
    for (const player of this.players()) if (this.holds(player)) { this.out(player); player.sendMessage("The cave falls in, and you just get out."); }
  }
  /** Whether somebody is in the cave, or in the crypt under it. */
  holds(player) {
    const at = player.getLocation(), [x, y] = [at.getX(), at.getY()];
    return at.getZ() === 0 && [Den.ZONE, Den.VAULT_ZONE].some((zone) => x >= zone.minX && x <= zone.maxX && y >= zone.minY && y <= zone.maxY);
  }
  out(player) { this.put(player, this.spot.step); }
  /** Somebody clicked something. Answers whether it was one of ours. */
  use(player, id) {
    if (id === Den.MOUTH) climb(player, IN, () => { if (this.open) this.put(player, Den.world(Den.ARRIVAL)); });
    else if (id === Den.OUT) climb(player, OUT, () => this.out(player));
    else return false;
    return true;
  }
}

module.exports = { Mouth };
