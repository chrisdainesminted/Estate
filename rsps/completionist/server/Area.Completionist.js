/** Private places of the quest: a copy of a piece of the world for one player, where a death costs nothing and from where one always gets back out. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Film = require("./Film.Completionist");

const CHUNKS = 8, CHUNK = 8, SCENERY = 10;
let QuestArea = null;

/** The class all of them come from. It can only be made once the game is there. */
const base = () => QuestArea ??= class QuestArea extends Common.core.TemplatedInstanceArea {
  pluginName = "Completionist";
  /** `corner`: the south-west tile of what is copied, eight chunks wide. `out`: the tile somebody gets back to. */
  constructor(corner, out) {
    super(CHUNKS, CHUNKS);
    this.copySquare(CHUNKS, corner[0] / CHUNK, corner[1] / CHUNK, 0, 0, 0, 0, 0);
    Object.assign(this, { out, things: new Map(), folk: new Set() });
  }
  at(x, y) { return this.tile(x, y, 0); }
  outside() { return new Common.core.Location(this.out[0], this.out[1], 0); }
  /** Puts one of our things in its place, in place of what was there. Without a number it only takes that away. */
  put(name, id, [x, y] = [], size = 1) {
    const { GameObject, ObjectManager } = Common.core, half = (size - 1) / 2, before = this.things.get(name);
    if (before) ObjectManager.deregister(before, true);
    this.things.delete(name);
    if (!id) return;
    const object = new GameObject(id, this.at(x - half, y - half), SCENERY, 0, this);
    ObjectManager.register(object, true);
    this.things.set(name, object);
  }
  /** A creature that only lives here. */
  spawn(id, [x, y], more) {
    const at = this.at(x, y), npc = Common.api.spawnNpc({ id, x: at.getX(), y: at.getY(), z: 0, wanderRadius: 0, ...more });
    npc.__skipDefaultRespawn = true;
    this.add(npc);
    this.folk.add(npc);
    return npc;
  }
  dismiss(npc) {
    if (!npc || !this.folk.delete(npc)) return;
    this.detach(npc);
    if (npc.isRegistered?.() !== false) Common.api.removeNpc(npc);
  }
  /** What a place does when its player died in it, and when it ends. */
  died() {}
  ended() {}
  finish() {
    if (this.finished) return;
    this.finished = true;
    this.ended();
    for (const npc of [...this.folk]) this.dismiss(npc);
  }
  destroy() {
    if (this.isDestroyed()) return;
    this.finish();
    super.destroy();
  }
  postLeave(mobile, logout) {
    const player = mobile.isPlayer?.() ? mobile.getAsPlayer() : null;
    if (player) { Film.cut(player); this.finish(); }
    super.postLeave(mobile, logout);
    if (player && logout) player.setLocation?.(this.outside());
  }
};
const areaOf = (player) => { const area = player?.getPrivateArea?.(); return QuestArea && area instanceof QuestArea ? area : null; };

/** Takes somebody into a place of theirs. */
function enter(player, area, [x, y]) {
  if (player.getPrivateArea()) return false;
  area.enter(player);
  player.moveTo(area.at(x, y));
  return true;
}
const leave = (player) => { const area = areaOf(player); if (area) player.moveTo(area.outside()); };

function attach(api) {
  api.onCustomEvent("persistence:snapshot", ({ player, save }) => { const area = areaOf(player); if (area) save.setPosition(area.outside()); });
  api.onShouldDropItemsOnDeath((event) => { if (areaOf(event.player)) event.shouldDrop = false; });
  api.onPlayerDeath((event) => {
    const area = areaOf(event.player);
    if (!area) return;
    event.player.resetAttributes();
    area.died(event.player);
    event.handled = true;
  });
}

module.exports = { base, areaOf, enter, leave, attach };
