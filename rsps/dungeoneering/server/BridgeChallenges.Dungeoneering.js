/** Challenge rooms with a gap to get across: every one of them needs its bridge mended, made or let down. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Work = require("./Work.Dungeoneering");
const { Challenge, STEP } = require("./Challenge.Dungeoneering");

const TAKING = 832, CRAFTING = 1248, MENDING = 14566, SMITHING = 898, SPINNING = 896, PULLING = 2140;
const CHISEL = 17444, HAMMER = 17883;
/** Tools a room can't be done without are in it, for whoever has none. */
const lend = (player, tool) => { if (!Work.has(player, tool)) Work.give(player, tool); };

/** The other side of something wide that lies between: straight on, as far as it takes to be on solid ground. */
function across(challenge, player, object) {
  const def = Common.core.CacheDefinitions.getObject(object.getId()), turned = object.getFace() & 1, size = [def?.sizeX ?? 1, def?.sizeY ?? 1];
  const [w, h] = turned ? [size[1], size[0]] : size, at = object.getLocation(), here = player.getLocation();
  const [mx, my] = [at.getX() + (w - 1) / 2, at.getY() + (h - 1) / 2];
  const ways = STEP.filter(([dx, dy]) => dx * (mx - here.getX()) + dy * (my - here.getY()) > 0)
    .sort((a, b) => Math.abs(b[0] * (mx - here.getX()) + b[1] * (my - here.getY())) - Math.abs(a[0] * (mx - here.getX()) + a[1] * (my - here.getY())));
  for (const [dx, dy] of ways) for (let far = 2; far < 9; far++) {
    const to = here.transform(dx * far, dy * far), past = dx > 0 ? to.getX() >= at.getX() + w : dx < 0 ? to.getX() < at.getX() : dy > 0 ? to.getY() >= at.getY() + h : to.getY() < at.getY();
    if (past && challenge.floor.roomAt(to) === challenge.room && !(challenge.floor.area.getClip(to) & 0x200100)) return to;
  }
  return null;
}

/** A bridge without its keystone. */
const ROCKS = [54182, 54183, 54184, 54184, 35247], ARCH = { broken: [54186, 54187, 54188, 54189, 35248], whole: [54190, 54191, 54192, 54193, 35249] };
const ROCK = 19660, KEYSTONE = 19661;
Things.alsoUses(ROCKS, Object.values(ARCH));
class KeystoneBridge extends Challenge {
  get solvedText() { return "The keystone fits, and the bridge holds. The doors unlock."; }
  click(player, id, object) {
    if (id === ROCKS[this.theme]) this.act(player, { skill: "MINING", what: "mine this rock", tool: "pickaxe", ticks: 4 }, () => { lend(player, CHISEL); Work.give(player, ROCK); });
    else if (id === ARCH.broken[this.theme]) this.act(player, { skill: "CONSTRUCTION", what: "mend the bridge", needs: KEYSTONE, anim: MENDING, ticks: 4 }, () => {
      if (!Work.has(player, KEYSTONE) || this.solved) return false;
      Work.take(player, KEYSTONE);
      this.swap(object, ARCH.whole[this.theme]);
      this.solve();
    });
    else return false;
    return true;
  }
  item(player, id) {
    if (id !== ROCK) return false;
    this.act(player, { skill: "CRAFTING", what: "carve a keystone", needs: CHISEL, move: CRAFTING, ticks: 3 }, () => { if (!Work.has(player, ROCK)) return false; Work.take(player, ROCK); Work.give(player, KEYSTONE); });
    return true;
  }
  useItem(player, item, id, object) { return item === KEYSTONE && this.click(player, id, object); }
}

/** Planks for a bridge that nobody finished. The brave can jump. */
const UNFINISHED = [54009, 54010, 54011, 54012, 39872], FINISHED = [54013, 54014, 54015, 54016, 39874], CRATES = [54021, 54022, 54023, 54024, 39886];
const PLANK = 19651, PLANKS_NEEDED = 3;
Things.alsoUses(UNFINISHED, FINISHED, CRATES);
class PlankBridge extends Challenge {
  get solvedText() { return "The bridge is finished, and the doors unlock."; }
  arrive() { this.laid = 0; }
  click(player, id, object, option) {
    if (CRATES.includes(id)) this.act(player, { move: TAKING, ticks: 2 }, () => { lend(player, HAMMER); Work.give(player, PLANK); });
    else if (id !== UNFINISHED[this.theme]) return false;
    else if (option === "Jump") {
      const to = across(this, player, object);
      if (to) this.act(player, { skill: "AGILITY", what: "jump over", move: 3067, ticks: 1 }, () => {
        if (!Common.oneIn(4)) return void player.moveTo(to);
        Common.message(player, "You slip, and only just hold on.");
        this.sting(player, 0.2);
        return false;
      });
    } else this.act(player, { skill: "CONSTRUCTION", what: "work on the bridge", needs: PLANK, anim: MENDING, ticks: 3 }, () => {
      if (!Work.has(player, PLANK) || this.solved) return false;
      Work.take(player, PLANK);
      if (++this.laid < PLANKS_NEEDED) return Common.message(player, `You lay a plank. The bridge needs ${PLANKS_NEEDED - this.laid === 1 ? "one more" : `${PLANKS_NEEDED - this.laid} more`}.`);
      this.swap(object, FINISHED[this.theme]);
      this.solve();
    });
    return true;
  }
}

/** Rope from meatcorn, a hook from a broken one, and the two together. */
const STASHES = [54253, 54254, 54255, 54256, 37269, 54566, 54568, 54570, 39959, 54646], HOOKS = [54249, 54250, 54251, 54252, 37268, 54645];
const CORN = 19665, ROPE = 19667, BROKEN_HEAD = 19663, HEAD = 19664, HOOK = 19668;
Things.alsoUses(STASHES, HOOKS);
class HookRoom extends Challenge {
  /** What a room has no crate or stash for lies on its floor. */
  arrive() {
    const missing = [[HOOKS, BROKEN_HEAD], [STASHES, CORN]].filter(([ids]) => !ids.some((id) => this.find(id).length)).map(([, item]) => item);
    if (!missing.length) return;
    const near = [...this.reach([7, 1])].map((key) => key.split(",").map(Number)).filter(([x, y]) => y > 1 && this.floor.free(this.tile(x, y)));
    for (const item of missing) this.floor.drop(item, 1, this.tile(...Common.pick(near)));
  }
  click(player, id, object) {
    const name = Common.core.CacheDefinitions.getObject(object.getId())?.name;
    if (STASHES.includes(id)) this.act(player, { skill: "THIEVING", what: "get into this stash", move: TAKING }, () => { Work.give(player, CORN); });
    else if (HOOKS.includes(id)) this.act(player, { move: TAKING, ticks: 1 }, () => { lend(player, HAMMER); Work.give(player, BROKEN_HEAD); });
    else if (name === "Spinning wheel" && Work.has(player, CORN)) this.act(player, { skill: "CRAFTING", what: "spin this", move: SPINNING, ticks: 3 }, () => { if (!Work.has(player, CORN)) return false; Work.take(player, CORN); Work.give(player, ROPE); });
    else if (name === "Anvil" && Work.has(player, BROKEN_HEAD)) this.act(player, { skill: "SMITHING", what: "mend the hook", needs: HAMMER, move: SMITHING, ticks: 3 }, () => { if (!Work.has(player, BROKEN_HEAD)) return false; Work.take(player, BROKEN_HEAD); Work.give(player, HEAD); });
    else return false;
    return true;
  }
  useItem(player, item, id, object) { return [CORN, BROKEN_HEAD, HOOK].includes(item) && this.click(player, id, object); }
  useItems(player, item, other) {
    if (![item, other].includes(ROPE) || ![item, other].includes(HEAD)) return false;
    this.act(player, { move: CRAFTING, ticks: 1 }, () => { if (!Work.has(player, ROPE) || !Work.has(player, HEAD)) return false; Work.take(player, ROPE); Work.take(player, HEAD); Work.give(player, HOOK); Common.message(player, "You tie the rope to the hook."); });
    return true;
  }
}

/** A chasm to throw a line over. */
const CHASM = [54237, 54238, 54239, 54240, 37265], LINE = [54245, 54246, 54247, 54248, 37267];
Things.alsoUses(CHASM, LINE);
class GrappleChasm extends HookRoom {
  get solvedText() { return "The hook holds. You can walk the rope, and the doors have come unlocked."; }
  click(player, id, object) {
    if (id === LINE[this.theme]) {
      const to = across(this, player, object);
      if (to) this.act(player, { move: 762, ticks: 3, skill: "AGILITY", what: "walk the rope" }, () => { player.moveTo(to); });
      return true;
    }
    if (id !== CHASM[this.theme]) return super.click(player, id, object);
    this.act(player, { skill: "RANGED", what: "throw a hook that far", needs: HOOK, move: 4230, ticks: 3 }, () => {
      if (!Work.has(player, HOOK) || this.solved) return false;
      Work.take(player, HOOK);
      this.swap(object, LINE[this.theme]);
      this.solve();
    });
    return true;
  }
}

/** A drawbridge that stands up: catch it with a hook, then wind it down. */
const DRAWN = { up: [39912, 39920, 39929, 39931, 39948], caught: [39914, 39921, 39930, 39934, 39949], down: [39915, 39924, 54643, 39935, 39950] }, WINCH = [39917, 39928, 54647, 39947, 39964];
Things.alsoUses(Object.values(DRAWN), WINCH);
class WinchBridge extends HookRoom {
  get solvedText() { return "The bridge comes down with a crash, and the doors unlock."; }
  click(player, id, object) {
    if (id === DRAWN.up[this.theme]) this.act(player, { skill: "RANGED", what: "hook the bridge", needs: HOOK, move: 4230, ticks: 3 }, () => {
      if (!Work.has(player, HOOK) || this.caught) return false;
      Work.take(player, HOOK);
      this.caught = this.swap(object, DRAWN.caught[this.theme]);
      Common.message(player, "The hook catches the top of the bridge. The rope runs to the winch.");
    });
    else if (id === WINCH[this.theme]) {
      if (this.solved) Common.message(player, "The bridge is down already.");
      else if (!this.caught) Common.message(player, "There's no rope on the winch. The bridge would have to be hooked first.");
      else this.act(player, { skill: "STRENGTH", what: "turn the winch", move: PULLING, ticks: 3 }, () => { if (this.solved) return false; this.swap(this.caught, DRAWN.down[this.theme]); this.solve(); });
    } else return super.click(player, id, object);
    return true;
  }
}

/** A statue that has to stand on a pressure plate, once it's in one piece. */
const BRIDGE = { gone: [39990, 39991, 40002, 40003, 40004], there: [40008, 40010, 54614, 40011, 40012] };
const STATUE = { broken: [40155, 40157, 54617, 40158, 40159], whole: 13069 }, PLATE = [40106, 40107, 54616, 40145, 40150], QUARRY = [39977, 39980, 54613, 39988, 39989], LUMP = 19877;
Things.alsoUses(Object.values(BRIDGE), STATUE.broken, PLATE, QUARRY);
class StatueBridge extends Challenge {
  get solvedText() { return "The plate sinks, a bridge slides out over the gap, and the doors unlock."; }
  click(player, id, object) {
    if (id === QUARRY[this.theme]) this.act(player, { skill: "MINING", what: "mine this rock", tool: "pickaxe", ticks: 4 }, () => { lend(player, CHISEL); Work.give(player, LUMP); });
    else if (id === STATUE.broken[this.theme]) this.act(player, { skill: "CRAFTING", what: "mend this statue", needs: LUMP, move: CRAFTING, ticks: 4 }, () => {
      if (!Work.has(player, LUMP) || this.statue) return false;
      Work.take(player, LUMP);
      const at = this.spot(object.getLocation());
      this.floor.remove(object);
      this.home = at;
      this.statue = this.spawn(STATUE.whole + this.theme, ...at, { still: true });
      Common.message(player, "The statue is whole again. It looks as if it could be pushed.");
    });
    else return false;
    return true;
  }
  useItem(player, item, id, object) { return item === LUMP && this.click(player, id, object); }
  clickNpc(player, id, npc) {
    if (npc !== this.statue) return false;
    if (this.solved) Common.message(player, "It's right where it should be.");
    else if (Work.skilled(player, "STRENGTH", this.need("STRENGTH"), "push something this heavy")) this.shove(player, npc, false, (x, y) => x >= 1 && x <= 14 && y >= 1 && y <= 14);
    return true;
  }
  moved() {
    const [plate] = this.find(PLATE[this.theme], 22);
    const [x, y] = this.spot(this.statue.getLocation());
    if (plate && this.spot(plate.getLocation()).join() === `${x},${y}`) {
      for (const gap of this.find(BRIDGE.gone[this.theme])) this.swap(gap, BRIDGE.there[this.theme]);
      return this.solve();
    }
    // Against a wall it can't be got away again, so it goes back where it was mended.
    if ([1, 2, 13, 14].includes(x) || !STEP.every(([dx, dy]) => this.floor.free(this.tile(x + dx, y + dy)))) { this.tell("The statue grinds back to where it stood."); this.statue.moveTo(this.tile(...this.home)); }
  }
}

module.exports = { keystone: KeystoneBridge, planks: PlankBridge, grapple: GrappleChasm, winch: WinchBridge, statueBridge: StatueBridge };
