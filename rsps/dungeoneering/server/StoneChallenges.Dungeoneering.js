/** Challenge rooms about stone: statues to arm, copy or fear, a ceiling that comes down, gaps, grooves and blades. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Work = require("./Work.Dungeoneering");
const { Challenge, STEP, FLOORING } = require("./Challenge.Dungeoneering");

const CRAFTING = 1248, MENDING = 14566, JUMPING = 3067, CHISEL = 17444;

/** A room that is falling in. Prop it up before it falls on everybody. */
const STRUTS = [49609, 49610, 49611, 54061, 37320], PROPPED = [49612, 49613, 49614, 54062, 54062];
const DEBRIS = [49615, 49616, 49617, 49618, 49619, 49620, 49621, 49622, 49623, 49624, 54063, 54064, 38857, 39478];
Things.alsoUses(STRUTS, PROPPED, DEBRIS);
class CollapsingRoom extends Challenge {
  get lockedText() { return this.solved ? null : "The frame is stuck. The ceiling presses down on it, and the struts won't hold it for long."; }
  get solvedText() { return "The struts hold. The ceiling settles and the doors come loose."; }
  arrive() { this.left = this.find(STRUTS[this.theme], 0).length; }
  click(player, id, object) {
    if (DEBRIS.includes(id)) this.act(player, { skill: "MINING", what: "clear this", tool: "pickaxe", ticks: 3 }, () => { this.floor.remove(object); });
    else if (id === STRUTS[this.theme]) this.act(player, { skill: "CONSTRUCTION", what: "mend this strut", anim: MENDING, ticks: 3 }, () => {
      if (object.dungeonPropped) return false;
      object.dungeonPropped = true;
      this.swap(object, PROPPED[this.theme]);
      if (--this.left <= 0) this.solve();
    });
    else return false;
    return true;
  }
  tick(now) {
    if (this.solved || now % 12) return;
    for (const player of this.players) {
      const at = player.getLocation();
      Common.message(player, "The ceiling groans above you...");
      Common.later(3, () => {
        if (this.floor.ended || this.solved || !this.inside(player)) return;
        Common.showAt(this.floor.area, at, 2759);
        if (player.getLocation().equals(at)) { Common.message(player, "A rock falls on you."); this.sting(player, 0.15); }
      });
    }
  }
}

/** Stone weapons: cut from a crumbling wall and carved, for statues that have lost theirs. */
const WALLS = [49647, 49648, 49649, 53991, 39900], BLOCK = 17415, WEAPONS = [17416, 17418, 17420], SWORD = 0, BOW = 1, STAFF = 2;
Things.alsoUses(WALLS);
class StoneWeapons extends Challenge {
  click(player, id) {
    if (id !== WALLS[this.theme]) return false;
    this.act(player, { skill: "MINING", what: "mine this wall", tool: "pickaxe", ticks: 3 }, () => { if (!Work.has(player, CHISEL)) Work.give(player, CHISEL); Work.give(player, BLOCK); });
    return true;
  }
  item(player, id) {
    if (id !== BLOCK) return false;
    Work.pickItem(player, "What do you carve?", WEAPONS, (weapon) => this.inside(player) && this.act(player, { skill: "CRAFTING", what: "carve this", needs: CHISEL, move: CRAFTING, ticks: 3 }, () => {
      if (!Work.has(player, BLOCK)) return false;
      Work.take(player, BLOCK);
      Work.give(player, weapon);
    }));
    return true;
  }
  clickNpc(player, id, npc) {
    const statue = this.statues.find((one) => one.npc === npc);
    if (!statue || statue.done) return false;
    const held = WEAPONS.filter((weapon) => Work.has(player, weapon));
    if (!held.length) Common.message(player, "Its hands are empty. A weapon of stone would suit it.");
    else if (held.length === 1) this.arm(player, statue, held[0]);
    else Work.pickItem(player, "Which weapon do you give it?", held, (weapon) => this.inside(player) && this.arm(player, statue, weapon));
    return true;
  }
  useItemOnNpc(player, item, npc) {
    const statue = WEAPONS.includes(item) && this.statues.find((one) => one.npc === npc && !one.done);
    if (statue) this.arm(player, statue, item);
    return !!statue;
  }
  arm(player, statue, weapon) {
    this.act(player, { move: 832, ticks: 1 }, () => {
      if (statue.done || !Work.has(player, weapon)) return false;
      Work.take(player, weapon);
      const which = WEAPONS.indexOf(weapon);
      if (which !== statue.needs) { Common.message(player, "The statue crushes the weapon in its hand, and the splinters fly at you."); this.sting(player, 0.2); return false; }
      statue.done = true;
      statue.npc = this.become(statue.npc, statue.armed(which), { face: statue.face });
      if (this.statues.every(({ done }) => done)) this.solve();
    });
  }
}

/** Three statues: a mage, a warrior and an archer, each to get the weapon that goes with what it wears. */
const TRIO = {
  bare: (kind, theme) => (theme < 3 ? 11036 + 3 * kind + theme : (theme === 3 ? 12094 : 13057) + kind),
  /** The archer comes first among those that hold what they should, then the mage and the warrior. */
  armed: (kind, theme) => { const place = [1, 2, 0][kind]; return theme < 3 ? 11045 + 3 * place + theme : (theme === 3 ? 12097 : 13060) + place; },
};
const WEARS = [STAFF, SWORD, BOW];
class ThreeStatues extends StoneWeapons {
  get solvedText() { return "The statues lift their weapons, and the doors unlock."; }
  arrive() {
    const kinds = [0, 1, 2].sort(() => Math.random() - 0.5);
    this.statues = [[4, 4], [10, 4], [7, 10]].map(([x, y], i) => {
      const old = this.objectAt(x, y, 10, 2);
      if (old) this.floor.remove(old);
      const kind = kinds[i];
      return { npc: this.spawn(TRIO.bare(kind, this.theme), x, y, { still: true }), needs: WEARS[kind], armed: () => TRIO.armed(kind, this.theme) };
    });
  }
}

/** Five armed statues, and five across from them that need what beats them. */
const ROW = { bare: [11012, 11013, 11014, 12106, 13049], foe: (theme, weapon) => (theme < 3 ? 11018 + 3 * weapon + theme : (theme === 3 ? 12108 : 13051) + weapon), friend: (theme, weapon) => (theme < 3 ? 11027 + 3 * weapon + theme : (theme === 3 ? 12111 : 13054) + weapon) };
/** Spells beat swords, swords beat bows, bows beat spells. */
const BEATS = [STAFF, SWORD, BOW];
class TenStatues extends StoneWeapons {
  get solvedText() { return "The statues in the north lower their weapons, beaten, and the doors unlock."; }
  arrive() {
    this.statues = [1, 4, 7, 10, 13].map((x) => {
      for (const y of [5, 9]) { const old = this.objectAt(x, y, 10, 2); if (old) this.floor.remove(old); }
      const weapon = Common.below(3), south = this.tile(x, 1), north = this.tile(x, 14);
      this.spawn(ROW.foe(this.theme, weapon), x, 9, { still: true, face: south });
      return { npc: this.spawn(ROW.bare[this.theme], x, 5, { still: true, face: north }), face: north, needs: BEATS[weapon], armed: (which) => ROW.friend(this.theme, which) };
    });
  }
}

/** Statues that show off a move, for whoever stands on the pad in front of them to copy. */
const PADS = [[[6, 7], [3, 7]], [[6, 4], [3, 4]], [[8, 7], [11, 7]], [[8, 4], [11, 4]], [[7, 8], [7, 11]]];
const LEADERS = [10966, 10967, 10968, 12114, 12960], BROKEN = [10972, 10973, 10974, 12116, 12962], TO_COPY = 3;
const EMOTES = [[855, "nod"], [856, "shake its head"], [858, "bow"], [859, "shake its fist"], [857, "think"], [863, "wave"], [2113, "shrug"], [862, "cheer"], [864, "beckon"], [861, "laugh"], [2109, "jump for joy"], [2111, "yawn"], [866, "dance"], [860, "cry"]];
class FollowTheLeader extends Challenge {
  get solvedText() { return "The statues bow to you, and the doors unlock."; }
  arrive() {
    const many = Math.min(5, Math.max(1, this.floor.players.length)), order = PADS.map((_, i) => i).sort(() => Math.random() - 0.5);
    this.leaders = [];
    order.forEach((which, i) => {
      const [pad, at] = PADS[which], npc = this.spawn((i < many ? LEADERS : BROKEN)[this.theme], ...at, { still: true, face: this.tile(...pad) });
      if (i < many) this.leaders.push({ npc, pad, copied: 0, emote: null, since: 0 });
    });
  }
  tick() {
    if (this.solved) return;
    for (const leader of this.leaders) {
      const player = this.players.find((one) => this.spot(one.getLocation()).join() === leader.pad.join());
      if (!player) { leader.emote = null; continue; }
      if (leader.copied >= TO_COPY) continue;
      if (!leader.emote || --leader.since <= 0) {
        leader.emote ??= Common.pick(EMOTES);
        leader.since = 10;
        Common.animate(leader.npc, leader.emote[0]);
        Common.message(player, `The statue seems to ${leader.emote[1]}.`);
      }
    }
  }
  /** Somebody made one of the usual moves. */
  emoted(player, sequence) {
    const leader = !this.solved && this.leaders.find(({ pad, emote }) => emote && this.spot(player.getLocation()).join() === pad.join());
    if (!leader || leader.copied >= TO_COPY) return;
    const right = leader.emote[0] === sequence;
    leader.emote = null;
    if (!right) { leader.copied = 0; Common.message(player, "That wasn't it. The statue starts over."); return this.sting(player, 0.1); }
    leader.copied++;
    Common.message(player, leader.copied < TO_COPY ? "The statue is pleased." : "The statue has seen enough.");
    if (this.leaders.every(({ copied }) => copied >= TO_COPY)) this.solve();
  }
}

/** A lodestone behind a floor full of gaps, and a crystal to wake it with. */
const GAPS = [49567, 49568, 49569, 49569, 35853], LODESTONE = [49570, 49571, 49572, 54235, 35858], AWAKE = 49573, CRYSTAL = 17376;
Things.alsoUses(GAPS, LODESTONE, AWAKE);
class LodestonePower extends Challenge {
  get solvedText() { return "The lodestone wakes, and its power unlocks the doors."; }
  arrive() { const [x, y] = Common.pick([[13, 12], [13, 9], [13, 6]]); this.floor.drop(CRYSTAL, 1, this.tile(x, y)); }
  click(player, id, object) {
    if (id === GAPS[this.theme]) this.jump(player, object);
    else if (id === LODESTONE[this.theme]) this.act(player, { skill: "MAGIC", what: "wake the lodestone", needs: CRYSTAL, move: 832, ticks: 2 }, () => { if (!Work.has(player, CRYSTAL)) return false; Work.take(player, CRYSTAL); this.swap(object, AWAKE); this.solve(); });
    else return false;
    return true;
  }
  jump(player, object) {
    const at = object.getLocation(), here = player.getLocation(), dx = at.getX() - here.getX(), dy = at.getY() - here.getY();
    if (Math.abs(dx) + Math.abs(dy) !== 1) return;
    const to = at.transform(dx, dy);
    if (!this.floor.free(to) && (this.floor.area.getClip(to) & 0x200100)) return Common.message(player, "There's nothing to land on over there.");
    this.act(player, { skill: "AGILITY", what: "jump over", move: JUMPING, ticks: 1 }, () => {
      if (Common.oneIn(7)) { Common.message(player, "You lose your footing and scramble back up."); this.sting(player, 0.15); return false; }
      player.moveTo(to);
    });
  }
  useItem(player, item, id, object) { return item === CRYSTAL && this.click(player, id, object); }
}

/** Three rows of grooves in the floor. In each row one is harmless. */
const grooves = (first) => Array.from({ length: 12 }, (_, i) => first + 2 * i);
const GROOVES = [grooves(49390), grooves(49414), grooves(49438), grooves(54336), [33713, 33785, 33787, 33812, 33826, 33831, 33840, 33862, 33882, 33911, 33914, 54358]], KNOWN = [49391, 49415, 49439, 54337, 33786];
Things.alsoUses(GROOVES, KNOWN);
class SuspiciousGrooves extends Challenge {
  get solvedText() { return "That was the last of the grooves. The doors unlock."; }
  arrive() { this.safe = [Common.below(4), Common.below(4), Common.below(4)]; }
  click(player, id, object, option) {
    if (!GROOVES[this.theme].includes(id) && id !== KNOWN[this.theme]) return false;
    const [x, y] = this.spot(object.getLocation()), row = (y - 3) / 2, safe = this.safe[row] === x - 6;
    if (option === "Investigate") {
      this.act(player, { skill: "THIEVING", what: "make sense of these grooves", move: 881, ticks: 3 }, () => {
        if (Common.oneIn(3)) { Common.message(player, "You can't make anything of these."); return false; }
        Common.message(player, safe ? "These look harmless." : "Something sharp hides in there. Better not.");
      });
      return true;
    }
    const [, from] = this.spot(player.getLocation());
    if (Math.abs(from - y) > 1) return true;
    const to = from < y ? y + 1 : y - 1;
    this.act(player, { ticks: 1 }, () => {
      if (!safe) { Common.message(player, "Blades shoot out of the grooves!"); Common.show(player, 2759); this.sting(player, 0.25); return; }
      player.moveTo(this.tile(x, to));
      if (id !== KNOWN[this.theme]) { this.floor.remove(object); this.put(KNOWN[this.theme], x, y, 0, FLOORING); }
      if (row === 2 && to > y) this.solve();
    });
    return true;
  }
}

/** A way round full of things that swing, spin and close: each keeps two parts of the room apart. */
const OBSTACLES = {
  walls: { ids: [49656, 49657, 49658, 54308, 39904], size: 2, hurts: "The walls crush you!" },
  pendulum: { ids: [49659, 49660, 49661, 54309, 39905], size: 3, hurts: "The pendulum hits you!" },
  blades: { ids: [49662, 49663, 49664, 54310, 39906], size: 3, hurts: "The blades catch you!" },
  grooves: { ids: [49665, 49666, 49667, 54311, 39908], size: 1, hurts: "A spear shoots out of the grooves!" },
};
const EXIT = 49693, EXIT_OPEN = 49694;
Things.alsoUses(EXIT, EXIT_OPEN, Object.values(OBSTACLES).map(({ ids }) => ids));
class AgilityMaze extends Challenge {
  get lockedText() { return this.solved ? null : "The door is locked from the other side. There must be a way round."; }
  get solvedText() { return "You reach the end of the maze, and the doors unlock."; }
  arrive() {
    // The room in parts: everywhere you can walk to without passing anything.
    this.parts = new Map();
    let parts = 0;
    for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) {
      if (this.parts.has(`${x},${y}`) || (this.floor.area.getClip(this.tile(x, y)) & 0x200100)) continue;
      for (const key of this.reach([x, y])) this.parts.set(key, parts);
      parts++;
    }
    this.start = this.partAt([7, 1]);
    this.gates = Object.values(OBSTACLES).flatMap(({ ids, size, hurts }) => this.find(ids[this.theme]).map((object) => this.gate(object, size, hurts)));
    const ends = this.room.doors.filter((door) => door.kind === "puzzle").map((door) => this.spot(this.floor.doorway(this.room, door.side, 0).location).map((one) => Math.min(14, Math.max(1, one))));
    this.goals = new Set(ends.map((at) => this.partAt(at)));
  }
  partAt(at) { return this.parts.get(at.join()); }
  gate(object, size, hurts) {
    const [x0, y0] = this.spot(object.getLocation(), size), sides = new Map();
    for (let x = x0 - 1; x <= x0 + size; x++) for (let y = y0 - 1; y <= y0 + size; y++) {
      if ((x < x0 || x >= x0 + size) && (y < y0 || y >= y0 + size)) continue;
      const part = this.partAt([x, y]);
      if (part !== undefined) (sides.get(part) ?? sides.set(part, []).get(part)).push([x, y]);
    }
    return { at: object.getLocation(), middle: [x0 + (size - 1) / 2, y0 + (size - 1) / 2], sides, hurts };
  }
  /** Where somebody ends up: the far side, in a part that leads on. */
  beyond({ middle, sides }, from) {
    const here = this.partAt(from), leads = ([part]) => part !== here && (part === this.start || this.goals.has(part) || this.gates.filter((gate) => gate.sides.has(part)).length > 1);
    const tiles = [...sides].filter(leads).flatMap(([, all]) => all);
    const far = ([x, y]) => Math.hypot(x - (2 * middle[0] - from[0]), y - (2 * middle[1] - from[1]));
    return tiles.sort((a, b) => far(a) - far(b))[0] ?? null;
  }
  click(player, id, object) {
    const from = this.spot(player.getLocation());
    if (id === EXIT) {
      if (this.partAt(from) === this.start) Common.message(player, "This door only opens from the other side.");
      else this.act(player, { move: 536, ticks: 1 }, () => { this.swap(object, EXIT_OPEN); this.solve(); });
      return true;
    }
    const gate = this.gates.find(({ at }) => at.equals(object.getLocation()));
    if (!gate) return false;
    const to = this.beyond(gate, from);
    if (!to) return true;
    this.act(player, { skill: "AGILITY", what: "get past this", move: 1995, ticks: 2 }, () => {
      if (!Common.chance(0.45 + Common.levelNow(player, "AGILITY") / 200)) { Common.message(player, gate.hurts); this.sting(player, 0.15); return false; }
      player.moveTo(this.tile(...to));
      if (this.goals.has(this.partAt(to))) this.solve();
    });
    return true;
  }
}

module.exports = {
  collapse: CollapsingRoom, threeStatues: ThreeStatues, tenStatues: TenStatues, follow: FollowTheLeader, lodestone: LodestonePower, grooves: SuspiciousGrooves, agility: AgilityMaze, OBSTACLES,
};
