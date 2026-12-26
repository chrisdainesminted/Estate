/** What every challenge room shares: its place on the floor, the levels it asks for, and opening the doors once it's solved. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Work = require("./Work.Dungeoneering");
const { STEP } = require("./Rooms.Dungeoneering");

const SCENERY = 10, FLOORING = 22;
const LOCKED = "The door is locked. You can't see any obvious keyhole or mechanism.";
/** Experience only comes with the first few goes of each skill in a room. */
const PAID_GOES = 4;
const busy = new WeakSet();

class Challenge {
  constructor(floor, room) {
    Object.assign(this, { floor, room, theme: floor.theme, solved: false, levels: {}, goes: {} });
  }
  /** What the room does as somebody first opens it, and every tick after. */
  arrive() {}
  tick() {}
  get lockedText() { return this.solved ? null : LOCKED; }
  get solvedText() { return "You hear a clunk as the doors unlock."; }
  get players() { return this.floor.playersIn(this.room); }

  // ---- places, all as if the room weren't turned ----

  tile(x, y, size = 1) { return this.floor.tile(this.room, x, y, size, size); }
  /** Where something is in the unturned room. */
  spot(location, size = 1) { return this.floor.inRoom(this.room, location, size, size); }
  objectAt(x, y, type = SCENERY, size = 1) { return this.floor.objectAt(this.tile(x, y, size), type); }
  find(id, type = SCENERY) { return this.floor.find(this.room, id, type); }
  put(id, x, y, face = 0, type = SCENERY) {
    const definition = Common.core.CacheDefinitions.getObject(Things.object(id));
    return this.floor.place(this.room, id, x, y, face, { width: definition?.sizeX ?? 1, height: definition?.sizeY ?? 1, type });
  }
  /** Changes something into something else where it stands. */
  swap(object, id) { return this.floor.placeAt(id, object.getLocation(), object.getFace(), object.getType()); }
  spawn(id, x, y, options = {}) {
    const size = Common.core.CacheDefinitions.getNpc(Things.npc(id))?.size ?? 1;
    return this.floor.spawn(this.room, id, this.tile(x, y, size), { calm: true, ...options });
  }
  /** Something to fight. `fell` runs when it dies; without `loot` it leaves nothing behind. */
  fighter(id, x, y, { fell = null, loot = true, calm = false } = {}) {
    const npc = this.spawn(id, x, y, { calm });
    if (npc) npc.dungeonDies = (killer) => { if (loot) require("./Supplies.Dungeoneering").loot(this.floor, npc, killer); if (!this.floor.ended) fell?.(npc, killer); };
    return npc;
  }
  /** A free place for something, in the room's own tiles. */
  anywhere(size = 1, options = {}) { return this.spot(this.floor.randomTile(this.room, size, options), size); }
  /** Turns a creature into another kind where it stands. */
  become(npc, id, options = {}) {
    const [x, y] = this.spot(npc.getLocation(), npc.getSize?.() ?? 1);
    this.floor.dismiss(npc);
    return this.spawn(id, x, y, { still: true, ...options });
  }
  /** Every tile somebody can walk to from one, by steps that are really possible. */
  reach(from, blocked = () => false) {
    const { RegionManager } = Common.core, open = [from], seen = new Set([from.join()]);
    while (open.length) {
      const [x, y] = open.pop();
      for (const [dx, dy] of STEP) {
        const next = [x + dx, y + dy], key = next.join();
        if (seen.has(key) || next.some((one) => one < 1 || one > 14) || blocked(...next)) continue;
        if (!RegionManager.canMovestart(this.tile(x, y), this.tile(...next), 1, 1, this.floor.area)) continue;
        seen.add(key);
        open.push(next);
      }
    }
    return seen;
  }
  inside(player) { return this.floor.roomOf(player) === this.room; }

  // ---- people ----

  /** The level a skill has to be at here: on the way to the boss, never more than the party has. */
  need(skill) {
    return this.levels[skill] ??= this.room.critical ? Math.max(1, this.floor.most(skill) - Common.below(10)) : Common.between(30, ["PRAYER", "SUMMONING"].includes(skill) ? 99 : 105);
  }
  pay(player, skill) {
    this.goes[skill] = (this.goes[skill] ?? 0) + 1;
    if (this.goes[skill] <= PAID_GOES) Work.earn(player, skill, this.need(skill) * 5 + 10);
  }
  /**
   * Has a player do one thing: `skill` and `what` it is, a `tool` ("pickaxe") or an item they need (`with`),
   * how it looks (`move`: old and new body alike, `anim` and `gfx`: ours), then `done` once `ticks` have gone by.
   */
  act(player, { skill = null, what = "do that", tool = null, needs = null, move = 0, anim = 0, gfx = 0, ticks = 2, paid = true }, done) {
    if (busy.has(player)) return;
    if (skill && !Work.skilled(player, skill, this.need(skill), what)) return;
    const best = tool ? Work.bestTool(player, tool) : null;
    if (tool && !best) return Common.message(player, `You need ${Work.an(tool)} that you can use to ${what}.`);
    if (needs && !Work.has(player, needs)) return Common.message(player, `You need ${Work.an(Work.nameOf(needs).toLowerCase())} to ${what}.`);
    busy.add(player);
    player.getMovementQueue().setBlockMovement(true).reset();
    if (move) Work.move(player, move);
    if (anim || best?.anim) Common.animate(player, anim || best.anim);
    Common.show(player, gfx);
    Common.later(ticks, () => {
      busy.delete(player);
      player.getMovementQueue().setBlockMovement(false);
      if (best?.anim) player.performAnimation(new Common.core.Animation(-1));
      if (this.floor.ended || !this.inside(player) || done(player) === false) return;
      if (skill && paid) this.pay(player, skill);
    });
  }
  busy(player) { return busy.has(player); }
  /** Costs a share of a player's health, never the last of it. */
  sting(player, share) { Common.hurt(player, Math.min(player.getHitpoints() - 1, Math.ceil(Common.fullHealth(player) * share))); }
  tell(text) { for (const player of this.players) Common.message(player, text); }
  say(player, npc, text) {
    const { DialogueChainBuilder, NpcDialogue, EndDialogue } = Common.core;
    player.getDialogueManager().startDialogues(new DialogueChainBuilder().add(new NpcDialogue(0, Things.npc(npc), text), new EndDialogue(1)));
  }

  /** Whether something can be pushed onto a tile, as far as walls and scenery go. */
  clear(tile) { return this.floor.free(tile); }
  /** Moves something heavy a step, pushed or pulled by a player. `allowed(x, y)` says where it may stand. */
  shove(player, npc, pull, allowed) {
    if (busy.has(player) || npc.dungeonMoving) return;
    const at = npc.getLocation(), from = player.getLocation();
    const dx = Math.sign(pull ? from.getX() - at.getX() : at.getX() - from.getX()), dy = Math.sign(pull ? from.getY() - at.getY() : at.getY() - from.getY());
    if (!dx === !dy) return;
    const to = at.transform(dx, dy), walksTo = from.transform(dx, dy);
    const [x, y] = this.spot(to);
    if (!allowed(x, y)) return Common.message(player, "It won't go any further that way.");
    const taken = (tile, but) => !this.clear(tile) || this.floor.npcsIn(this.room).some((other) => other !== but && other.getLocation().equals(tile));
    if (taken(pull ? walksTo : to, npc)) return Common.message(player, "Something is in the way.");
    if (this.players.some((other) => other !== player && other.getLocation().equals(pull ? walksTo : to))) return Common.message(player, "Somebody is in the way.");
    npc.dungeonMoving = true;
    busy.add(player);
    Common.walk(npc, dx, dy);
    Common.walk(player, dx, dy);
    Common.later(2, () => { busy.delete(player); npc.dungeonMoving = false; if (!this.floor.ended) this.moved?.(npc); });
  }

  solve() {
    if (this.solved) return;
    this.solved = true;
    if (this.solvedText) this.tell(this.solvedText);
    for (const door of this.room.doors) if (door.kind === "puzzle") this.floor.clear(door);
  }
}

/** Ties a room to its challenge. */
function hold(floor, room, Kind) {
  const challenge = room.challenge = new Kind(floor, room);
  Object.defineProperty(room, "lockedText", { get: () => challenge.lockedText, configurable: true });
  room.click = (player, id, object, option) => challenge.click?.(player, id, object, option) ?? false;
  room.clickNpc = (player, id, npc, event) => challenge.clickNpc?.(player, id, npc, Common.optionOf(event)) ?? false;
  room.useItem = (player, item, id, object) => challenge.useItem?.(player, item, id, object) ?? false;
  room.useItemOnNpc = (player, item, npc) => challenge.useItemOnNpc?.(player, item, npc) ?? false;
  room.useItems = (player, item, other) => challenge.useItems?.(player, item, other) ?? false;
  room.tick = (now) => challenge.tick(now);
  challenge.arrive();
}

module.exports = { Challenge, hold, STEP, SCENERY, FLOORING };
