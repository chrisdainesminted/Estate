/** The hidden cave under the temple: everybody gets one of their own, with the spring as they left it. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Place = require("./Place.Completionist");
const Area = require("./Area.Completionist");
const { Shadow, Figure } = require("./Shadow.Completionist");
const { RUNES, STAGES } = require("./Rules.Completionist");
const Islands = require("../home/Islands.Home");

const TILES = 64, CLIMB_DOWN = 827, CLIMB_UP = 828;
/** The tile in front of the lid, back in the temple. */
const OUTSIDE = Islands.world([Islands.HATCH.at[0], Islands.HATCH.at[1] - 2]);

let CaveArea = null;
const areaClass = () => CaveArea ??= class SpringCave extends Area.base() {
  constructor() { super([Place.SQUARE.x * TILES, Place.SQUARE.y * TILES], OUTSIDE); }
  getName() { return "The Golden spring"; }
  isMulti() { return false; }
  /** Shows the spring and its three pedestals as far as somebody has come. */
  furnish(quest) {
    this.spring([STAGES.SHADOW, STAGES.SOULS, STAGES.DIP, STAGES.DONE].includes(quest.stage));
    RUNES.forEach(({ key }, i) => this.light(i, quest.placed.includes(key)));
  }
  spring(awake) { this.put("spring", awake ? Place.SPRING : Place.SLEEPING, Place.MIDDLE, Place.SPRING_SIZE); }
  light(i, on) { this.put(RUNES[i].key, on ? Place.lit(i) : Place.holder(i), Place.HOLDERS[i], 1); }
  /** Somebody stands at the spring, all black. */
  haunt(player) { this.figure ??= new Figure(player, this); return this.figure; }
  clear() { this.figure?.end(); this.figure = null; }
  /** Calls the player's shadow out of the spring. With `waits` it only stands there, as clear as day, until its `rise`. */
  wake(player, won, waits) { this.clear(); this.shadow = new Shadow(player, this, { won, waits }); return this.shadow; }
  ended() { this.shadow?.end(); this.clear(); }
  /** A shadow can't kill anybody for good: they wake at the edge of the cave, with all they had. */
  died(player) {
    this.shadow?.end();
    player.moveTo(this.at(...Place.ARRIVAL));
    player.sendMessage("Your shadow sinks back into the spring, and you wake at the edge of the cave.");
  }
};
const caveOf = (player) => { const area = Area.areaOf(player); return CaveArea && area instanceof CaveArea ? area : null; };

/** Plays a climb and moves somebody once it is over. */
function climb(player, animation, go) {
  if (player.climbsCave) return;
  player.climbsCave = true;
  player.getMovementQueue().reset();
  player.performAnimation(new Common.core.Animation(animation));
  Common.later(1, () => { player.climbsCave = false; if (player.isRegistered() && player.getHitpoints() > 0) go(); });
}
/** `then(area)` once they are in. */
function enter(player, quest, then) {
  climb(player, CLIMB_DOWN, () => {
    const area = new (areaClass())();
    if (!Area.enter(player, area, Place.ARRIVAL)) return;
    area.furnish(quest);
    then?.(area);
  });
}
const leave = (player) => climb(player, CLIMB_UP, () => Area.leave(player));

module.exports = { enter, leave, climb, caveOf };
