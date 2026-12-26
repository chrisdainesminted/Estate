/** The challenge room each part of the dungeon has for itself: ice, a sentinel, sleeping guards, bookcases and a maze of portals. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Work = require("./Work.Dungeoneering");
const Fighting = require("./Fighting.Dungeoneering");
const { Challenge, STEP } = require("./Challenge.Dungeoneering");

const EIGHT = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => [dx, dy])).filter(([dx, dy]) => dx || dy);
const shuffled = (list) => { const all = [...list]; for (let i = all.length - 1; i > 0; i--) { const j = Common.below(i + 1); [all[i], all[j]] = [all[j], all[i]]; } return all; };

// ---- frozen: slide over the ice until something stops you ----

const PADS = [49320, 49321, 49322, 49323], LIT = [49324, 49325, 49326, 49327], BOULDER = 49257, BOULDERS = 11;
Things.alsoUses(PADS, LIT, BOULDER);
/** Snow by the doors, where feet find a hold. */
const SNOW = new Set(["7,1", "8,1", "1,7", "1,8", "7,14", "8,14", "14,7", "14,8"]);
/** The tiles somebody slides over after stepping onto one while going a certain way. */
function slide([x, y], [dx, dy], rocks) {
  const way = [[x, y]];
  while (!SNOW.has(way.at(-1).join())) {
    const [lx, ly] = way.at(-1), next = [lx + dx, ly + dy];
    if (next.some((one) => one < 1 || one > 14) || rocks.has(next.join())) break;
    if (dx && dy && (rocks.has(`${lx + dx},${ly}`) || rocks.has(`${lx},${ly + dy}`))) break;
    way.push(next);
  }
  return way;
}
/** Rocks and pads laid so that every pad can be slid over, and nobody ever gets stuck. */
function drawIce(random = Common.below) {
  for (;;) {
    const taken = new Set(SNOW), pick = () => { for (;;) { const at = [2 + random(12), 2 + random(12)], key = at.join(); if (!taken.has(key)) { taken.add(key); return at; } } };
    const rocks = Array.from({ length: BOULDERS }, pick), pads = PADS.map(pick), solid = new Set(rocks.map(String));
    const steps = new Map(), passed = new Set(), open = ["7,1"];
    while (open.length) {
      const key = open.pop();
      if (steps.has(key)) continue;
      const [x, y] = key.split(",").map(Number), ends = [];
      steps.set(key, ends);
      for (const [dx, dy] of EIGHT) {
        const to = [x + dx, y + dy];
        if (to.some((one) => one < 1 || one > 14) || solid.has(to.join())) continue;
        if (dx && dy && (solid.has(`${x + dx},${y}`) || solid.has(`${x},${y + dy}`))) continue;
        const way = slide(to, [dx, dy], solid);
        way.forEach((at) => passed.add(at.join()));
        ends.push(way.at(-1).join());
        open.push(way.at(-1).join());
      }
    }
    if (!pads.every((at) => passed.has(at.join()))) continue;
    const back = new Set(["7,1"]);
    for (let more = true; more;) { more = false; for (const [key, ends] of steps) if (!back.has(key) && ends.some((end) => back.has(end))) { back.add(key); more = true; } }
    if ([...steps.keys()].every((key) => back.has(key))) return { rocks, pads };
  }
}
class SlipperyIce extends Challenge {
  get solvedText() { return "The last pad lights up, and the doors unlock."; }
  arrive() {
    const { rocks, pads } = drawIce();
    this.rocks = new Set(rocks.map(String));
    for (const [x, y] of rocks) this.put(BOULDER, x, y, Common.below(4));
    this.pads = pads.map(([x, y], i) => ({ x, y, i, lit: false }));
    for (const { x, y, i } of this.pads) this.put(PADS[i], x, y);
    this.was = new WeakMap();
    this.sliding = new WeakMap();
  }
  tick() {
    for (const player of this.players) {
      const at = this.spot(player.getLocation()), key = at.join(), was = this.was.get(player);
      this.was.set(player, at);
      this.touch(at);
      const on = this.sliding.get(player);
      if (on) { this.carry(player, on, key); continue; }
      if (!was || was.join() === key || SNOW.has(key) || at.some((one) => one < 1 || one > 14)) continue;
      const way = slide(at, [Math.sign(at[0] - was[0]), Math.sign(at[1] - was[1])], this.rocks);
      if (Math.max(Math.abs(at[0] - was[0]), Math.abs(at[1] - was[1])) > 2 || way.length < 2) continue;
      this.sliding.set(player, way);
      this.carry(player, way, key);
    }
  }
  /** Takes somebody further along, whatever they'd rather do. */
  carry(player, way, key) {
    const i = way.findIndex((at) => at.join() === key), end = way.at(-1);
    way.slice(0, i + 1).forEach((at) => this.touch(at));
    if (i === way.length - 1) return void this.sliding.delete(player);
    if (i < 0) { way.forEach((at) => this.touch(at)); this.sliding.delete(player); this.was.set(player, end); player.getMovementQueue().reset(); return player.moveTo(this.tile(...end)); }
    const here = this.tile(...way[i]), next = this.tile(...way[i + 1]);
    Common.walk(player, next.getX() - here.getX(), next.getY() - here.getY(), way.length - 1 - i);
  }
  touch(at) {
    const pad = this.pads.find(({ x, y, lit }) => !lit && x === at[0] && y === at[1]);
    if (!pad) return;
    pad.lit = true;
    this.put(LIT[pad.i], pad.x, pad.y);
    if (this.pads.every(({ lit }) => lit)) this.solve();
    else this.tell("The pad lights up as you slide over it.");
  }
}

// ---- abandoned: get round the sentinel without being seen ----

const SENTINEL = 10941, WATCHES = 7;
class SeekerSentinel extends Challenge {
  get lockedText() { return this.solved ? null : "The door is sealed for as long as the sentinel watches it."; }
  get solvedText() { return "You have slipped past the sentinel. It loses interest, and the doors unlock."; }
  arrive() {
    this.npc = this.spawn(SENTINEL, 7, 7, { still: true });
    this.looks = 1;
    this.goals = this.room.doors.filter((door) => door.kind === "puzzle").map((door) => door.side);
    this.turn();
  }
  turn() {
    this.looks = Common.pick([0, 1, 2, 3].filter((side) => side !== this.looks));
    this.since = 0;
    const [dx, dy] = STEP[this.looks];
    this.npc?.setPositionToFace(this.npc.getLocation().transform(dx * 6, dy * 6));
  }
  /** Which way somebody stands from the middle, or null in the niches at the corners. */
  sideOf(player) {
    const middle = this.floor.tile(this.room, 7, 7, 2, 2), at = player.getLocation();
    const x = at.getX() - middle.getX() - 0.5, y = at.getY() - middle.getY() - 0.5;
    if (Math.abs(Math.abs(x) - Math.abs(y)) < 1.1) return null;
    return Math.abs(x) > Math.abs(y) ? (x < 0 ? 0 : 2) : y > 0 ? 1 : 3;
  }
  tick() {
    if (this.solved) return;
    if (++this.since > WATCHES) this.turn();
    for (const player of this.players) {
      const side = this.sideOf(player), [x, y] = this.spot(player.getLocation());
      if (side === null || [x, y].some((one) => one < 1 || one > 14)) continue;
      const near = this.goals.includes(side) && this.byDoor(x, y);
      if (near) return this.solve();
      // It needs a moment to see what it's looking at, and never minds the way in.
      if (side !== this.looks || this.since < 2 || (y <= 1 && (x === 7 || x === 8))) continue;
      Common.message(player, "The sentinel sees you!");
      Common.animate(this.npc, 13771);
      Common.show(player, 2576);
      this.sting(player, 0.15);
      player.getMovementQueue().reset();
      player.moveTo(this.tile(Common.between(7, 8), 1));
    }
  }
  /** Right by the middle of a side. */
  byDoor(x, y) { return ([7, 8].includes(x) && y >= 13) || ([7, 8].includes(y) && (x <= 2 || x >= 13)); }
}

// ---- furnished: take the key from a sleeping guard ----

const TRASH = [49316, 49317, 49318], GUARD_KEY = 17363, SLEEPERS = 4;
const GUARDS = { asleep: 10915, awake: 10797 };
class SleepingGuards extends Challenge {
  get lockedText() { return this.solved ? null : "The door is locked. One of the guards must have the key."; }
  get solvedText() { return "The key fits, and the doors unlock."; }
  arrive() {
    this.level = Fighting.nearest("brute", Math.max(3, this.floor.averageCombat * 0.6)) - GUARDS.awake;
    const land = this.reach([7, 2]), keyed = Common.below(SLEEPERS);
    this.guards = [];
    this.stepped = new WeakMap();
    for (let i = 0; i < SLEEPERS; i++) {
      let at = this.anywhere(2);
      for (let tries = 0; tries < 60 && (!land.has(at.join()) || (at[1] < 4 && Math.abs(at[0] - 7) < 3) || this.guards.some((other) => Math.max(Math.abs(other.at[0] - at[0]), Math.abs(other.at[1] - at[1])) < 3)); tries++) at = this.anywhere(2);
      const npc = this.spawn(GUARDS.asleep + this.level, ...at, { still: true });
      if (npc) this.guards.push({ npc, at, key: i === keyed, awake: false });
    }
  }
  clickNpc(player, id, npc) {
    const guard = this.guards.find((one) => one.npc === npc && !one.awake);
    if (!guard) return false;
    this.act(player, { skill: "THIEVING", what: "search this guard", move: 881 }, () => {
      if (guard.awake) return false;
      if (Common.oneIn(4)) { Common.message(player, "The guard stirs and opens an eye..."); this.wake(guard, player); return false; }
      if (!guard.key) return Common.message(player, "There's nothing in this one's pockets.");
      guard.key = false;
      Work.give(player, GUARD_KEY);
      Common.message(player, "You take the key without a sound.");
    });
    return true;
  }
  wake(guard, player) {
    const [x, y] = guard.at, keyed = guard.key;
    guard.awake = true;
    this.floor.dismiss(guard.npc);
    this.tell("One of the guards has woken up!");
    guard.npc = this.fighter(GUARDS.awake + this.level, x, y, { fell: (npc) => { if (keyed) this.floor.drop(GUARD_KEY, 1, npc.getLocation()); } });
    if (guard.npc && player) guard.npc.getCombat().attack(player);
  }
  tick() {
    if (this.solved) return;
    for (const player of this.players) {
      const at = player.getLocation(), key = `${at.getX()},${at.getY()}`;
      if (this.stepped.get(player) === key) continue;
      this.stepped.set(player, key);
      const under = this.floor.objectAt(at, 22);
      if (!under || !TRASH.includes(Things.idOf(under)) || !Common.oneIn(3)) continue;
      const guard = this.guards.filter((one) => !one.awake).sort((a, b) => Common.gap(a.npc.getLocation(), 2, at, 1) - Common.gap(b.npc.getLocation(), 2, at, 1))[0];
      if (guard && Common.gap(guard.npc.getLocation(), 2, at, 1) < 6) { Common.message(player, "Something crunches under your foot."); this.wake(guard, player); }
    }
  }
  /** At a locked door, with the key or without. */
  atDoor(player) {
    if (this.solved || !Work.has(player, GUARD_KEY)) return false;
    Work.take(player, GUARD_KEY);
    this.solve();
    return true;
  }
}
Things.alsoUses(TRASH);

// ---- occult: bookcases that turn each other ----

const BOOKCASES = [54419, 54420, 54421, 54422];
Things.alsoUses(BOOKCASES);
class TurningBookcases extends Challenge {
  get lockedText() { return this.solved ? null : "There's no lock on this door. Something behind the bookcases seems to hold it."; }
  get solvedText() { return "The bookcases click into place, one after another, and the doors swing free."; }
  arrive() {
    // They look alike, so they go by where they stand: from the way in to the far end.
    this.cases = this.find(BOOKCASES[0]).sort((a, b) => this.spot(a.getLocation(), 2)[1] - this.spot(b.getLocation(), 2)[1]);
    this.off = this.cases.map(() => 0);
    while (this.right() > 1) for (let i = 0; i < 9; i++) this.turned(Common.below(this.cases.length));
  }
  right() { return this.off.filter((one) => one === 0).length; }
  /** Turning one takes the next along with it. */
  turned(which) { const both = [which, which + 1].filter((i) => i < this.off.length); for (const i of both) this.off[i] = (this.off[i] + 1) % 4; return both; }
  click(player, id, object) {
    const which = this.cases.findIndex((one) => one.getLocation().equals(object.getLocation()));
    if (which < 0 || !BOOKCASES.includes(id)) return false;
    if (this.solved) Common.message(player, "It won't move any more.");
    else this.act(player, { move: 834, ticks: 1 }, () => {
      for (const i of this.turned(which)) { const old = this.cases[i]; this.cases[i] = this.floor.placeAt(BOOKCASES[0], old.getLocation(), (old.getFace() + 1) & 3, old.getType()); }
      if (this.right() === this.cases.length) this.solve();
      else Common.message(player, `The bookcase turns${which + 1 < this.cases.length ? ", and the next one with it" : ""}. ${["Nothing clicks", "You hear one click", "You hear two clicks", "You hear three clicks"][this.right()]} behind the walls.`);
    });
    return true;
  }
}

// ---- warped: a maze of portals ----

const PORTALS = [32352, 32357];
Things.alsoUses(PORTALS);
/** Pairs up the ends of the portals: `ends` holds the place each is in, `from` and `to` are the places the way has to join. */
function linkPortals(ends, from, to, random = Common.below) {
  const places = new Set(ends);
  for (let least = 3; ; least = Math.max(1, least - 1)) for (let tries = 0; tries < 800; tries++) {
    const order = ends.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = random(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    const link = [];
    for (let i = 0; i + 1 < order.length; i += 2) { link[order[i]] = order[i + 1]; link[order[i + 1]] = order[i]; }
    const far = new Map([[from, 0]]), open = [from];
    while (open.length) { const place = open.shift(); ends.forEach((one, i) => { if (one === place && link[i] !== undefined && !far.has(ends[link[i]])) { far.set(ends[link[i]], far.get(place) + 1); open.push(ends[link[i]]); } }); }
    if (far.size === places.size && far.get(to) >= least) return link;
  }
}
class PortalMaze extends Challenge {
  get solvedText() { return "You step out into the heart of the maze, and the doors unlock."; }
  arrive() {
    // Which stretch of floor each side of each portal is on.
    const portals = [...new Set(PORTALS.flatMap((id) => this.find(id, 0)))], places = [];
    const placeOf = (tile) => { const at = this.spot(tile), key = at.join(); let i = places.findIndex((one) => one.has(key)); if (i < 0) i = places.push(this.reach(at)) - 1; return i; };
    const start = placeOf(this.tile(7, 1));
    this.ends = portals.flatMap((portal) => { const at = portal.getLocation(), [dx, dy] = STEP[portal.getFace()]; return [at, at.transform(dx, dy)].map((tile) => ({ tile, place: placeOf(tile) })); });
    this.goal = placeOf(this.tile(7, 7));
    this.link = linkPortals(this.ends.map(({ place }) => place), start, this.goal);
  }
  click(player, id) {
    if (!PORTALS.includes(id)) return false;
    const at = player.getLocation(), which = this.ends.findIndex(({ tile }) => tile.equals(at));
    if (which < 0 || this.link[which] === undefined) return true;
    this.act(player, { ticks: 1 }, () => {
      Common.show(player, 2437);
      const { tile, place } = this.ends[this.link[which]];
      player.moveTo(tile);
      if (place === this.goal) this.solve();
    });
    return true;
  }
}

const THEMED = [SlipperyIce, SeekerSentinel, SleepingGuards, TurningBookcases, PortalMaze];
/** Which of the five it is depends on the floor. */
const Themed = function (floor, room) { return new THEMED[floor.theme](floor, room); };

module.exports = { themed: Themed, drawIce, slide, linkPortals, SNOW };
