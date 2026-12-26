/** Challenge rooms about creatures: some to fight, some to catch, mend, herd or please. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Work = require("./Work.Dungeoneering");
const Fighting = require("./Fighting.Dungeoneering");
const { SPECIES, GUESTS } = require("./Monsters.Dungeoneering");
const { Challenge, STEP, FLOORING } = require("./Challenge.Dungeoneering");

const TAKING = 832, REACHING = 833, CRAFTING = 1248;
const CHISEL = 17444, MENDING = 14566;
const FILLED = 0x200100;
const alive = (npc) => npc && npc.getHitpoints() > 0 && npc.isRegistered();
/** The level its monsters should have. */
const fitting = (challenge, share = 1) => Math.max(3, challenge.floor.averageCombat * share);

/** A monolith that charges for a minute while shades come to drain it. */
const MONOLITH = { idle: [10975, 10976, 10977, 12175, 12971], charging: [10978, 10979, 10980, 12176, 12972] };
class Monolith extends Challenge {
  get solvedText() { return "The monolith is fully charged, and the doors unlock."; }
  arrive() { this.npc = this.spawn(MONOLITH.idle[this.theme], 7, 7, { still: true }); this.charge = null; this.shades = []; }
  clickNpc(player, id, npc) {
    if (npc !== this.npc) return false;
    if (this.solved) Common.message(player, "The monolith hums quietly.");
    else if (this.charge !== null) Common.message(player, `The monolith is at ${Math.floor(this.charge)}% of its charge.`);
    else this.act(player, { move: REACHING, ticks: 1 }, () => {
      if (this.charge !== null) return;
      this.charge = 0;
      this.npc = this.become(this.npc, MONOLITH.charging[this.theme]);
      this.tell("The monolith starts to charge. Keep the shades away from it!");
    });
    return true;
  }
  tick(now) {
    if (this.solved || this.charge === null) return;
    this.shades = this.shades.filter(alive);
    if (now % 8 === 0 && this.shades.length < 1 + this.players.length * 2) {
      const [x, y] = Common.pick([[2, 2], [13, 2], [2, 13], [13, 13], [3, 5], [12, 5], [3, 11], [12, 11]]);
      const shade = this.fighter(Fighting.nearest("mysteriousShade", fitting(this, 0.45)), x, y, { calm: true, loot: false });
      if (shade) this.shades.push(shade);
    }
    const draining = this.shades.filter((shade) => !shade.getCombat().getTarget?.());
    for (const shade of draining) if (now % 4 === 0) { shade.setPositionToFace(this.npc.getLocation()); Common.animate(shade, 13398); }
    this.charge += draining.length ? -0.7 * draining.length : 2;
    if (this.charge >= 100) { this.clearShades(); this.solve(); }
    else if (this.charge < 0) {
      this.charge = null;
      this.clearShades();
      this.npc = this.become(this.npc, MONOLITH.idle[this.theme]);
      this.tell("The shades have drained the monolith. It will have to be activated again.");
    }
  }
  clearShades() { for (const shade of this.shades) if (alive(shade)) this.floor.dismiss(shade); this.shades = []; }
}

/** Ghosts that keep coming back as long as the one that binds them is about. They all look the same. */
class RestlessGhosts extends Challenge {
  get lockedText() { return this.solved ? null : "The door won't open while the ghosts haunt this room. One of them binds the others here."; }
  get solvedText() { return "The ghost that bound the others is gone, and they fade with it. The doors unlock."; }
  arrive() {
    this.ghosts = [];
    const id = Fighting.nearest("restlessGhost", fitting(this, 0.6), GUESTS), many = 4 + this.floor.party.members.length;
    const binder = Common.below(many);
    for (let i = 0; i < many; i++) this.raise(id, ...this.anywhere(1, { from: 3, to: 12 }), i === binder);
  }
  raise(id, x, y, binds) {
    const ghost = this.fighter(id, x, y, { loot: false, fell: () => {
      if (this.solved) return;
      if (binds) { for (const other of this.ghosts) if (other !== ghost && alive(other)) this.floor.dismiss(other); return this.solve(); }
      this.tell("The ghost fades, but something calls it back.");
      Common.later(8, () => { if (!this.floor.ended && !this.solved) { this.ghosts = this.ghosts.filter((one) => one !== ghost); this.raise(id, x, y, false); } });
    } });
    if (ghost) this.ghosts.push(ghost);
  }
}

/** A mercenary leader whose men take every blow meant for the leader. */
class MercenaryLeader extends Challenge {
  get lockedText() { return this.solved ? null : "The mercenaries won't let you leave."; }
  get solvedText() { return "The last of the mercenaries is dead. The doors unlock."; }
  arrive() {
    this.left = new Set();
    const add = (id, x, y) => { const npc = this.fighter(id, x, y, { fell: () => { this.left.delete(npc); if (!this.left.size) this.solve(); } }); if (npc) this.left.add(npc); return npc; };
    this.leader = add(Fighting.nearest("mercenaryLeader", fitting(this, 0.8), GUESTS), 7, 10);
    for (let i = 0; i < 2 + this.floor.party.members.length; i++) add(Fighting.nearest(Common.pick(["forgottenWarrior", "forgottenRanger", "forgottenMage"]), fitting(this, 0.5)), ...this.anywhere(1, { from: 4, to: 11 }));
    if (this.leader) this.leader.dungeonGuards = (hit) => {
      if (this.left.size <= 1) return;
      hit.setTotalDamage(0);
      const player = hit.getAttacker?.()?.getAsPlayer?.();
      if (player && Common.oneIn(3)) Common.message(player, "The leader's men take the blow. Deal with them first.");
    };
  }
}

/** Four exiled familiars. The skinweaver keeps the others on their feet. */
class RamokeeExiles extends Challenge {
  get lockedText() { return this.solved ? null : "The door won't open while there are exiles about."; }
  get solvedText() { return "The last exile falls, and the doors unlock."; }
  arrive() {
    this.exiles = new Map();
    [["ramokeeSkinweaver", 4, 10], ["ramokeeBloodrager", 10, 10], ["ramokeeStormbringer", 5, 5], ["ramokeeDeathslinger", 10, 5]].forEach(([name, x, y]) => {
      const npc = this.fighter(Fighting.nearest(name, fitting(this, 0.6), GUESTS), x, y, { fell: () => { this.exiles.delete(name); if (!this.exiles.size) this.solve(); } });
      if (npc) this.exiles.set(name, npc);
    });
  }
  tick(now) {
    const healer = this.exiles.get("ramokeeSkinweaver");
    if (this.solved || now % 8 || !alive(healer)) return;
    const hurt = [...this.exiles.values()].filter((npc) => npc !== healer && alive(npc) && npc.getHitpoints() < npc.getMaxHitpoints());
    if (!hurt.length) return;
    Common.animate(healer, 13676);
    for (const npc of hurt) { npc.heal(Math.ceil(npc.getMaxHitpoints() * 0.12)); Common.show(npc, 1207); }
  }
}

/** A ferret with the key that runs from hole to hole: chop a branch, make a trap of it and leave it on a hole. */
const HOLES = [[3, 3], [3, 7], [4, 12], [9, 8], [11, 4], [13, 11]];
const BRANCHES = [49589, 49590, 49591, 54005, 36418], TRAP = { set: 49592, sprung: 49593 };
const LOGS = 17377, SIMPLE_TRAP = 17378, RUNNER = 11007;
Things.alsoUses(BRANCHES, Object.values(TRAP));
class HunterFerret extends Challenge {
  get lockedText() { return this.solved ? null : "The door is locked. That ferret seems to have something in its mouth..."; }
  get solvedText() { return "The ferret drops a key, and you unlock the doors with it."; }
  arrive() { this.at = 0; this.ferret = this.spawn(RUNNER, ...HOLES[0], { still: true }); this.traps = new Map(); }
  click(player, id, object) {
    if (id === BRANCHES[this.theme]) {
      this.act(player, { skill: "WOODCUTTING", what: "cut these branches", tool: "hatchet", ticks: 3 }, () => { if (!Work.give(player, LOGS)) return; Common.message(player, "You cut some dry logs."); });
      return true;
    }
    if (id === TRAP.sprung) { this.act(player, { move: TAKING, ticks: 1 }, () => { this.floor.remove(object); this.solve(); }); return true; }
    if (id === TRAP.set) {
      this.act(player, { move: TAKING, ticks: 1 }, () => { const key = this.spot(object.getLocation()).join(); if (!this.traps.has(key)) return; this.traps.delete(key); this.floor.remove(object); Work.give(player, SIMPLE_TRAP); });
      return true;
    }
    return false;
  }
  item(player, id, option) {
    if (id === LOGS) this.act(player, { skill: "HUNTER", what: "make a trap", move: CRAFTING }, () => { if (!Work.has(player, LOGS)) return false; Work.take(player, LOGS); Work.give(player, SIMPLE_TRAP); });
    else if (id === SIMPLE_TRAP && option === "Lay") {
      const [x, y] = this.spot(player.getLocation()), key = `${x},${y}`;
      if (this.solved) return true;
      if (!HOLES.some((hole) => hole.join() === key)) Common.message(player, "A trap only makes sense on top of one of the holes in the floor.");
      else if (this.traps.has(key)) Common.message(player, "There's a trap here already.");
      else this.act(player, { skill: "HUNTER", what: "lay this trap", move: 827 }, () => { if (!Work.has(player, SIMPLE_TRAP)) return false; Work.take(player, SIMPLE_TRAP); this.traps.set(key, this.put(TRAP.set, x, y)); player.moveTo(this.beside(x, y)); });
    } else return false;
    return true;
  }
  beside(x, y) { const [dx, dy] = STEP.find(([ax, ay]) => this.floor.free(this.tile(x + ax, y + ay))) ?? [0, 0]; return this.tile(x + dx, y + dy); }
  tick(now) {
    if (this.solved || !this.ferret || now % 6) return;
    let next = Common.below(HOLES.length - 1);
    if (next >= this.at) next++;
    this.at = next;
    Common.animate(this.ferret, 13318);
    Common.later(1, () => {
      if (this.floor.ended || !this.ferret) return;
      const key = HOLES[next].join(), trap = this.traps.get(key);
      if (!trap) return this.ferret.moveTo(this.tile(...HOLES[next]));
      this.traps.delete(key);
      if (Common.oneIn(4)) { this.floor.remove(trap); this.tell("The ferret sees through a trap and breaks it."); return this.ferret.moveTo(this.tile(...HOLES[next])); }
      this.floor.dismiss(this.ferret);
      this.ferret = null;
      this.swap(trap, TRAP.sprung);
      this.tell("One of the traps snaps shut. The ferret is inside!");
    });
  }
}

/** A construct without one of its parts. Mended and charged, it breaks down the rune-covered doors. */
const LUMPS = [49543, 49544, 49545, 49545, 49545], RUNED = [49540, 49541, 49542, 53994, 53994];
const LUMP = 17364, PARTS = [[17365, 17368], [17366, 17370], [17367, 17372]];
const DAMAGED = [11002, 11003, 11004], DORMANT = 11005, MAGIC = 11006;
Things.alsoUses(LUMPS, RUNED);
class MagicalConstruct extends Challenge {
  get solvedText() { return "The construct lumbers off and smashes the rune-covered doors. The way on is clear."; }
  arrive() { this.lacks = Common.below(3); this.npc = this.spawn(DAMAGED[this.lacks], 7, 6, { still: true }); }
  click(player, id) {
    if (id !== LUMPS[this.theme]) return false;
    this.act(player, { move: TAKING, ticks: 1 }, () => { if (!Work.has(player, CHISEL)) Work.give(player, CHISEL); if (Work.give(player, LUMP)) Common.message(player, "You take a lump of magic rock."); });
    return true;
  }
  item(player, id) {
    if (id === LUMP) Work.pickItem(player, "What do you carve?", PARTS.map(([raw]) => raw), (raw) => this.inside(player) && this.act(player, { skill: "CRAFTING", what: "carve this", needs: CHISEL, move: CRAFTING, ticks: 3 }, () => {
      if (!Work.has(player, LUMP)) return false;
      Work.take(player, LUMP);
      Work.give(player, raw);
    }));
    else {
      const part = PARTS.find(([raw]) => raw === id);
      if (!part) return false;
      this.act(player, { skill: "RUNECRAFTING", what: "imbue this", anim: 13659, ticks: 3 }, () => { if (!Work.has(player, id)) return false; Work.take(player, id); Work.give(player, part[1]); });
    }
    return true;
  }
  clickNpc(player, id, npc) {
    if (npc !== this.npc) return false;
    if (id === DORMANT) this.act(player, { skill: "MAGIC", what: "charge the construct", anim: 13659, ticks: 3 }, () => {
      if (Things.oldNpc(this.npc.getId()) !== DORMANT) return false;
      this.npc = this.become(this.npc, MAGIC);
      Common.animate(this.npc, 13701);
      Common.later(2, () => { if (this.floor.ended) return; for (const door of this.find(RUNED[this.theme])) this.floor.remove(door); this.solve(); });
    });
    else if (id === MAGIC) return false;
    else this.mend(player);
    return true;
  }
  mend(player) {
    const [, part] = PARTS[this.lacks], name = Work.nameOf(part).toLowerCase();
    if (!Work.has(player, part)) return Common.message(player, `The construct is missing ${/arm/.test(name) ? "an arm" : /leg/.test(name) ? "a leg" : "its head"}. A new one could be carved from magic rock and imbued.`);
    this.act(player, { skill: "CONSTRUCTION", what: "mend the construct", anim: MENDING, ticks: 4 }, () => {
      if (!Work.has(player, part) || Things.oldNpc(this.npc.getId()) === DORMANT) return false;
      Work.take(player, part);
      this.npc = this.become(this.npc, DORMANT);
      Common.message(player, "The construct is whole again, but there's no life in it.");
    });
  }
  useItemOnNpc(player, item, npc) { if (npc !== this.npc || Things.oldNpc(npc.getId()) === DORMANT) return false; this.mend(player); return true; }
}

/** A hoarder with riddles. Each answer is a thing somewhere in the side rooms. */
const RIDDLER = 11011, RIDDLES_ASKED = 3;
const RIDDLES = {
  17379: "I was a tree, then I was light. Now a breath of wind would scatter me.", 17381: "My coat is yellow and comes off in strips. A monkey would thank you for me.",
  17383: "I hang from a string, but the good gods look away from me.", 17385: "Red as what I'm named for, and mages pay dearly to spill me.",
  17387: "I held somebody up all their life. Bury me and somebody listens.", 17389: "I'm pulled every day and never complain, but without me the archer goes hungry.",
  17391: "I have a head and never a hat, and everybody wants more of me.", 17393: "I once flew without knowing how. Now I steer what kills.",
  17395: "I'm a drink, but I'd rather be on fire.", 17397: "I'm long and wet and I like the dark. Mind the bones.",
  17399: "I stand by the water all day and hope something bites.", 17401: "I only have one thing to say, and nails hear it best.",
  17403: "I'm nearly ready to fly, but I've lost my point.", 17405: "I spend my life in front of somebody else, taking what was meant for them.",
  17407: "I have one foot and a hat, and I grow where nobody sweeps.", 17409: "I have an eye and can't see, and I leave a thread wherever I go.",
  17411: "A drop of me makes a scratch into something worse.", 17413: "I'm clear and dull and go into every potion first.",
};
const FOUND = { chest: [17383, 17385, 17391, 17405, 17409, 17411], barrel: [17381, 17395, 17397, 17407, 17413], patch: [17379, 17387], floor: [17389, 17393, 17399, 17401, 17403] };
const HOARD = { chest: [0, 49595, 49596, 49596, 49596], barrel: [0, 49598, 49599, 49599, 49599], patch: [50076, 50076, 50076, 53845, 55567], door: [0, 49601, 49602, 49602, 37197], opened: [0, 49604, 49605, 49605, 37198] };
Things.alsoUses(Object.values(HOARD));
class Hoardstalker extends Challenge {
  get lockedText() { return this.solved ? null : "The door is locked. The hoardstalker watches you with interest."; }
  get solvedText() { return null; }
  arrive() {
    this.npc = this.spawn(RIDDLER, 7, 9, { still: true });
    const all = Object.keys(RIDDLES).map(Number);
    this.asks = [];
    while (this.asks.length < RIDDLES_ASKED) this.asks.push(...all.splice(Common.below(all.length), 1));
    for (const item of FOUND.floor) this.floor.drop(item, 1, this.tile(Common.between(11, 13), Common.between(10, 13)));
  }
  clickNpc(player, id, npc, option) {
    if (npc !== this.npc) return false;
    if (this.solved) this.say(player, RIDDLER, "You have a sharp mind. The doors are open to you.");
    else if (option === "Get-Riddle") this.riddle(player);
    else this.say(player, RIDDLER, `I collect things, and I like riddles. Bring me the answers to ${this.asks.length === 1 ? "one more" : `${this.asks.length} of them`}, and I'll open the doors. All you need is in the side rooms.`);
    return true;
  }
  riddle(player, first = "") { this.say(player, RIDDLER, `${first}${RIDDLES[this.asks[0]]} What am I?`); }
  useItemOnNpc(player, item, npc) {
    if (npc !== this.npc || this.solved) return false;
    if (item !== this.asks[0]) { this.say(player, RIDDLER, RIDDLES[item] ? "No, that's not it. Think again!" : "What would I want with that?"); return true; }
    Work.take(player, item);
    this.asks.shift();
    if (this.asks.length) this.riddle(player, "That's right! Now then: ");
    else { this.solve(); this.say(player, RIDDLER, "Right again! You've earned your way out. The doors are open."); }
    return true;
  }
  click(player, id, object) {
    const where = ["chest", "barrel", "patch"].find((kind) => HOARD[kind][this.theme] === id);
    if (where) Work.pickItem(player, "You find a few odd things. What do you take?", FOUND[where], (item) => { if (this.inside(player)) { Work.move(player, TAKING); Work.give(player, item); } });
    else if (id === HOARD.door[this.theme]) {
      const [, y] = this.spot(object.getLocation());
      const job = y === 13 ? { skill: "STRENGTH", what: "force this door", move: 4177 } : { skill: "THIEVING", what: "pick this lock", move: REACHING };
      this.act(player, { ...job, ticks: 3 }, () => { this.floor.remove(object); });
    } else return false;
    return true;
  }
}

/** Insects on a pond. One of them has swallowed the key. */
const SKATER = 12089;
class Pondskaters extends Challenge {
  get solvedText() { return "This one swallowed a key! You unlock the doors with it."; }
  arrive() {
    // They keep to the water right by the edge.
    const land = this.reach([7, 1]), water = (x, y) => !land.has(`${x},${y}`) && x > 2 && x < 13 && y > 2 && y < 13 && !this.objectAt(x, y);
    this.shore = new Set();
    for (let x = 3; x < 13; x++) for (let y = 3; y < 13; y++) if (water(x, y) && !this.floor.free(this.tile(x, y)) && STEP.some(([dx, dy]) => land.has(`${x + dx},${y + dy}`))) this.shore.add(`${x},${y}`);
    const tiles = [...this.shore].map((key) => key.split(",").map(Number));
    this.skaters = [];
    for (let i = 0; i < 5 && tiles.length; i++) {
      const [at] = tiles.splice(Common.below(tiles.length), 1), npc = this.spawn(SKATER + this.theme, ...at, { still: true });
      if (npc) this.skaters.push({ npc, at });
    }
    this.key = Common.below(this.skaters.length);
    this.skaters.forEach((skater, i) => { skater.key = i === this.key; });
  }
  tick(now) {
    if (this.solved || now % 3) return;
    for (const skater of this.skaters) {
      if (Common.oneIn(3)) continue;
      const [x, y] = skater.at, ways = STEP.map(([dx, dy]) => [x + dx, y + dy]).filter((to) => this.shore.has(to.join()) && !this.skaters.some((other) => other.at.join() === to.join()));
      if (!ways.length) continue;
      const here = skater.npc.getLocation(), to = Common.pick(ways), there = this.tile(...to);
      skater.at = to;
      Common.walk(skater.npc, there.getX() - here.getX(), there.getY() - here.getY());
    }
  }
  clickNpc(player, id, npc) {
    const skater = this.skaters.find((one) => one.npc === npc);
    if (!skater) return false;
    this.act(player, { skill: "HUNTER", what: "catch these", move: 827, ticks: 1 }, () => {
      if (!this.skaters.includes(skater)) return false;
      if (Common.oneIn(3)) { Common.message(player, "It slips through your fingers."); return false; }
      this.skaters = this.skaters.filter((one) => one !== skater);
      this.floor.dismiss(npc);
      if (skater.key) this.solve();
      else Common.message(player, "You catch the pondskater, but there's nothing in it.");
    });
    return true;
  }
}

/** A broken barrel to mend, fill under a pipe and push onto a pressure pad. */
const BARREL = { full: 11072, empty: 11073, broken: 11075 }, BITS = 17422;
const PIPES = { devour: [49686, 49688, 49690, 54287, 39968], expel: [49687, 49689, 49692, 54288, 39969] }, PAD = [10, 9], PIPE_X = [6, 7, 8, 9], PIPE_ROW = 9;
Things.alsoUses(PIPES.devour, PIPES.expel);
class BarrelPuzzle extends Challenge {
  get solvedText() { return "The pad sinks under the weight of the barrel, and the doors unlock."; }
  arrive() {
    this.floor.drop(BITS, 1, this.tile(Common.between(10, 11), Common.between(7, 8)));
    this.pipe = 0;
    // Only places the barrel can still get to the pad from.
    const floor = new Set(this.reach([7, 1]));
    const good = (x, y) => floor.has(`${x},${y}`) && x >= 2 && x <= 13 && y >= 6 && y <= 9;
    this.good = new Set([PAD.join()]);
    for (let more = true; more;) {
      more = false;
      for (let x = 2; x < 14; x++) for (let y = 6; y < 10; y++) {
        if (this.good.has(`${x},${y}`) || !good(x, y)) continue;
        if (STEP.some(([dx, dy]) => this.good.has(`${x + dx},${y + dy}`) && floor.has(`${x - dx},${y - dy}`) && (dy === 0 || y + dy === PIPE_ROW || y < 9))) { this.good.add(`${x},${y}`); more = true; }
      }
    }
    this.barrel = this.spawn(BARREL.broken, 4, 8, { still: true });
    this.kind = "broken";
    this.expel(0);
  }
  expel(which) {
    this.pipe = which;
    PIPE_X.forEach((x, i) => this.put((i === which ? PIPES.expel : PIPES.devour)[this.theme], x, 10, 3, 0));
  }
  tick(now) {
    if (this.solved) return;
    if (now % 10 === 0) this.expel((this.pipe + 1 + Common.below(3)) % 4);
    this.soak();
  }
  /** What the pipe over the barrel does to it. */
  soak() {
    const [x, y] = this.spot(this.barrel.getLocation());
    if (y !== PIPE_ROW || !PIPE_X.includes(x) || this.barrel.dungeonMoving) return;
    const filling = PIPE_X[this.pipe] === x;
    if (filling && this.kind === "empty") this.turnInto("full", "The pipe fills the barrel.");
    else if (!filling && this.kind === "full") this.turnInto("empty", "The pipe sucks the barrel empty.");
  }
  /** The row under the pipes runs along a wall, which is no obstacle. */
  clear(tile) { return !(this.floor.area.getClip(tile) & FILLED) && !this.floor.objectAt(tile); }
  turnInto(kind, text) { this.kind = kind; this.barrel = this.become(this.barrel, BARREL[kind]); this.tell(text); }
  clickNpc(player, id, npc) {
    if (npc !== this.barrel) return false;
    if (this.kind === "broken") {
      if (!Work.has(player, BITS)) Common.message(player, "Some bits of the barrel are missing. They must be somewhere in this room.");
      else this.act(player, { skill: "CONSTRUCTION", what: "mend the barrel", anim: MENDING, ticks: 4 }, () => { if (!Work.has(player, BITS) || this.kind !== "broken") return false; Work.take(player, BITS); this.turnInto("empty", "The barrel is as good as new, and empty."); });
    } else if (!this.solved) this.shove(player, npc, false, (x, y) => this.good.has(`${x},${y}`));
    return true;
  }
  moved() {
    this.soak();
    if (this.spot(this.barrel.getLocation()).join() !== PAD.join()) return;
    if (this.kind === "full") this.solve();
    else { this.tell("The empty barrel is too light for the pad, and rolls back."); this.barrel.moveTo(this.tile(4, 8)); }
  }
}

/** Five shy ferrets, each of which belongs on the plate of its colour. */
const plates = (first, last) => [0, 1, 2, 3].map((i) => first + 2 * i).concat(last), pressed = (first, last) => [0, 1, 2, 3].map((i) => first + 2 * i + 1).concat(last);
const FERRETS = [
  { name: "red", plate: [13, 7], up: plates(54364, 33609), down: pressed(54364, 33611), npc: 12165 },
  { name: "blue", plate: [4, 6], up: plates(54372, 33617), down: pressed(54372, 33618), npc: 12167 },
  { name: "green", plate: [9, 12], up: plates(54380, 33619), down: pressed(54380, 33623), npc: 12171 },
  { name: "yellow", plate: [2, 13], up: plates(54388, 33624), down: pressed(54388, 33629), npc: 12169 },
  { name: "orange", plate: [8, 3], up: plates(54396, 33631), down: pressed(54396, 33632), npc: 12173 },
];
Things.alsoUses(FERRETS.map(({ up, down }) => [up, down]));
class ColouredFerrets extends Challenge {
  get solvedText() { return "The last ferret settles down on its plate, and the doors unlock."; }
  arrive() {
    this.ferrets = FERRETS.map((ferret) => ({ ...ferret, plate: this.plateOf(ferret), home: false, mob: this.spawn(ferret.npc, ...this.anywhere(1, { from: 5, to: 10 }), { still: true }) }));
  }
  plateOf({ up, plate }) { const [object] = this.find(up[this.theme], FLOORING); return object ? this.spot(object.getLocation()) : plate; }
  clickNpc(player, id, npc) {
    const ferret = this.ferrets.find(({ mob }) => mob === npc);
    if (!ferret) return false;
    if (ferret.home) Common.message(player, "It looks happy where it is.");
    else {
      const from = player.getLocation(), at = npc.getLocation(), dx = Math.sign(at.getX() - from.getX()), dy = Math.sign(at.getY() - from.getY());
      Work.move(player, 859);
      this.run(ferret, dx, dy, 3);
    }
    return true;
  }
  /** Off it goes, straight on until something stops it or it finds its plate. */
  run(ferret, dx, dy, steps) {
    if (!steps || ferret.home || this.floor.ended || (!dx && !dy)) return;
    const to = ferret.mob.getLocation().transform(dx, dy), [x, y] = this.spot(to);
    if (x < 1 || x > 14 || y < 1 || y > 14 || !this.floor.free(to) || this.ferrets.some((other) => other !== ferret && other.mob.getLocation().equals(to))) return;
    Common.walk(ferret.mob, dx, dy);
    Common.later(1, () => { if (!this.floor.ended && !this.arrived(ferret)) this.run(ferret, dx, dy, steps - 1); });
  }
  arrived(ferret) {
    if (ferret.home) return true;
    if (this.spot(ferret.mob.getLocation()).join() !== ferret.plate.join()) return false;
    ferret.home = true;
    this.put(ferret.down[this.theme], ...ferret.plate, 0, FLOORING);
    ferret.mob = this.become(ferret.mob, ferret.npc + 1);
    if (this.ferrets.every(({ home }) => home)) this.solve();
    else this.tell(`The ${ferret.name} ferret curls up on its plate.`);
    return true;
  }
  tick(now) {
    if (this.solved) return;
    for (const ferret of this.ferrets) if (!ferret.home) this.arrived(ferret);
    if (now % 12) return;
    // Now and then one trots off by itself, so none ends up in a corner for good.
    for (const ferret of this.ferrets) if (!ferret.home && Common.oneIn(3)) this.run(ferret, ...Common.pick(STEP), 1);
  }
}

module.exports = {
  monoliths: Monolith, ghosts: RestlessGhosts, mercenary: MercenaryLeader, exiles: RamokeeExiles, trap: HunterFerret, construct: MagicalConstruct,
  hoardstalker: Hoardstalker, pondskaters: Pondskaters, barrels: BarrelPuzzle, ferrets: ColouredFerrets, RIDDLES, FOUND,
};
