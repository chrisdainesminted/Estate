/** The bosses of the Furnished floors, 18 to 29. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const { range } = require("./Monsters.Dungeoneering");

const steps = (from, to, step) => range(from, to).filter((id) => (id - from) % step === 0);
const VANISH = [8939, 1576], APPEAR = [8941, 1577];

// ---- Rammernaut ----

const LONG_CHARGE = 24, DAZED = 14;
/** Knocks somebody senseless, and halfway through the room. */
function ram(fight, player, share) {
  fight.burnShare(player, share);
  fight.stun(player, 3);
  if (fight.protects(player)) { fight.silence(player, 2); Common.message(player, "Your prayers have been disabled."); }
  fight.throwBack(player, 6);
}
function charge(fight, player) {
  const { npc, state } = fight;
  const aim = player.getLocation().clone();
  fight.say("CHAAAAAARGE!");
  let way = null, last = null, dazed = 0;
  npc.setMovementSteps(2);
  const over = () => { npc.setMovementSteps(1); return false; };
  fight.script((n) => {
    if (n < 2) return true;
    if (dazed) return --dazed > 0 || over();
    const hit = fight.close().filter((one) => fight.players.includes(one));
    if (hit.length) {
      fight.animate(13698);
      for (const one of hit) ram(fight, one, 0.6);
      state.furious = true;
      return over();
    }
    // It can't turn: whoever steps aside sees it run on, into the wall.
    const at = npc.getLocation();
    if (last?.equals(at) || n > LONG_CHARGE) {
      fight.stay();
      fight.animate(13707);
      fight.say("Oooof!!");
      dazed = DAZED;
      return true;
    }
    last = at.clone();
    const dx = Math.sign(aim.getX() - at.getX()), dy = Math.sign(aim.getY() - at.getY());
    if (dx || dy) way = !way || Math.max(Math.abs(aim.getX() - at.getX()), Math.abs(aim.getY() - at.getY())) > 1 ? [dx, dy] : way;
    Common.walk(npc, ...way, 2);
    return true;
  });
}
const rammernaut = {
  ids: range(9767, 9780), anims: [13703, 13701, 13702],
  attacks: [{ style: "melee", anim: 13703 }],
  begin(fight) { fight.state = { away: 0 }; },
  tick(fight) {
    const { state, target } = fight;
    if (fight.resting || !fight.players.includes(target)) return;
    // Running from it only makes it angry.
    state.away = Common.gapBetween(fight.npc, target) > 1 ? state.away + 1 : 0;
    if (state.away >= 6) { state.away = 0; charge(fight, target); }
  },
  turn(fight, target) {
    const { state } = fight;
    if (Common.oneIn(10)) { charge(fight, target); return true; }
    if (Common.oneIn(5)) {
      fight.animate(13705);
      for (const player of fight.close()) ram(fight, player, 0.25);
      return true;
    }
    if (state.furious) {
      state.furious = false;
      fight.silence(target, 7);
      fight.drain(target, "DEFENCE", Common.between(1, 3));
      Common.message(target, "Your prayers have been disabled, and your defence has been reduced.");
    }
    return null;
  },
};

// ---- Stomp, held in a portal by two lodestones ----

const SHADOW = 49269, DEBRIS = 49268, STANCE = 37, DEAD_STOMP = 9781;
const LODESTONES = [[5, 10], [10, 10]], IDLE = [49270, 49271];
/** Each colour: the crystal, the stones waiting for it, and the stone that has it. */
const CRYSTALS = [
  { item: 15752, name: "red", waits: [49274, 49275], lit: 51099 },
  { item: 15751, name: "green", waits: [49276, 49277], lit: 51601 },
  { item: 15750, name: "blue", waits: [49278, 49279], lit: 51647 },
];
Things.alsoUses(SHADOW, DEBRIS, IDLE, CRYSTALS.map(({ waits, lit }) => [waits, lit]));
const lodestone = (fight, i, id) => { fight.state.stones[i] = fight.floor.place(fight.room, id, ...LODESTONES[i], 2); };
function defend(fight) {
  const { state, floor, room } = fight;
  state.crystal = Common.pick(CRYSTALS);
  state.lit = [false, false];
  fight.safe = true;
  LODESTONES.forEach((_, i) => lodestone(fight, i, state.crystal.waits[i]));
  fight.animate(13451);
  fight.show(2407);
  fight.tell("Stomp enters a defensive stance. It is currently invulnerable, but no longer protecting the portal's lodestones!");
  for (const debris of state.debris) floor.remove(debris);
  const spots = [];
  const taken = (tile) => spots.some((other) => other.equals(tile));
  const pickSpot = () => { for (let i = 0; i < 40; i++) { const tile = floor.randomTile(room, 1, { from: 3, to: 13 }); if (!taken(tile)) { spots.push(tile); return tile; } } return null; };
  const shadows = Array.from({ length: 11 }, pickSpot).filter(Boolean).map((tile) => floor.placeAt(SHADOW, tile));
  state.debris = shadows;
  for (let i = 0; i < 2; i++) { const tile = pickSpot(); if (tile) floor.drop(state.crystal.item, 1, tile); }
  fight.script((n) => {
    if (n === 3) {
      state.debris = shadows.map((shadow) => {
        const tile = shadow.getLocation();
        floor.remove(shadow);
        for (const player of fight.playersOn(tile)) { Common.message(player, "You are crushed by the falling rocks."); fight.burnShare(player, 0.8); }
        return floor.placeAt(DEBRIS, tile);
      });
    }
    if (n < STANCE) return true;
    fight.safe = false;
    if (state.lit.every(Boolean)) {
      state.stage++;
      fight.tell("The portal weakens, harming Stomp!");
      if (state.stage === 3) Common.hurt(fight.npc, fight.npc.getHitpoints());
    } else fight.heal(fight.npc.getMaxHitpoints() / 4);
    LODESTONES.forEach((_, i) => lodestone(fight, i, IDLE[i]));
    clearCrystals(fight);
    return false;
  });
}
function clearCrystals(fight) {
  const ids = CRYSTALS.map(({ item }) => Things.item(item));
  fight.floor.sweep(CRYSTALS.map(({ item }) => item));
  for (const player of fight.floor.players) for (const id of ids) { const n = player.getInventory().getAmount(id); if (n) player.getInventory().delete(id, n); }
}
const stomp = {
  ids: range(9782, 9796), others: [DEAD_STOMP], anims: [13449, 13451, 13460], still: true, exit: [14, 3, 0],
  attacks: [
    { style: "melee", anim: 13449 },
    { style: "ranged", anim: 13449, starts: 2401, flies: 2402, lands: 2403, all: true },
    { style: "magic", anim: 13450, starts: 2404, flies: 2405, lands: 2406, when: (fight) => fight.state.stage > 0 },
  ],
  begin(fight) { fight.state = { stage: 0, stones: [], lit: [true, true], debris: [] }; },
  tick(fight) { if (!fight.scripted && fight.state.stage < 3 && fight.health <= Math.max(0.03, (2 - fight.state.stage) / 3)) defend(fight); },
  turn(fight, target) {
    if (fight.state.stage < 2 || !Common.oneIn(10)) return null;
    const tile = target.getLocation().clone();
    fight.showAt(tile, 2400);
    fight.strikeTiles([tile], 4, 0, (player) => fight.burnShare(player, 0.25, 0.25));
    return null;
  },
  /** Only its portal can finish it. */
  dying(fight, event) { if (fight.state.stage < 3) { event.preventDeath = true; fight.npc.setHitpoints(1); } },
  click(fight, player, id, object) {
    const { state } = fight, i = LODESTONES.findIndex(([x, y]) => object.getLocation().equals(fight.tile(x, y)));
    if (i < 0 || state.lit[i] || !state.crystal?.waits.includes(id)) return false;
    const { item, name, lit } = state.crystal;
    if (!player.getInventory().contains(Things.item(item))) { Common.message(player, `You need a ${name} crystal to activate this lodestone.`); return true; }
    player.performAnimation(new Common.core.Animation(833));
    player.getInventory().delete(Things.item(item), 1);
    state.lit[i] = true;
    lodestone(fight, i, lit);
    Common.message(player, "You place the crystal into the device and it powers up.");
    if (state.lit.every(Boolean)) fight.tell("The lodestones have been fully activated.");
    return true;
  },
  useItem(fight, player, item, id, object) { return stomp.click(fight, player, id, object); },
  dead(fight) {
    clearCrystals(fight);
    const at = fight.npc.getLocation().clone();
    Common.later(4, () => { if (!fight.floor.ended) { const body = fight.floor.spawn(fight.room, DEAD_STOMP, at, { calm: true, still: true }); if (body) Common.animate(body, 13460); } });
  },
};

// ---- Har'Lakk the Riftsplitter ----

const PORTAL_LASTS = 35;
const PORTALS = [
  { says: "A flame portal will flush you out!", gfx: 2581, act: (fight, player, more) => fight.burn(player, fight.most * 0.55 * more, fight.most * 0.35 * more) },
  { says: "Taste miasma!", gfx: 2583, act: (fight, player, more) => { fight.burn(player, 2 * more); Common.core.CombatFactory.poisonEntity(player, Math.max(2, Math.round((fight.level / 25) * more))); } },
  { says: "This will cut you down to size!", gfx: 2585, act: (fight, player, more) => { fight.burn(player, more); fight.weaken(player, () => Common.between(1, 2) * more); } },
];
const riftsplitter = {
  ids: range(9898, 9911), anims: [14375, 14371, 14378],
  attacks: [
    { style: "melee", anim: 14375 },
    { style: "magic", anim: 14398, flies: 2579, lands: 2580, then: (fight, player, hit) => {
      if (!fight.protects(player, "magic")) return;
      hit.getHits()[0]?.onApplied(() => { fight.drain(player, "PRAYER", Common.between(1, Math.ceil(fight.most / 4))); Common.message(player, "The spell eats into your prayer."); });
    } },
  ],
  turn(fight, target) {
    const under = fight.close(0);
    if (under.length) {
      fight.animate(14383);
      for (const player of under) { fight.burn(player, fight.most * 0.7); fight.burn(player, fight.most * 0.7); }
      return true;
    }
    const middle = target.getLocation().clone();
    if (!Common.oneIn(4) || fight.zones.some((zone) => Common.gap(zone.on[0], 1, middle, 1) <= 2)) return null;
    const { says, gfx, act } = Common.pick(PORTALS);
    fight.animate(14398);
    fight.later(1, () => {
      fight.say(says);
      const stood = new Map();
      fight.lay(fight.around(middle), { ticks: PORTAL_LASTS, gfx, again: 15, on: [middle], act: (player) => {
        const times = (stood.get(player) ?? 0) + 1;
        stood.set(player, times);
        act(fight, player, 1 + 0.5 * (times - 1));
      } });
    });
    return true;
  },
};

// ---- Lexicus Runewright ----

const BOOKCASES = [49280, 49281, 49282], BOOK_SPOTS = [[8, 7], [3, 3], [3, 12], [12, 12], [12, 3]];
const TOMES = [
  { ids: steps(9856, 9895, 3), anims: [13479, 13478, 13481], health: 10, pierce: 0.6, attacks: [{ style: "melee", anim: 13479 }] },
  { ids: steps(9857, 9896, 3), anims: [13480, 13478, 13481], health: 10, attacks: [{ style: "ranged", anim: 13480, starts: 2408, flies: 2409, lands: 2410 }] },
  { ids: steps(9858, 9897, 3), anims: [13480, 13478, 13481], health: 10, attacks: [{ style: "magic", anim: 13480, starts: 2424, flies: 2425, lands: 2426 }] },
];
const lexicus = {
  ids: range(9842, 9855), anims: [13469, 13468, 13472], helpers: TOMES,
  attacks: [
    { style: "melee", anim: 13469 },
    { style: "ranged", anim: 13470, starts: 2408, flies: 2409, lands: 2410 },
    { style: "magic", anim: 13470, starts: 2424, flies: 2425, lands: 2426 },
  ],
  begin(fight) { fight.state = { next: 0 }; },
  turn(fight) {
    const { state, floor, room, players } = fight;
    if (state.next > fight.ticks) return null;
    if (state.called === undefined || (Common.oneIn(8) && fight.helpers.size < Math.min(12, players.length * 3))) {
      state.called = fight.ticks;
      state.next = fight.ticks + 8;
      fight.animate(13499);
      fight.say("Almanac Army, attack!");
      const rung = fight.rung(TOMES[0].ids, fight.level * 0.6);
      fight.later(2, () => { for (let i = 0; i < 2; i++) { const kind = Common.pick(TOMES); fight.call(kind.ids[rung], floor.randomTile(room, 1, { near: fight.tile(7, 7), within: 5 }), { attacks: Common.pick(fight.players) }); } });
      return true;
    }
    if (Common.oneIn(4)) {
      state.next = fight.ticks + 6;
      fight.animate(13499);
      fight.say("Book barrage!");
      const shelves = BOOKCASES.flatMap((id) => fight.find(id));
      const marks = players.map((player) => player.getLocation().clone());
      for (const mark of marks) for (let i = 0; i < 3 && shelves.length; i++) fight.throwAt(Common.pick(shelves).getLocation(), mark, { flies: 2422, height: 60, delay: 20 });
      fight.strikeTiles(marks, 3, 2423, (player) => fight.burnShare(player, 0.9, 0.6));
      return true;
    }
    if (Common.oneIn(4)) {
      state.next = fight.ticks + 6;
      fight.teleport(fight.tile(...Common.pick(BOOK_SPOTS)), { out: [13499, 1576], back: [13500, 1577] });
      return true;
    }
    return null;
  },
  /** Whoever hits it with a weapon feels some of that themselves. */
  hurt(fight, hit) {
    if (fight.styleOf(hit) !== "melee") return;
    const attacker = hit.getAttacker(), back = Math.floor(hit.getTotalDamage() / 3);
    if (back > 0 && fight.players.includes(attacker)) Common.later(1, () => Common.hurt(attacker, back));
  },
};

// ---- Sagittare ----

const BACK = [[1, 7], [7, 1], [14, 7], [7, 13], [2, 2], [13, 13], [13, 2], [2, 13]];
function arrowRain(fight) {
  const { npc } = fight, middle = npc.getLocation().clone();
  fight.state.stage--;
  fight.say("Back off!");
  fight.script((n) => {
    if (n === 2) { fight.say("Arrow-rain!"); fight.animate(13270); fight.show(2542, 93); }
    else if (n === 5) { fight.animate(VANISH[0]); fight.show(VANISH[1]); }
    else if (n === 7) {
      const rain = fight.around(middle, 2);
      for (const tile of rain) fight.throwAt(middle, tile, { flies: 2533, height: 250, delay: 10 });
      fight.later(1, () => { for (const tile of rain) for (const player of fight.playersOn(tile)) { fight.burn(player, fight.most * 1.5, fight.most * 0.3); fight.hold(player, 8, "You have been injured and can't move."); } });
      const away = BACK.map(([x, y]) => fight.tile(x, y)).filter((tile) => fight.floor.free(tile));
      npc.moveTo(away.length ? Common.pick(away) : fight.randomTile());
      fight.animate(APPEAR[0]);
      fight.show(APPEAR[1]);
    }
    return n < 8;
  });
}
const pins = (chance) => (fight, player) => {
  if (!chance(fight, player)) return;
  Common.show(player, 2541, 0, 65);
  fight.hold(player, 8);
};
const sagittare = {
  ids: range(9753, 9766), anims: [13271, 424, 836], still: true,
  attacks: [
    { style: "ranged", anim: 13271, starts: 2532, startsHigh: 96, flies: 2533, height: 65 },
    { style: "magic", anim: 13271, starts: 2534, startsHigh: 96, flies: 2535, height: 65 },
    { style: "magic", anim: 13271, starts: 2534, startsHigh: 96, flies: 2535, height: 65, all: true },
    { style: "magic", anim: 13271, starts: 2536, startsHigh: 96, flies: 2537, height: 65, all: true, then: pins((fight, player) => !fight.protects(player, "magic")) },
    { style: "ranged", anim: 13271, starts: 2539, startsHigh: 96, flies: 2540, height: 65, all: true, then: pins(() => Common.oneIn(2)) },
  ],
  begin(fight) { fight.state = { stage: 3 }; },
  tick(fight) { if (!fight.scripted && fight.state.stage > 0 && fight.health < 0.25 * fight.state.stage) arrowRain(fight); },
  hurt(fight, hit) { if (fight.styleOf(hit) === "ranged") hit.multiplyRolls(0.4); },
};

// ---- Night-gazer Khighorahk ----

const PILLAR = 49265, LIT = 49266, TINDERBOX = 17678, NEXT_FORM = 14;
Things.alsoUses(PILLAR, LIT);
const second = (fight) => fight.state.second;
const nightGazer = {
  ids: range(9725, 9738), others: range(9739, 9752), anims: [13431, 13422, 13764], otherAnims: [13430, 13420, 13424], still: true,
  attacks: [
    { style: "ranged", anim: 13434, flies: 2385, height: 60, when: (fight) => !second(fight) },
    { style: "magic", anim: 13431, flies: 2385, lands: 2386, height: 60, weight: 2, when: (fight) => !second(fight) },
    { style: "ranged", anim: 13433, flies: 2385, height: 80, when: second },
    { style: "magic", anim: 13430, flies: 2385, lands: 2386, height: 80, weight: 2, when: second },
  ],
  begin(fight) { fight.state = { lit: new Set(), second: false, struck: false }; },
  turn(fight) {
    const { state } = fight, near = fight.close();
    if (near.length && !state.struck) {
      // Whoever stands beside it is thrown off.
      state.struck = true;
      fight.rest(9);
      fight.animate(state.second ? 13427 : 13429);
      fight.show(2390);
      fight.later(1, () => fight.animate(state.second ? 13426 : 13428));
      fight.later(3, () => { for (const player of fight.close()) { fight.burnShare(player, 0.74); fight.throwBack(player, 2); fight.stun(player, 2); } });
      return true;
    }
    state.struck = false;
    if (!Common.oneIn(10)) return null;
    const all = () => fight.attack(null, { style: "ranged", anim: 13425, flies: 2385, height: 60, all: true, power: 0.6 });
    if (state.second) return all();
    fight.animate(13423);
    fight.rest(9);
    fight.later(1, () => { fight.launch(all()); });
    fight.later(6, () => fight.animate(13422));
    return true;
  },
  /** In its first form it is nearly a shadow: every burning pillar lets a quarter of a hit through. */
  hurt(fight, hit) { if (!fight.state.second) hit.multiplyRolls(fight.state.lit.size * 0.25); },
  dying(fight, event) {
    const { state, npc } = fight;
    if (state.second) return;
    event.preventDeath = true;
    state.second = true;
    npc.setHitpoints(npc.getMaxHitpoints());
    fight.animate(13764);
    fight.rest(4);
    fight.become(fight.id + NEXT_FORM);
  },
  click(fight, player, id, object) {
    if (id !== PILLAR) return false;
    const { state, floor } = fight;
    if (!player.getInventory().contains(Things.item(TINDERBOX))) { Common.message(player, "You need a tinderbox to do this."); return true; }
    player.performAnimation(new Common.core.Animation(833));
    const tile = object.getLocation(), face = object.getFace(), key = tile.toString();
    if (state.lit.has(key)) return true;
    state.lit.add(key);
    floor.placeAt(LIT, tile, face);
    Common.later(50 - 5 * floor.party.members.length, () => {
      if (floor.ended) return;
      state.lit.delete(key);
      floor.placeAt(PILLAR, tile, face);
      if (!fight.going || state.second) return;
      for (const one of fight.players) if (Common.gap(one.getLocation(), 1, tile, 1) <= 2) { fight.burnShare(one, 0.25); Common.message(one, "You are damaged by the shadows engulfing the pillar of light."); }
    });
    return true;
  },
  useItem(fight, player, item, id, object) { return item === TINDERBOX && nightGazer.click(fight, player, id, object); },
};

module.exports = { rammernaut, stomp, riftsplitter, lexicus, sagittare, nightGazer };
