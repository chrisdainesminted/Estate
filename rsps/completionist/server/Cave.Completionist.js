/** The hidden cave under the temple: everybody gets one of their own, with the spring as they left it. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Place = require("./Place.Completionist");
const { Shadow } = require("./Shadow.Completionist");
const { RUNES, STAGES } = require("./Rules.Completionist");
const Islands = require("../home/Islands.Home");

const CHUNKS = 8, SCENERY = 10, CLIMB_DOWN = 827, CLIMB_UP = 828;
/** The tile in front of the lid, back in the temple. */
const OUTSIDE = Islands.world([Islands.HATCH.at[0], Islands.HATCH.at[1] - 2]);
const outside = () => new Common.core.Location(OUTSIDE[0], OUTSIDE[1], 0);

let CaveArea = null;
const areaClass = () => CaveArea ??= class SpringCave extends Common.core.TemplatedInstanceArea {
  pluginName = "Completionist";
  constructor() {
    super(CHUNKS, CHUNKS);
    this.copySquare(CHUNKS, Place.SQUARE.x * CHUNKS, Place.SQUARE.y * CHUNKS, 0, 0, 0, 0, 0);
    this.things = new Map();
  }
  getName() { return "The Golden spring"; }
  isMulti() { return false; }
  at(x, y) { return this.tile(x, y, 0); }
  /** Puts one of our things in its place, in place of what was there. */
  put(name, id, [x, y], size) {
    const { GameObject, ObjectManager } = Common.core, half = (size - 1) / 2, before = this.things.get(name);
    if (before) ObjectManager.deregister(before, true);
    const object = new GameObject(id, this.at(x - half, y - half), SCENERY, 0, this);
    ObjectManager.register(object, true);
    this.things.set(name, object);
  }
  /** Shows the spring and its three holders as far as somebody has come. */
  furnish(quest) {
    const awake = quest.stage !== STAGES.RUNES;
    this.put("spring", awake ? Place.SPRING : Place.SLEEPING, Place.MIDDLE, Place.SPRING_SIZE);
    RUNES.forEach(({ key }, i) => this.put(key, awake || quest.placed.includes(key) ? Place.lit(i) : Place.HOLDER, Place.HOLDERS[i], 1));
  }
  /** Calls the player's shadow out of the spring. */
  wake(player, won) { this.shadow = new Shadow(player, this, { won }); }
  destroy() {
    if (this.isDestroyed()) return;
    this.shadow?.end();
    super.destroy();
  }
  postLeave(mobile, logout) {
    const player = mobile.isPlayer?.() ? mobile.getAsPlayer() : null;
    if (player) this.shadow?.end();
    super.postLeave(mobile, logout);
    if (player && logout) player.setLocation?.(outside());
  }
};
const caveOf = (player) => { const area = player?.getPrivateArea?.(); return CaveArea && area instanceof CaveArea ? area : null; };

/** Plays a climb and moves somebody once it is over. */
function climb(player, animation, go) {
  if (player.climbsCave) return;
  player.climbsCave = true;
  player.getMovementQueue().reset();
  player.performAnimation(new Common.core.Animation(animation));
  Common.later(1, () => { player.climbsCave = false; if (player.isRegistered() && player.getHitpoints() > 0) go(); });
}
function enter(player, quest) {
  climb(player, CLIMB_DOWN, () => {
    if (player.getPrivateArea()) return;
    const area = new (areaClass())();
    area.enter(player);
    player.moveTo(area.at(...Place.ARRIVAL));
    area.furnish(quest);
  });
}
const leave = (player) => climb(player, CLIMB_UP, () => { if (caveOf(player)) player.moveTo(outside()); });

function attach(api) {
  api.onCustomEvent("persistence:snapshot", ({ player, save }) => { if (caveOf(player)) save.setPosition(outside()); });
  // A shadow can't kill anybody for good: they wake at the edge of the cave, with all they had.
  api.onShouldDropItemsOnDeath((event) => { if (caveOf(event.player)) event.shouldDrop = false; });
  api.onPlayerDeath((event) => {
    const { player } = event, area = caveOf(player);
    if (!area) return;
    area.shadow?.end();
    player.resetAttributes();
    player.moveTo(area.at(...Place.ARRIVAL));
    player.sendMessage("Your shadow sinks back into the spring, and you wake at the edge of the cave.");
    event.handled = true;
  });
}

module.exports = { enter, leave, caveOf, attach };
