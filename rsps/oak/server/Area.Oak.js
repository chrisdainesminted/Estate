/** The clearing of the Hollow Oak: a copy for one to three players, where a death costs nothing and from where one always gets back out. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const { CORNER, CHUNKS, ARRIVAL, OUTSIDE, SIZE, TREE } = require("./Place.Oak");

const CHUNK = 8, BLOCKED = 0x200000;
let OakArea = null;

/** It can only be made once the game is there. */
const base = () => OakArea ??= class OakArea extends Common.core.TemplatedInstanceArea {
  pluginName = "HollowOak";
  constructor() {
    super(CHUNKS, CHUNKS);
    this.copySquare(CHUNKS, CORNER[0] / CHUNK, CORNER[1] / CHUNK, 0, 0, 0, 0, 0);
    // Nobody walks through the oak.
    for (let x = 0; x < SIZE; x++) for (let y = 0; y < SIZE; y++) { const tile = this.at(TREE[0] + x, TREE[1] + y); this.setClip(tile, this.getClip(tile) | BLOCKED); }
  }
  at(x, y) { return this.tile(x, y, 0); }
  placeOf(mobile) { const at = mobile.getLocation(); return [at.getX() - this.getBaseX(), at.getY() - this.getBaseY()]; }
  open(x, y) { return !Common.core.RegionManager.blocked(this.at(x, y), this); }
  counts(player) { return Boolean(player?.isRegistered?.()) && !player.isPlayerBot?.() && player.getPrivateArea() === this; }
  everybody() { return this.getPlayers().filter((player) => this.counts(player)); }
  /** A creature that only lives here. */
  spawn(id, [x, y]) {
    const at = this.at(x, y), npc = Common.api.spawnNpc({ id, x: at.getX(), y: at.getY(), z: 0, wanderRadius: 0 });
    npc.__skipDefaultRespawn = true;
    npc.setScriptedMovement?.(true);
    this.add(npc);
    return npc;
  }
  dismiss(npc) {
    this.detach(npc);
    if (npc.isRegistered?.() !== false) Common.api.removeNpc(npc);
  }
  postLeave(mobile, logout) {
    super.postLeave(mobile, logout);
    const player = mobile.isPlayer?.() ? mobile.getAsPlayer() : null;
    if (!player) return;
    this.fight?.gone(player);
    if (logout) player.setLocation?.(outside());
  }
};
const outside = () => new Common.core.Location(...OUTSIDE, 0);
const areaOf = (player) => { const area = player?.getPrivateArea?.(); return OakArea && area instanceof OakArea ? area : null; };
/** Each comes in beside the ones before. */
function enter(player, area) {
  const [x, y] = ARRIVAL, beside = area.getPlayers().length;
  area.enter(player);
  player.moveTo(area.at(x + beside, y));
}
const leave = (player) => { if (areaOf(player)) player.moveTo(outside()); };

function attach(api) {
  // Whoever is saved in there stands outside when they come back, after a restart as well.
  api.onCustomEvent("persistence:snapshot", ({ player, save }) => { if (areaOf(player)) save.setPosition(outside()); });
  api.onShouldDropItemsOnDeath((event) => { if (areaOf(event.player)) event.shouldDrop = false; });
  api.onPlayerDeath((event) => {
    if (!areaOf(event.player)) return;
    event.player.resetAttributes();
    leave(event.player);
    event.player.sendMessage("The branches bury you, and you wake beside the hollow trunk with all you had.");
    event.handled = true;
  });
}

module.exports = { base, areaOf, enter, leave, attach };
