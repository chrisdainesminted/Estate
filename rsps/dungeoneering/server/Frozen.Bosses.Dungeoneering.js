/** The bosses of the Frozen floors, 1 to 11. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const { range } = require("./Monsters.Dungeoneering");

const steps = (from, to, step) => range(from, to).filter((id) => (id - from) % step === 0);

// ---- Astea Frostweb ----

const SWITCH_EVERY = 42, MOST_SPIDERS = 6;
/** Which style can't hurt each of its three forms. */
const SHUT_OUT = ["melee", "magic", "ranged"];
function freeze(fight, player) {
  if (player.getTimers().has(Common.core.TimerKey.FREEZE)) return player.performGraphic(Common.core.Graphic.delayed(Things.gfx(1677), 0, 100));
  Common.show(player, 369);
  fight.hold(player, 13, "You have been frozen!");
}
const astea = {
  ids: steps(9965, 10021, 3), others: range(9965, 10021).filter((id) => (id - 9965) % 3), anims: [1979, 383, 2696], exit: [7, 15, 3],
  attacks: [
    { style: "melee", anim: 1979 },
    { style: "magic", anim: 1979, landed: (fight, player) => freeze(fight, player), then: (fight, player) => {
      // The ice spreads to whoever stands beside them.
      for (const other of fight.players) if (other !== player && Common.gapBetween(player, other) <= 2) Common.later(2, () => { if (fight.going) { fight.burn(other, fight.most / 2); freeze(fight, other); } });
    } },
  ],
  begin(fight) { fight.state = { shape: 0, since: 0, spiders: 0 }; },
  tick(fight) {
    const { state } = fight;
    if (++state.since < SWITCH_EVERY) return;
    state.since = 0;
    fight.become(fight.id + (state.shape = (state.shape + 1) % 3));
  },
  turn(fight) {
    if (Common.oneIn(11) && fight.state.spiders < MOST_SPIDERS) {
      fight.state.spiders++;
      const spider = require("./Fighting.Dungeoneering").nearest("iceSpider", fight.level * 0.5);
      fight.call(spider, fight.randomTile({ near: fight.npc.getLocation(), within: 2 }));
    }
    if (!Common.oneIn(11)) return null;
    fight.animate(1979);
    for (const player of fight.players) fight.burn(player, fight.most * 0.6);
    return true;
  },
  hurt(fight, hit) { if (fight.styleOf(hit) === SHUT_OUT[fight.state.shape]) hit.setTotalDamage(0); },
};

// ---- Gluttonous behemoth ----

const CARCASS = 49283, EATEN_ENOUGH = 0.75;
Things.alsoUses(CARCASS);
const behemoth = {
  ids: range(9948, 9964), anims: [13718, 13716, 13715], still: true,
  attacks: [{ style: "melee", anim: 13718 }, { style: "magic", anim: 13719, flies: 2612, lands: 2613 }, { style: "ranged", anim: 13721, flies: 2610, lands: 2611 }],
  begin(fight) {
    fight.floor.place(fight.room, CARCASS, 0, 11, 3, sizeOf(CARCASS));
    if (fight.floor.party.members.length > 1) fight.floor.place(fight.room, CARCASS, 11, 11, 0, sizeOf(CARCASS));
    fight.state = { home: fight.npc.getLocation().clone(), food: [[0, 11], [11, 11]].slice(0, Math.min(2, fight.floor.party.members.length)), ate: false };
  },
  turn(fight) {
    const { state, npc } = fight;
    const under = fight.close(0);
    if (under.length) { fight.animate(13718); for (const player of under) fight.burn(player, fight.most); return true; }
    if (state.ate || fight.health >= 0.5) return null;
    // Somebody standing by a carcass keeps it away from there.
    const { width, height } = sizeOf(CARCASS), wide = Math.max(width, height);
    const food = state.food.map(([x, y]) => fight.tile(x, y, wide)).find((tile) => !fight.players.some((player) => Common.gap(player.getLocation(), 1, tile, wide) <= 2));
    if (!food) return null;
    state.ate = true;
    let eating = 0, last = null;
    fight.script((n) => {
      if (eating < 0) { // back to where it was
        if (npc.getLocation().equals(state.home) || n > 90) return false;
        fight.stepTo(state.home);
        return true;
      }
      const at = npc.getLocation();
      if (!eating && Common.gap(at, npc.getSize(), food, wide) > 1 && !last?.equals(at) && n < 25) { last = at.clone(); fight.stepTo(food); return true; }
      if (!eating++) { fight.stay(); fight.tell("The behemoth starts to eat."); }
      if (eating % 2) fight.animate(13720);
      if (eating > 2) fight.heal(npc.getMaxHitpoints() * 0.02);
      if (fight.health >= EATEN_ENOUGH) eating = -1;
      return true;
    });
    return true;
  },
};
function sizeOf(id) {
  const definition = Common.core.CacheDefinitions.getObject(Things.object(id));
  return { width: definition?.sizeX ?? 1, height: definition?.sizeY ?? 1 };
}

// ---- Icy Bones ----

const SPIKES = [52285, 52286, 52287];
Things.alsoUses(SPIKES);
const icyBones = {
  ids: range(10040, 10057), anims: [13786, 13789, 10815], pierce: 0.6,
  attacks: [
    { style: "melee", anim: 13786, starts: 2593, all: true, weight: 9 },
    { style: "ranged", anim: 13791, starts: 2594, flies: 2595 },
    { style: "magic", anim: 13791, starts: 2594, flies: 2595, landed: (fight, player) => { if (Common.oneIn(3)) { Common.show(player, 2597); fight.hold(player, 13, "You have been frozen!"); } } },
  ],
  turn(fight, target) {
    const { npc, floor, state } = fight;
    if (state.spikes || Common.gapBetween(npc, target) > 1 || !Common.oneIn(3)) return null;
    // Ice shoots up in a ring around it.
    fight.animate(13790);
    fight.show(2596);
    const size = npc.getSize(), at = npc.getLocation();
    state.spikes = [];
    for (let x = -1; x <= size; x++) for (let y = -1; y <= size; y++) {
      if ((x >= 0 && x < size && y >= 0 && y < size) || Common.oneIn(2)) continue;
      const tile = at.transform(x, y);
      if (floor.roomAt(tile) !== fight.room || !floor.free(tile)) continue;
      for (const player of fight.playersOn(tile)) fight.burn(player, fight.most);
      state.spikes.push(floor.placeAt(Common.pick(SPIKES), tile, Common.below(4)));
    }
    Common.later(10, () => { if (!floor.ended) for (const spike of state.spikes) floor.remove(spike); state.spikes = null; });
    return [Common.strike(npc, target)];
  },
};

// ---- Luminescent icefiend ----

const ICICLES = 21, STARTS_FALLING = 5;
function encase(fight) {
  fight.state.stage--;
  fight.safe = true;
  fight.animate(13338);
  fight.show(2524);
  fight.tell("The luminescent icefiend is encased in ice and cannot be harmed!");
  const marks = new Map();
  fight.script((n) => {
    if (n >= ICICLES) { fight.safe = false; return false; }
    if (n < STARTS_FALLING) return true;
    // An icicle comes down where everybody was a moment ago.
    for (const player of fight.players) {
      const mark = marks.get(player), here = player.getLocation();
      if (mark) {
        fight.showAt(mark, 2525);
        if (mark.equals(here)) {
          if (player.getHitpoints() > Common.fullHealth(player) * 0.1) fight.burnShare(player, 0.1, 0.02);
          fight.throwBack(player, 1);
        }
      }
      marks.set(player, here.clone());
    }
    return true;
  });
}
const icefiend = {
  ids: range(9912, 9928), anims: [13335, 13337, 13336],
  attacks: [{ style: "melee", anim: 13335 }, { style: "magic", anim: 13352, flies: 2529 }, { style: "ranged", anim: 13337, flies: 2530, lands: 2531, power: 0.9 }],
  begin(fight) { fight.state = { stage: 3 }; },
  turn(fight) {
    if (!fight.state.stage || fight.health >= 0.25 * fight.state.stage) return null;
    encase(fight);
    return true;
  },
};

// ---- Plane-freezer Lakhrahnaz ----

const planeFreezer = {
  ids: range(9929, 9947), anims: [13770, 13769, 13772],
  attacks: [
    { style: "melee", anim: 13770, landed: (fight, player) => slide(player) },
    { style: "ranged", anim: 13775, starts: 2574, flies: 2595, lands: 2576, weight: 3 },
    { style: "magic", anim: 13775, starts: 2574, flies: 2577, lands: 2578, all: true },
  ],
  turn(fight) { if (Common.oneIn(8)) Common.walk(fight.npc, Common.between(-2, 2), Common.between(-2, 2)); return null; },
  tick(fight) {
    // The floor of its room is ice: now and then somebody slips.
    for (const player of fight.players) if (player.getMovementQueue().isMovings() && Common.oneIn(10)) slide(player);
  },
};
function slide(player) { const [dx, dy] = Common.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]); Common.walk(player, dx, dy); }

// ---- To'Kash the Bloodchiller ----

const FROZEN_LOOK = 10022, FROZEN_ADVENTURER = 10023;
function encasePlayer(fight, player) {
  const { floor } = fight, core = Common.core;
  player.getMovementQueue().setBlockMovement(true).reset();
  player.getCombat().reset();
  Common.show(player, 2545);
  Common.message(player, "You have been frozen solid!");
  player.setNpcTransformationId(Things.npc(FROZEN_LOOK));
  player.getUpdateFlag().flag(core.Flag.APPEARANCE);
  // Only the others can break the ice.
  const block = fight.call(FROZEN_ADVENTURER, player.getLocation(), { calm: true, still: true });
  if (block) block.dungeonFrozen = player;
  fight.state.frozen.set(player, block);
}
function thaw(fight, player) {
  const { frozen } = fight.state;
  if (!frozen.has(player)) return;
  const block = frozen.get(player);
  frozen.delete(player);
  player.getMovementQueue().setBlockMovement(false);
  player.setNpcTransformationId(-1);
  player.getUpdateFlag().flag(Common.core.Flag.APPEARANCE);
  Common.show(player, 2548);
  Common.message(player, "The ice encasing you shatters violently.");
  if (block && fight.helpers.delete(block)) fight.floor.dismiss(block);
}
const bloodchiller = {
  ids: range(10024, 10039), anims: [14392, 14371, 14378],
  attacks: [{ style: "melee", anim: 14392 }, { style: "magic", anim: 14398, flies: 2546, weight: 2 }],
  begin(fight) { fight.state = { frozen: new Map(), wait: 0 }; },
  turn(fight) {
    if (fight.state.wait > fight.ticks || !Common.oneIn(8)) return null;
    fight.say("Sleep now, in the bitter cold...");
    const lasts = 5 * Math.max(1, fight.floor.players.length);
    fight.state.wait = fight.ticks + lasts + 20;
    fight.script((n) => {
      if (n === 3) {
        fight.say("DEEP FREEZE!");
        fight.animate(14396);
        fight.show(2544);
        for (const player of fight.players) encasePlayer(fight, player);
      }
      if (n < 3 + lasts) return true;
      const still = [...fight.state.frozen.keys()];
      if (still.length) { fight.say("I will shatter your soul!"); fight.show(2549, 100); }
      for (const player of still) { thaw(fight, player); fight.burn(player, fight.most, fight.most * 0.9); }
      return false;
    });
    return true;
  },
  clickNpc(fight, player, npc, option) {
    if (option !== "Free" || !npc.dungeonFrozen) return false;
    if (npc.dungeonFrozen === player) return true;
    Common.animate(player, 14566);
    thaw(fight, npc.dungeonFrozen);
    return true;
  },
  left(fight, player) { thaw(fight, player); },
  dead(fight) { for (const player of [...fight.state.frozen.keys()]) thaw(fight, player); },
};

module.exports = { astea, behemoth, icyBones, icefiend, planeFreezer, bloodchiller };
