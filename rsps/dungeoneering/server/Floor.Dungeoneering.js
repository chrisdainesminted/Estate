/**
 * One floor while a party is on it. The rooms are copies of the real ones, joined the way Layout drew
 * them; a room is only put in place, and filled, when somebody first opens a door to it.
 */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Rooms = require("./Rooms.Dungeoneering");
const { drawFloor } = require("./Layout.Dungeoneering");
const Fighting = require("./Fighting.Dungeoneering");

const { STEP, turnTile } = Rooms;
/** A room with fewer tiles than this to walk on from the way in has more behind a bridge, a maze or roots. */
const OPEN_ROOM = 60;
const ROOM = 16;
const SCENERY = 10;
/** A door waits this many ticks at most for everyone's screen to have the room behind it. */
const LONGEST_WAIT = 10;
/** How hard the monsters are at each complexity, and on each size of floor. */
const TOUGHNESS = [0.6, 0.68, 0.76, 0.84, 0.92, 1], SIZE_TOUGHNESS = { small: 1, medium: 1.05, large: 1.1 };
/** Everything on floor 1 is this much of what it is on the deepest floor, and grows evenly from there. */
const FIRST_FLOOR = 0.7, DEEPEST = 60;
const depth = (floor) => FIRST_FLOOR + ((1 - FIRST_FLOOR) * (floor - 1)) / (DEEPEST - 1);
const FISHING_SPOT = 2859, FISHING_SPOT_TILE = 49922;

let AreaClass = null;
function areaClass() {
  return AreaClass ??= class DungeonFloor extends Common.core.TemplatedInstanceArea {
    pluginName = "Dungeoneering";
    constructor(floor, width, height) {
      super(width * 2, height * 2);
      this.floor = floor;
    }
    getName() { return "Daemonheim"; }
    isMulti() { return true; }
    groundItemDespawnDelay() { return 1_000_000; }
    allowSummonPet() { return false; }
    canTrade() { return true; }
    canTeleport(player) {
      Common.message(player, "You can't teleport out of the dungeon. Use the way out in the first room.");
      return false;
    }
    canAttack(attacker, target) {
      if (attacker.isPlayer?.() && target.isPlayer?.()) return false;
      return this.floor.sameRoom(attacker, target) ? null : false;
    }
    /** Monsters stay in the room they live in. */
    canNpcStep(npc, from, to) {
      const room = npc.dungeonRoom;
      if (!room) return null;
      const size = npc.getSize?.() ?? 1;
      const x = to.getX() - this.getBaseX() - room.x * ROOM, y = to.getY() - this.getBaseY() - room.y * ROOM;
      return x >= 1 && y >= 1 && x + size <= ROOM - 1 && y + size <= ROOM - 1 ? null : false;
    }
    npcAggression(player, npc) {
      if (!this.floor.sameRoom(player, npc) || npc.dungeonCalm) return false;
      return this.floor.hidden?.(player, npc) ? false : true;
    }
    destroy() {
      if (this.isDestroyed()) return;
      for (const entity of [...this.entities]) {
        if (!entity.isNpc?.()) continue;
        this.detach(entity);
        Common.api.removeNpc(entity);
      }
      super.destroy();
    }
    postLeave(mobile, logout) {
      const player = mobile.isPlayer?.() ? mobile.getAsPlayer() : null;
      super.postLeave(mobile, logout);
      if (player) this.floor.left(player, logout);
    }
  };
}

class Floor {
  /** `party`: { members, floor, complexity, size, difficulty }. */
  constructor(party, { seed = Common.below(2 ** 31), lastBoss = null } = {}) {
    this.party = party;
    const { floor, complexity, size } = party;
    const most = (name) => Math.max(...party.members.map((player) => Common.level(player, name)));
    const theme = Rooms.themeOf(floor);
    const skillDoors = Object.entries(Things.SKILL_DOORS).filter(([, door]) => door.closed[theme]).map(([name, door]) => ({ skill: name, most: most(door.skill) }));
    this.plan = drawFloor({ floor, size, complexity, seed, skillDoors, puzzles: require("./Puzzles.Dungeoneering").READY, lastBoss });
    this.theme = this.plan.theme;
    this.area = new (areaClass())(this, this.plan.width, this.plan.height);
    this.combat = party.members.map((player) => player.getSkillManager().getCombatLevel());
    this.most = most;
    /** How many players the floor is made for. */
    this.builtFor = Math.min(party.difficulty ?? party.members.length, party.members.length);
    this.opened = new Set();
    /** While a new room is on its way to the screens: { since, waitsFor, rooms, hidden, then }. */
    this.drawing = null;
    this.keys = new Set();
    this.deaths = new Map();
    this.guardians = { killed: 0, all: 0 };
    this.ticks = 0;
    this.won = false;
    this.ended = false;
    this.voted = new Set();
    /** What each player did, for the titles at the end. */
    this.deeds = new Map(party.members.map((player) => [player, { damage: 0, taken: 0, kills: 0, healed: 0, skilling: 0 }]));
  }

  get complexity() { return this.plan.complexity; }
  get players() { return this.area.getPlayers(); }
  /** The level that everything here goes by: the party's own, and less the higher up the floor is. */
  get averageCombat() { return (this.combat.reduce((sum, one) => sum + one, 0) / this.combat.length) * depth(this.plan.floor); }
  get totalCombat() { return this.averageCombat * this.builtFor; }

  // ---- places ----

  /** A tile of a room, by where it is before the room is turned. */
  tile(room, x, y, width = 1, height = 1) {
    const [tx, ty] = turnTile(x, y, room.turn, width, height);
    return this.area.tile(room.x * ROOM + tx, room.y * ROOM + ty, 0);
  }
  /** The other way round: which tile of the unturned room this is. */
  inRoom(room, location, width = 1, height = 1) {
    const x = location.getX() - this.area.getBaseX() - room.x * ROOM, y = location.getY() - this.area.getBaseY() - room.y * ROOM;
    return turnTile(x, y, 4 - room.turn, width, height);
  }
  roomAt(location) {
    if (!this.area.contains(location)) return null;
    const x = Math.floor((location.getX() - this.area.getBaseX()) / ROOM), y = Math.floor((location.getY() - this.area.getBaseY()) / ROOM);
    return this.plan.rooms.find((room) => room.x === x && room.y === y) ?? null;
  }
  roomOf(mobile) { return this.roomAt(mobile.getLocation()); }
  sameRoom(a, b) { return this.roomOf(a) === this.roomOf(b); }
  playersIn(room) { return this.players.filter((player) => this.roomOf(player) === room); }
  npcsIn(room) { return [...(room.npcs ?? [])]; }

  /** Whether nothing stands on, or walls off, a square of tiles. */
  free(location, size = 1) {
    for (let x = 0; x < size; x++) for (let y = 0; y < size; y++) {
      const tile = location.transform(x, y);
      if (this.area.getClip(tile) !== 0 || this.objectAt(tile)) return false;
    }
    return true;
  }
  objectAt(location, type = SCENERY) {
    return Common.core.ObjectManager.objectsAt?.(location)?.find((one) => one.getType() === type && one.getPrivateArea() === this.area)
      ?? this.area.getObjects().find((one) => one.getType() === type && one.getLocation().equals(location))
      ?? this.area.getTemplateObject(location, type);
  }
  /** Everything of a kind that a room came with. */
  find(room, id, type = SCENERY) {
    const wanted = Things.object(id), found = [];
    for (const x of [0, 1]) for (const y of [0, 1]) found.push(...this.area.getChunkObjects(0, room.x * 2 + x, room.y * 2 + y).filter((object) => object.getId() === wanted && object.getType() === type));
    return found;
  }
  /** Every tile of a room that can be walked to from the way in, as "x,y". Water and walls leave some out. */
  walkable(room) {
    if (room.walkable) return room.walkable;
    const { RegionManager } = Common.core;
    const side = room.parent ? [0, 1, 2, 3].find((one) => room.x + STEP[one][0] === room.parent.x && room.y + STEP[one][1] === room.parent.y) : null;
    const start = side === null ? this.tile(room, 7, 7) : this.doorway(room, side, 2).location;
    const key = (tile) => `${tile.getX()},${tile.getY()}`, seen = room.walkable = new Set([key(start)]), open = [start];
    while (open.length) {
      const at = open.pop();
      for (const [dx, dy] of STEP) {
        const next = at.transform(dx, dy);
        if (seen.has(key(next)) || this.roomAt(next) !== room || !RegionManager.canMovestart(at, next, 1, 1, this.area)) continue;
        seen.add(key(next));
        open.push(next);
      }
    }
    return seen;
  }
  /** The closest place to a tile that somebody can stand on. */
  nearest(room, tile) {
    const walkable = this.walkable(room);
    for (let far = 0; far <= 3; far++) for (let dx = -far; dx <= far; dx++) for (let dy = -far; dy <= far; dy++) {
      const to = tile.transform(dx, dy);
      if (walkable.has(`${to.getX()},${to.getY()}`)) return to;
    }
    return tile;
  }
  /**
   * A free tile somebody can walk to, unless the room only opens up bit by bit; failing that, any free one,
   * or nothing with `orNone`.
   */
  randomTile(room, size = 1, { from = 2, to = 13, near = null, within = 3, orNone = false } = {}) {
    const walkable = this.walkable(room), partly = walkable.size < OPEN_ROOM;
    for (let attempt = 0; attempt < 300; attempt++) {
      const tile = near
        ? near.transform(Common.between(-within, within), Common.between(-within, within))
        : this.tile(room, Common.between(from, to + 1 - size), Common.between(from, to + 1 - size), size, size);
      if (this.roomAt(tile) === room && (partly || (attempt > 200 && !orNone) || walkable.has(`${tile.getX()},${tile.getY()}`)) && this.free(tile, size)) return tile;
    }
    return orNone ? null : this.tile(room, 7, 7, size, size);
  }

  // ---- putting things down ----

  /** Puts scenery down at a tile of the unturned room; `face` turns with the room too. */
  place(room, id, x, y, face = 0, { width = 1, height = 1, type = SCENERY } = {}) {
    return this.placeAt(id, this.tile(room, x, y, ...(face & 1 ? [height, width] : [width, height])), (face + room.turn) & 3, type);
  }
  placeAt(id, location, face = 0, type = SCENERY) {
    const { GameObject, ObjectManager } = Common.core;
    const object = new GameObject(Things.object(id), location, type, face, this.area);
    object.dungeonId = id;
    // What the map had here has to go for good, or it would be found again once ours is taken away.
    const before = this.area.getTemplateObject(location, type);
    if (before) ObjectManager.deregister(before, true);
    ObjectManager.register(object, true);
    return object;
  }
  remove(object) { Common.core.ObjectManager.deregister(object, true); }
  animateObject(object, id) {
    for (const player of this.players) player.getPacketSender().sendObjectAnimation(object, new Common.core.Animation(Things.anim(id)));
  }

  /** `reach`: how far off it can be clicked from, for things that stand where nobody can walk. */
  spawn(room, id, location, { guardian = false, face = null, calm = false, still = false, health = null, reach = 0 } = {}) {
    const npc = Common.api.spawnNpc({ id: Things.npc(id), x: location.getX(), y: location.getY(), z: 0, wanderRadius: still ? 0 : 5 });
    if (!npc) return null;
    npc.__skipDefaultRespawn = true;
    Object.assign(npc, { dungeonFloor: this, dungeonRoom: room, dungeonGuardian: guardian, dungeonCalm: calm, dungeonReach: reach });
    this.area.add(npc);
    if (health) npc.setMaxHitpoints(health).setHitpoints(health);
    if (still) npc.getMovementQueue().setBlockMovement(true).reset();
    if (face) npc.setPositionToFace(face);
    (room.npcs ??= new Set()).add(npc);
    if (this.drawing?.rooms.has(room)) { npc.setVisible(false); this.drawing.hidden.push(npc); }
    if (guardian) { room.guardians = (room.guardians ?? 0) + 1; this.guardians.all++; }
    return npc;
  }
  dismiss(npc) {
    npc.dungeonRoom?.npcs?.delete(npc);
    this.area.detach(npc);
    Common.api.removeNpc(npc);
  }

  /** Leaves something on the floor for anyone in the party. */
  drop(id, amount, location) {
    const { ItemOnGround, ItemOnGroundManager } = Common.core;
    const State = Common.core.GroundItemState;
    const item = Common.newItem(id, amount);
    const count = item.getDefinition().isStackable() ? 1 : amount;
    for (let i = 0; i < count; i++) {
      ItemOnGroundManager.register(new ItemOnGround(State.SEEN_BY_EVERYONE, undefined, location.clone(), Common.newItem(id, count === 1 ? amount : 1), false, -1, this.area));
    }
  }

  /** Takes everything of some kinds off the ground. */
  sweep(ids) {
    const { World, ItemOnGroundManager } = Common.core, wanted = ids.map(Things.item);
    for (const item of [...World.getItems()]) if (item?.getPrivateArea?.() === this.area && wanted.includes(item.getItem().getId())) ItemOnGroundManager.deregister(item);
  }

  tell(text) { for (const player of this.players) Common.message(player, text); }

  // ---- rooms and doors ----

  start() {
    this.open(this.plan.base);
    const { base } = this.plan;
    for (const player of this.party.members) {
      this.area.enter(player);
      player.moveTo(this.homeTile());
    }
    require("./Supplies.Dungeoneering").setTable(this, base);
    Common.everyTick(() => {
      if (this.ended) return false;
      this.ticks++;
      if (this.drawing && (this.ticks - this.drawing.since >= LONGEST_WAIT || !this.players.some((player) => this.drawing.waitsFor.has(player)))) this.showRoom();
      for (const room of this.opened) if (!this.drawing?.rooms.has(room)) room.tick?.(this.ticks);
      this.countUnclaimed();
      return true;
    });
  }
  homeTile() { return this.randomTile(this.plan.base, 1, { from: 6, to: 8 }); }

  /** Opens a room behind a door: nobody goes in and nothing in it shows until everyone's screen has it. */
  openRoom(room) {
    const { rooms = new Set(), hidden = [], then = new Map() } = this.drawing ?? {};
    this.drawing = { since: this.ticks, waitsFor: new Set(this.players), rooms: rooms.add(room), hidden, then };
    this.open(room);
  }
  /** A player's screen has caught up. Word from the tick in which the room was opened is about the picture before it. */
  drawn(player) {
    if (!this.drawing || this.ticks <= this.drawing.since) return;
    this.drawing.waitsFor.delete(player);
    if (!this.players.some((one) => this.drawing.waitsFor.has(one))) this.showRoom();
  }
  showRoom() {
    const { hidden, then } = this.drawing;
    this.drawing = null;
    for (const npc of hidden) npc.setVisible(true);
    for (const step of then.values()) step();
  }

  /** Puts a room in place, with everything in it. */
  open(room) {
    if (this.opened.has(room)) return;
    this.opened.add(room);
    const [chunkX, chunkY] = Rooms.chunkOf(room.from, this.theme, this.complexity);
    for (const plane of [0, 1]) this.area.copySquare(2, chunkX, chunkY, plane, room.x * 2, room.y * 2, plane, room.turn);
    room.npcs ??= new Set();
    for (const door of room.doors) this.hang(room, door);

    if (room.key !== null) {
      const [x, y] = room.from.key ?? [7, 1];
      this.drop(Things.KEY + 2 * room.key, 1, this.nearest(room, this.tile(room, x, y)));
    }
    const { kind } = room.from;
    if (kind === "normal") {
      this.populate(room);
      require("./Resources.Dungeoneering").place(this, room);
    } else if (kind === "boss") require("./Bosses.Dungeoneering").arrive(this, room);
    else if (kind === "puzzle") require("./Puzzles.Dungeoneering").arrive(this, room);
    this.checkGuardians(room);
    this.onChange?.();
  }

  /** The tile and turn of whatever is in a doorway: `depth` 0 for the door, 1 for what blocks it. */
  doorway(room, side, depth) {
    const [x, y] = turnTile(depth, 7, side, 1, 2);
    return { location: this.area.tile(room.x * ROOM + x, room.y * ROOM + y, 0), face: side };
  }
  /** Hangs the right door, and what keeps it shut. */
  hang(room, door) {
    const put = (id, depth) => { const { location, face } = this.doorway(room, door.side, depth); return this.placeAt(id, location, face); };
    if (door.kind === "key") {
      put(Things.KEY_DOOR[this.theme] + door.key, 0);
      door.block = put(Things.LOCK + door.key, 1);
    } else if (door.kind === "skill") {
      const { closed, open } = Things.SKILL_DOORS[door.skill];
      if (open) put(closed[this.theme], 0);
      else { this.hangPlain(room, door); door.block = put(closed[this.theme], 1); }
    } else if (door.kind === "guardian") put(Things.GUARDIAN_DOOR[this.theme], 0);
    else this.hangPlain(room, door);
  }
  hangPlain(room, door) {
    if (door.to.boss) { const { location, face } = this.doorway(room, door.side, 0); this.placeAt(Things.BOSS_DOOR[this.theme], location, face); }
  }

  /** Opens or shuts a door inside a room: the leaf turns on its hinge into the next tile, and back. */
  swing(object) {
    const id = Things.idOf(object), type = object.getType(), [back, face] = object.dungeonShut ?? [];
    this.remove(object);
    if (back) return this.placeAt(id, back, face, type);
    const from = object.getLocation(), turn = object.getFace();
    const open = this.placeAt(id, from.transform(...STEP[turn]), (turn + 1) & 3, type);
    open.dungeonShut = [from, turn];
    return open;
  }
  /** A click on any door of the dungeon. Answers whether it was one of ours. */
  useDoor(player, object) {
    const room = this.roomOf(player);
    if (!room) return false;
    const side = object.getFace();
    const door = room.doors.find((one) => one.side === side);
    if (!door) {
      if (room.parent && STEP[side] && room.x + STEP[side][0] === room.parent.x && room.y + STEP[side][1] === room.parent.y) return this.walk(player, room, side, room.parent);
      return false;
    }
    if (door.kind === "guardian") Common.message(player, "The door won't open until every guardian of this room is dead.");
    else if (door.kind === "puzzle") room.challenge?.atDoor?.(player) || Common.message(player, room.lockedText ?? "The door is locked. There must be a way to open it in this room.");
    else if (door.kind === "key") return this.unlock(player, room, door);
    else if (door.kind === "skill") require("./SkillDoors.Dungeoneering").attempt(this, player, room, door, object);
    else if (door.to.boss && !this.opened.has(door.to) && this.fighting(player)) Common.message(player, "This door is too complex to open while you're in combat.");
    else return this.walk(player, room, side, door.to);
    return true;
  }
  fighting(player) { return !!player.getCombat().getAttacker?.() && this.npcsIn(this.roomOf(player)).some((npc) => npc.getCombat().getTarget?.() === player); }

  unlock(player, room, door) {
    if (!this.keys.has(door.key)) { Common.message(player, `You need ${/^[aeiou]/.test(Things.keyName(door.key)) ? "an" : "a"} ${Things.keyName(door.key)} to open this door.`); return true; }
    this.keys.delete(door.key);
    Common.animate(player, 13798);
    if (door.block) this.animateObject(door.block, 13594);
    this.tell(`${player === this.party.members[0] && this.players.length === 1 ? "You unlock" : `${player.getUsername()} unlocks`} the door with the ${Things.keyName(door.key)}.`);
    Common.later(1, () => { if (door.block) this.remove(door.block); door.block = null; door.kind = "open"; this.onChange?.(); });
    return true;
  }
  /** Clears whatever stood in a doorway. */
  clear(door, { swapTo = null, room = null } = {}) {
    if (door.block) this.remove(door.block);
    door.block = null;
    door.kind = "open";
    if (swapTo) { const { location, face } = this.doorway(room, door.side, 0); this.placeAt(swapTo, location, face); }
    this.onChange?.();
  }

  walk(player, room, side, to) {
    const [dx, dy] = STEP[side];
    const step = () => {
      if (this.ended || this.roomOf(player) !== room) return;
      const here = player.getLocation();
      player.getMovementQueue().reset();
      player.moveTo(here.transform(dx * 3, dy * 3));
      to.entered?.(player);
    };
    // The first click only shows the room; the next one goes in, once everyone's screen has it.
    if (!this.opened.has(to)) this.openRoom(to);
    else if (this.drawing?.rooms.has(to)) this.drawing.then.set(player, step);
    else step();
    return true;
  }

  // ---- monsters ----

  populate(room) {
    const tough = TOUGHNESS[this.complexity - 1] * SIZE_TOUGHNESS[this.plan.size];
    const count = Common.between(1, 2 + this.builtFor);
    const guarded = room.doors.some((door) => door.kind === "guardian");
    const ids = Fighting.band(this.theme, this.totalCombat * 1.2 * tough, this.averageCombat * 1.4 * tough, count);
    if (Common.oneIn(8)) { const id = Fighting.slayerCreature(this.theme, this.most("SLAYER")); if (id) ids.push(id); }
    for (const id of ids) {
      const size = Common.core.CacheDefinitions.getNpc(Things.npc(id))?.size ?? 1;
      const tile = this.randomTile(room, size, { orNone: true });
      if (tile) this.spawn(room, id, tile, { guardian: guarded }); // big ones don't fit everywhere
    }
    if (this.complexity >= 4 && room.critical && Common.oneIn(4)) require("./Hunter.Dungeoneering").spawn(this, room);
  }

  /** What burns, poison or a trap finished off has no killer, so the world doesn't report it. */
  countUnclaimed() {
    for (const room of this.opened) for (const npc of this.npcsIn(room)) if (npc.getHitpoints() <= 0 && !npc.isRegistered()) this.died(npc, this.players[0] ?? null);
  }

  died(npc, killer) {
    if (npc.dungeonGone) return;
    npc.dungeonGone = true;
    const room = npc.dungeonRoom;
    room?.npcs?.delete(npc);
    const deeds = this.deeds.get(killer);
    if (deeds) deeds.kills++;
    if (npc.dungeonGuardian) { room.guardians--; this.guardians.killed++; }
    if (npc.dungeonDies) npc.dungeonDies(killer);
    else require("./Supplies.Dungeoneering").loot(this, npc, killer);
    if (room) this.checkGuardians(room);
  }
  /** Opens a room's guardian doors once nothing guards them. */
  checkGuardians(room) {
    if (room.guardians > 0) return;
    for (const door of room.doors) {
      if (door.kind !== "guardian") continue;
      this.clear(door, { swapTo: door.to.boss ? Things.BOSS_DOOR[this.theme] : Things.DOOR[this.theme], room });
    }
  }

  // ---- the end ----

  /** The boss is dead: a way down appears. */
  bossDied(room, [x, y, face]) {
    if (this.won) return;
    this.won = true;
    this.place(room, Things.LADDER[this.theme], x, y, face, { width: 1, height: 2 });
    this.tell("You have defeated the boss. Climb down the ladder when the party is ready.");
    Common.api?.emitCustomEvent?.("dungeoneering:boss-died", { players: this.players });
  }
  vote(player) {
    if (!this.won || this.voted.has(player)) return;
    this.voted.add(player);
    const waiting = this.players.filter((one) => !this.voted.has(one));
    if (waiting.length) return this.tell(`${player.getUsername()} is ready to move on. Waiting for ${waiting.map((one) => one.getUsername()).join(", ")}.`);
    require("./Rewards.Dungeoneering").finish(this);
  }

  playerDied(player) {
    this.deaths.set(player, (this.deaths.get(player) ?? 0) + 1);
    this.release(player);
    player.resetAttributes();
    player.moveTo(this.homeTile());
    Common.message(player, "You have died, and find yourself back at the start of the floor.");
  }

  /** Ends whatever a boss had going with a player who is out of its room for good. */
  release(player) { for (const { fight } of this.opened) fight?.boss.left?.(fight, player); }
  left(player, logout) {
    this.release(player);
    require("./Party.Dungeoneering").leftFloor(this, player, logout);
    if (!this.players.length) this.close();
  }
  close() {
    this.ended = true;
    if (!this.area.isDestroyed()) this.area.destroy();
  }
}

const floorOf = (player) => (player?.getPrivateArea?.() instanceof (AreaClass ?? Object) ? player.getPrivateArea().floor ?? null : null);

module.exports = { Floor, floorOf, FISHING_SPOT, FISHING_SPOT_TILE, depth };
