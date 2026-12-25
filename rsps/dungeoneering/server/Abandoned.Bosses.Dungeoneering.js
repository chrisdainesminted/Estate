/** The bosses of the Abandoned floors, 12 to 17 and 30 to 35. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Fighting = require("./Fighting.Dungeoneering");
const { range } = require("./Monsters.Dungeoneering");

// ---- Divine skinweaver: a friend, who needs five tunnels closed ----

const OPEN_TUNNELS = [49286, 49287, 49288], CLOSED_TUNNEL = 49289, WALL = 0;
const HOLES = [[0, 10], [5, 15], [11, 15], [15, 9], [15, 5]];
const ASKS = ["Ride the wind and smite the tunnel.", "We have little time, tear down the tunnel.", "Churra! Bring down the tunnel while you can."];
const EVERY = 20, MOST_SKELETONS = 20, KILLS_FOR_A_TUNNEL = 3, HEALS = 0.35, HEALS_WITHIN = 3;
const STEP = [[-1, 0], [0, 1], [1, 0], [0, -1]];
Things.alsoUses(OPEN_TUNNELS, CLOSED_TUNNEL);
const speaks = (fight, text) => { fight.say(text); fight.tell(`Divine skinweaver: ${text}`); };
const skinweaver = {
  ids: [10058], anims: [13678, 13678, 13678], attacks: [], still: true, calm: true,
  begin(fight) { fight.safe = true; fight.state = { closed: 0, killed: 0, asked: false, next: 3, rested: 0 }; },
  tick(fight) {
    const { state, npc, floor, players } = fight;
    if (!players.length) return fight.dismissHelpers();
    if (state.closed < HOLES.length && fight.ticks >= state.next && fight.helpers.size < MOST_SKELETONS) {
      state.next = fight.ticks + EVERY;
      const open = HOLES.map(([x, y]) => floor.objectAt(fight.tile(x, y), WALL)).filter((hole) => hole && OPEN_TUNNELS.includes(Things.idOf(hole)));
      if (open.length) {
        const hole = Common.pick(open), [dx, dy] = STEP[hole.getFace()];
        const id = Fighting.nearest(Common.pick(["skeleton", "skeletonArcher", "skeletonMage"]), floor.averageCombat * 0.5);
        fight.call(id, hole.getLocation().transform(dx, dy), { attacks: Common.pick(players), gone: () => {
          if (state.asked || state.closed >= HOLES.length || ++state.killed < KILLS_FOR_A_TUNNEL) return;
          state.killed = 0;
          state.asked = true;
          speaks(fight, Common.pick(ASKS));
        } });
      }
    }
    if (state.rested-- > 0) return;
    // She heals the nearest hurt player, the better the closer they are.
    const away = (player) => Common.gapBetween(npc, player);
    const hurt = players.filter((player) => player.getHitpoints() < Common.fullHealth(player) && away(player) <= HEALS_WITHIN && away(player) > 0).sort((a, b) => away(a) - away(b))[0];
    if (!hurt) return;
    state.rested = 4;
    hurt.heal(Math.ceil((Common.fullHealth(hurt) * HEALS * (HEALS_WITHIN + 2 - away(hurt))) / 4));
    fight.animate(13678);
    fight.show(2445);
    Common.show(hurt, 2443, 0, 60);
    npc.setPositionToFace(hurt.getLocation());
  },
  click(fight, player, id, object) {
    if (!OPEN_TUNNELS.includes(id)) return false;
    const { state } = fight;
    player.performAnimation(new Common.core.Animation(833));
    if (!state.asked) {
      Common.message(player, "The tunnel is at full power, and shocks you with a great burst of energy.");
      fight.burnShare(player, 0.2, 0.2);
      return true;
    }
    state.asked = false;
    state.closed++;
    fight.floor.placeAt(CLOSED_TUNNEL, object.getLocation(), object.getFace(), WALL);
    if (state.closed === HOLES.length) speaks(fight, "The last tunnel is gone! Finish the skeletons that are left.");
    return true;
  },
  clickNpc(fight, player, npc) {
    if (npc !== fight.npc) return false;
    const { state } = fight;
    if (state.closed < HOLES.length || fight.helpers.size) { fight.npc.forceChat("Chat later and kill the skeletons now!"); return true; }
    speaks(fight, "I see little danger in this room so move on to the next with my thanks.");
    require("./Bosses.Dungeoneering").won(fight);
    return true;
  },
};

// ---- Hobgoblin Geomancer ----

const VANISH = [12991, 1576], APPEAR = [12991, 1577];
const geomancer = {
  ids: range(10059, 10072), anims: [12989, 12986, 12987],
  attacks: [
    { style: "melee", anim: 12989, weight: 1.5 },
    { style: "magic", anim: 12990, starts: 2715, flies: 2720, lands: 2726 },
    { style: "magic", anim: 12990, starts: 2715, flies: 2720, lands: 2726, all: true, power: 0.8, weight: 1.5 },
    { style: "magic", anim: 12992, starts: 105, startsHigh: 60, flies: 106, lands: 107, power: 0.4, landed: (fight, player) => { fight.weaken(player, (level) => level * 0.05); Common.message(player, "Your stats have been lowered."); } },
    { style: "magic", anim: 12992, starts: 177, startsHigh: 50, flies: 178, lands: 180, power: 0.4, landed: (fight, player) => fight.hold(player, 20) },
    { style: "magic", anim: 12988, starts: 2147, flies: 2368, lands: 2147, all: true, power: 0.5, landed: (fight, player) => {
      const points = Common.levelNow(player, "PRAYER");
      if (!points || !player.getPrayerActive?.().some(Boolean)) return;
      fight.show(2369, 70);
      fight.heal(points / 2);
      fight.drain(player, "PRAYER", points / 4);
      fight.prayersOff(player);
      Common.message(player, "Your prayers have been disabled.");
    } },
  ],
  turn(fight, target) {
    if (!Common.oneIn(fight.players.length > 1 ? 6 : 8)) return null;
    const hits = fight.attack(target, geomancer.attacks[4]);
    fight.later(2, () => fight.teleport(fight.randomTile({ from: 3, to: 12 }), { out: VANISH, back: APPEAR, ticks: 3 }));
    fight.rest(7);
    return hits;
  },
};

// ---- Bulwark beast ----

const ARMOUR = 50;
const bulwark = {
  ids: range(10073, 10106).filter((id) => id % 2), others: range(10073, 10106).filter((id) => id % 2 === 0), anims: [13001, 13000, 13005],
  attacks: [
    { style: "melee", anim: 13001 },
    { style: "magic", anim: 13004, starts: 2397, flies: 2398, lands: 2399, landed: (fight, player) => bounce(fight, player) },
    { style: "ranged", anim: 13006, starts: 2394, flies: 2395, lands: 2396, all: true },
  ],
  begin(fight) { fight.state = { armour: ARMOUR, told: 4 }; },
  turn(fight) {
    if (!Common.oneIn(15) || !fight.close().length) return null;
    fight.animate(13007);
    for (const player of fight.close()) { Common.show(player, 2400); fight.burn(player, fight.most * 0.9); }
    return true;
  },
  /** Only spells get past its plates, until somebody with a pickaxe has knocked them off. */
  hurt(fight, hit) {
    const { state } = fight, style = fight.styleOf(hit);
    if (state.armour <= 0 || style === "magic") return;
    const player = hit.getAttacker?.()?.isPlayer?.() ? hit.getAttacker().getAsPlayer() : null;
    const chips = player && style === "melee" && require("./Work.Dungeoneering").bestTool(player, "pickaxe") ? Common.between(1, 6) : 0;
    hit.setTotalDamage(0);
    if (!chips) { if (player && Common.oneIn(3)) Common.message(player, "The beast's armour plates stop your attack. Something heavy might chip them away."); return; }
    state.armour -= chips;
    if (state.armour <= 0) { fight.become(fight.id + 1); Common.message(player, "Your pickaxe finally breaks through the heavy armour plates."); return; }
    const left = Math.ceil((state.armour / ARMOUR) * 4);
    Common.message(player, left < state.told ? `Your pickaxe chips away at the beast's armour plates. (${left * 25}% left)` : "Your pickaxe chips away at the beast's armour plates.");
    state.told = left;
  },
};
/** The boulder goes on to the next player. */
function bounce(fight, from, had = new Set([from])) {
  const next = fight.players.find((player) => !had.has(player) && Common.gapBetween(from, player) <= 5);
  if (!next) return;
  had.add(next);
  Common.shoot(from, next, { style: "magic", flies: 2398, lands: 2399 });
  Common.later(2, () => { if (fight.going) { fight.burn(next, fight.most * 0.6); bounce(fight, next, had); } });
}

// ---- Unholy cursebearer ----

const FONT = 49297, ROT_EVERY = 12, ROT_RIPE = 6;
Things.alsoUses(FONT);
const cursebearer = {
  ids: range(10111, 10127), anims: [13169, 13170, 13171], exit: [7, 11, 3],
  attacks: [
    { style: "melee", anim: 13169, weight: 2 },
    { style: "magic", anim: 13175, flies: 88 },
    { style: "magic", anim: 13176, starts: 2441, flies: 88, all: true, power: 0.7 },
  ],
  begin(fight) { fight.state = { rot: new Map() }; },
  tick(fight) {
    const { rot } = fight.state;
    for (const player of rot.keys()) if (!fight.players.includes(player)) rot.delete(player);
    for (const player of fight.players) {
      const had = rot.get(player);
      if (!had) { rot.set(player, { since: fight.ticks, value: 1 }); Common.message(player, "An undead rot starts to work at your body."); continue; }
      if ((fight.ticks - had.since) % ROT_EVERY) continue;
      fight.weaken(player, () => Common.between(1, 5), ["ATTACK", "STRENGTH", "DEFENCE", "RANGED", "MAGIC", "PRAYER"]);
      Common.hurt(player, Math.min(2 * had.value, Math.ceil(Common.fullHealth(player) / 10)));
      Common.show(player, 2440);
      if (had.value++ === ROT_RIPE - 1) Common.message(player, "The undead rot can now be cleansed by the unholy font.");
    }
  },
  click(fight, player, id) {
    if (id !== FONT) return false;
    const had = fight.state.rot.get(player);
    if (!had || had.value < ROT_RIPE) { Common.message(player, "You can't restore your stats yet."); return true; }
    had.value = 1;
    player.performAnimation(new Common.core.Animation(645));
    for (const skill of ["ATTACK", "STRENGTH", "DEFENCE", "RANGED", "MAGIC", "PRAYER"]) {
      const short = Common.level(player, skill) - Common.levelNow(player, skill);
      if (short > 0) player.getSkillManager().increaseCurrentLevel(Common.skill(skill), short, Common.level(player, skill));
    }
    fight.heal(fight.npc.getMaxHitpoints() / 10);
    Common.message(player, "You restore your combat stats, and the skeletal archmage is healed in the process. The font lessens the effect of the rot within your body.");
    return true;
  },
  left(fight, player) { fight.state.rot.delete(player); },
};

// ---- Shadow-Forger Ihlakhizan ----

const shadowForger = {
  ids: range(10143, 10156), anims: [13025, 13016, 13017], still: true, pierce: 0.6,
  attacks: [{ style: "melee", anim: 13025, all: true }, { style: "magic", anim: 13025, starts: 2375, flies: 2376, lands: 2377, height: 120, delay: 60 }],
  begin(fight) { fight.state = { shaded: new Set() }; },
  tick(fight) {
    // Hiding from it in the shadows hurts, except while it glows.
    if (fight.state.glows) return;
    for (const player of fight.players) {
      if (fight.state.shaded.has(player) || fight.sees(player)) continue;
      fight.state.shaded.add(player);
      Common.show(player, 2378);
      fight.burnShare(player, 0.1);
    }
  },
  turn(fight) {
    fight.state.shaded.clear();
    if (!Common.oneIn(4)) return null;
    if (Common.oneIn(3)) {
      // Red-hot pieces of work fly all over the room.
      fight.animate(13019);
      fight.show(2370);
      for (let i = 0; i < 10; i++) {
        const tile = fight.randomTile();
        fight.throwAt(fight.npc, tile, { flies: 2371, height: 120 });
        fight.later(2, () => { fight.showAt(tile, 2374); for (const player of fight.playersOn(tile)) fight.burn(player, fight.most); });
      }
      return true;
    }
    fight.show(2600);
    fight.tell("The shadow-forger starts to glow.");
    fight.state.glows = true;
    fight.rest(7);
    fight.later(4, () => {
      fight.animate(13016);
      fight.state.glows = false;
      for (const player of fight.players.filter((one) => fight.sees(one))) {
        fight.burnShare(player, 0.74);
        fight.throwBack(player, 2);
        fight.weaken(player, (level) => level / 2);
      }
    });
    return true;
  },
};

// ---- Bal'lak the Pummeller ----

const PUDDLE = 2588, PUDDLE_LASTS = 30;
const pummeller = {
  ids: range(10128, 10141), anims: [14384, 14371, 14378],
  attacks: [
    { style: "melee", anim: 14392, times: 2, power: 0.8, then: (fight) => fight.later(1, () => fight.animate(14393)) },
    { style: "magic", anim: 14380, starts: 2441, flies: 2872, all: true, power: 0.6 },
  ],
  begin(fight) { fight.state = { guard: 0, told: 0 }; },
  /** Its hide hardens as it fights. Standing in its own poison softens it again. */
  tick(fight) {
    if (fight.ticks % 2) return;
    const { state, npc } = fight;
    const soaked = fight.zones.some((zone) => zone.gfx === PUDDLE && fight.onZone(zone, npc));
    state.guard = Math.max(0, Math.min(100, state.guard + (soaked ? -4 : npc.getCombat().getTarget?.() ? 1 : -1)));
    const told = Math.floor(state.guard / 25);
    if (told !== state.told) fight.tell(told > state.told ? `The demon's hide hardens. It now stops about ${told * 25}% of what hits it.` : "The poison eats into the demon's hide.");
    state.told = told;
  },
  hurt(fight, hit) { hit.multiplyRolls?.((100 - fight.state.guard) / 100); },
  turn(fight) {
    const under = fight.close(0);
    for (const player of under) fight.burn(player, fight.most);
    if (under.length || (!fight.zones.length && Common.oneIn(5))) {
      fight.animate(14384);
      fight.say("Rrrraargh!");
      fight.later(1, () => {
        for (let i = 0; i < 3; i++) fight.lay(fight.around(fight.randomTile({ from: 3, to: 12 })), { ticks: PUDDLE_LASTS, gfx: PUDDLE, act: (player) => fight.burn(player, player.getHitpoints() * 0.25) });
      });
      return true;
    }
    if (!Common.oneIn(5) || !fight.close().length) return null;
    fight.animate(14383);
    return fight.close().flatMap((player) => {
      const hits = [Common.strike(fight.npc, player), Common.strike(fight.npc, player)];
      for (const hit of hits) hit.setProtectionShare(1);
      if (hits.some((hit) => hit.isAccurate())) { fight.silence(player); Common.message(player, "You are injured and currently cannot use protection prayers."); }
      return hits;
    });
  },
};

module.exports = { skinweaver, geomancer, bulwark, cursebearer, shadowForger, pummeller };
