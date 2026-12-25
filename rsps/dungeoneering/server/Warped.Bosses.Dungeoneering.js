/** The bosses of the Warped floors, 48 to 60. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const { range } = require("./Monsters.Dungeoneering");

// ---- Warped Gulega ----

const TENTACLE = 2878;
const gulega = {
  ids: range(12737, 12751), anims: [15004, 15000, 15003], still: true,
  attacks: [
    { style: "ranged", anim: 15001, starts: 2882, flies: 2883, lands: 2884, height: 75, all: true, power: 0.8 },
    { style: "magic", anim: 15007, flies: 2880, lands: 2881, height: 150, all: true, power: 0.8 },
  ],
  turn(fight, target) {
    const roll = Common.below(4);
    if (roll > 1) return null;
    fight.animate(15004);
    if (roll === 1) { // tentacles come up under everybody
      const spots = fight.players.map((player) => player.getLocation().clone());
      fight.strikeTiles(spots, 1, TENTACLE, (player) => {
        const hit = Common.strike(fight.npc, player);
        hit.multiplyRolls(0.8);
        fight.launch([hit]);
      });
      return true;
    }
    // They close in on one spot. Nobody should be there when they meet.
    const middle = target.getLocation().clone();
    for (const [ticks, away] of [[1, 2], [3, 1]]) fight.later(ticks, () => { for (const x of [-away, away]) for (const y of [-away, away]) fight.showAt(middle.transform(x, y), TENTACLE); });
    fight.strikeTiles([middle], 5, TENTACLE, (player) => fight.later(1, () => { if (player.getLocation().equals(middle)) Common.hurt(player, player.getHitpoints() - 1); }));
    fight.rest(7);
    return true;
  },
  /** Its hide stops more than half of everything. */
  hurt(fight, hit) { hit.multiplyRolls(0.45); },
};

// ---- Dreadnaut ----

const GAS = 2859, GAS_LASTS = 50;
const dreadnaut = {
  ids: range(12848, 12862), anims: [14982, 14973, 14974], pierce: 0.6, reach: 1,
  attacks: [{ style: "melee", anim: 14982 }],
  begin(fight) { fight.state = { ran: 0, angry: false }; fight.npc.setMovementSteps(2); },
  tick(fight) {
    const { state, npc, target } = fight;
    if (state.angry || !target || !fight.players.some((player) => Common.gapBetween(npc, player) > 1) || ++state.ran < 25) return;
    state.angry = true;
    fight.say("You cannot run from me forever!");
  },
  turn(fight, target) {
    const { npc, state } = fight;
    const saps = (player, hit) => { if (state.angry) fight.drain(player, "MAGIC", hit.getTotalDamage() / 10); };
    if (Common.oneIn(5)) {
      return fight.attack(target, { style: "melee", anim: 14982, starts: 2865, landed: (_, player, hit) => {
        Common.show(player, 2866);
        fight.silence(player, 7);
        Common.message(player, "You have been injured and are unable to use protection prayers.");
        saps(player, hit);
      } });
    }
    fight.animate(14973);
    fight.show(2856);
    return fight.players.filter((player) => Common.gapBetween(player, target) <= 2).map((player) => {
      Common.shoot(npc, player, { style: "magic", flies: 2857, height: 30 });
      const hit = Common.strike(npc, player), tile = player.getLocation().clone();
      hit.setProtectionShare(dreadnaut.pierce);
      if (!hit.isAccurate()) { Common.show(player, 2858); return hit; }
      saps(player, hit);
      // Gas hangs where the blow landed.
      if (!fight.zones.some((zone) => zone.tiles[0].equals(tile))) fight.lay([tile], { ticks: GAS_LASTS, gfx: GAS, again: 2, act: (one) => { fight.burn(one, one.getHitpoints() * 0.25); fight.drain(one, "PRAYER", 1); } });
      return hit;
    });
  },
};

// ---- Hope devourer ----

const hopeDevourer = {
  ids: range(12886, 12900), anims: [14457, 14456, 14455], attacks: [{ style: "melee", anim: 14457, power: 1.25 }],
  tick(fight) {
    if (fight.ticks % 20 || !fight.target) return;
    for (const player of fight.players) {
      fight.burn(player, fight.most * 0.15, fight.most * 0.1);
      const skill = Common.pick(["ATTACK", "STRENGTH", "DEFENCE", "RANGED"]);
      fight.drain(player, skill, Common.levelNow(player, skill) * 0.04);
      Common.message(player, "You feel hopeless...");
    }
  },
  turn(fight, target) {
    const under = fight.close(0);
    if (under.length) { fight.animate(14459); for (const player of under) fight.burn(player, fight.most * 1.2); return true; }
    if (Common.oneIn(10)) {
      // It feeds on prayers for protection.
      fight.say("Grrrrrrrrrroooooooooaaaarrrrr");
      fight.rest(8);
      fight.later(2, () => {
        fight.animate(14460);
        fight.show(2844);
        for (const player of fight.players) if (fight.protects(player)) {
          const amount = Common.between(fight.most * 0.85, fight.most);
          Common.show(player, 2845);
          Common.hurt(player, Math.round(amount));
          fight.silence(player, 2);
          fight.heal(amount * 4);
        }
      });
      return true;
    }
    if (!Common.oneIn(5)) return null;
    return fight.attack(target, { style: "melee", anim: 14458, power: 1.25, landed: (_, player, hit) => { fight.drain(player, "DEFENCE", hit.getTotalDamage() / 4); fight.throwBack(player, 2); } });
  },
};

// ---- World-gorger Shukarhazh and its eyes ----

const EYE_SHOT = { attacks: [{ style: "magic", anim: 14916 }], anims: [14916, 14916, 14917], speed: 8 };
/** Each eye guards the creature from one style, and gives way to another. */
const EYES = [
  { ids: range(12436, 12447), at: [0, 7], guards: "magic", weak: "ranged", ...EYE_SHOT },
  { ids: range(12448, 12462), at: [7, 15], guards: "melee", weak: "magic", ...EYE_SHOT },
  { ids: range(12463, 12477), at: [15, 8], guards: "ranged", weak: "melee", ...EYE_SHOT },
];
const EYE_SHUT = 45;
function openEye(fight, i) {
  const { ids, at } = EYES[i], { state } = fight;
  const eye = fight.call(ids[fight.rung(ids, fight.level * 0.6)], fight.tile(...at), { still: true, face: fight.npc.getLocation(), gone: () => {
    state.eyes[i] = null;
    state.shut[i] = fight.ticks;
    fight.tell("The creature shifts, and one of its many eyes closes.");
  } });
  if (eye) { eye.dungeonEye = i; eye.dungeonGuards = (hit) => { if (fight.styleOf(hit) !== EYES[i].weak) hit.multiplyRolls(0.2); }; }
  state.eyes[i] = eye;
}
const worldGorger = {
  ids: range(12478, 12492), others: range(12538, 12552), anims: [14892, 14889, 14891], exit: [11, 15, 3], pierce: 0.6, helpers: EYES,
  attacks: [{ style: "melee", anim: 14892, pierce: 1 }, { style: "magic", anim: 14893, starts: 2846, startsHigh: 100, lands: 2848, weight: 3 }],
  begin(fight) { fight.state = { eyes: [], shut: [], shots: [0, 0, 0] }; EYES.forEach((_, i) => openEye(fight, i)); },
  tick(fight) {
    const { state, players } = fight;
    EYES.forEach((_, i) => {
      const eye = state.eyes[i];
      if (!eye) {
        if (fight.ticks - state.shut[i] < EYE_SHUT) return;
        openEye(fight, i);
        fight.tell("The creature shifts, and one of its many eyes opens.");
        return;
      }
      if (!players.length || !fight.target || fight.ticks < (state.shots[i] ||= fight.ticks + Common.between(5, 15))) return;
      state.shots[i] = fight.ticks + Common.between(8, 35);
      const middle = Common.pick(players).getLocation().clone(), around = fight.around(middle);
      Common.animate(eye, 14916);
      fight.throwAt(eye, middle, { flies: 2849, delay: 20 });
      fight.later(2, () => { for (const tile of around) if (!tile.equals(middle)) fight.throwAt(middle, tile, { flies: 2851, height: 35, delay: 5 }); });
      fight.strikeTiles(around, 3, 2852, (player) => fight.burn(player, fight.most * 0.7, fight.most * 0.2));
    });
  },
  turn(fight) {
    const under = fight.close(0);
    if (!under.length) return null;
    fight.animate(14894);
    for (const player of under) { fight.burn(player, fight.most * 1.2); Common.message(player, "The creature crushes you as you move underneath it."); }
    return true;
  },
  hurt(fight, hit) { const style = fight.styleOf(hit); if (EYES.some(({ guards }, i) => guards === style && fight.state.eyes[i])) hit.multiplyRolls(0.1); },
};

// ---- Kal'Ger the Warmonger ----

/** What he fights with, one stage after another: where he lands, and where the weapon hangs. */
const STAGES = [
  { land: [4, 2], attack: { style: "melee", anim: 14392 } },
  { land: null, rack: 56057, attack: { style: "melee", anim: 14416 } },
  { land: [10, 10], rack: 56054, attack: { style: "magic", anim: 14996, starts: 2874, flies: 2875, lands: 2873, height: 65, all: true } },
  { land: [10, 2], rack: 56056, attack: { style: "melee", anim: 14450, pierce: 0.3 } },
  { land: [5, 10], rack: 56055, attack: { style: "ranged", anim: 14537, starts: 2885, flies: 2886, height: 75, all: true } },
  { land: [5, 3], rack: 56053, attack: { style: "melee", anim: 14963 } },
];
const RACKS = STAGES.map(({ rack }) => rack).filter(Boolean), FORM = 17, FLIES = 2870, PULLS_AFTER = 35;
const SPHERE = 12842, SPHERE_AT = [[11, 12], [11, 12], [13, 4], [11, 12], [3, 4], [3, 12]], SENT_TO = [null, null, [6, 11], [10, 4], [10, 11], [10, 4]];
Things.alsoUses(RACKS);
/** How much health is left when a stage ends. */
const endOf = (stage) => 1 - (stage + 1) / STAGES.length;
function nextStage(fight) {
  const { state, npc, floor } = fight, stage = ++state.stage, { land, rack } = STAGES[stage];
  if (stage) fight.heal(npc.getMaxHitpoints() * 0.15);
  fight.safe = true;
  state.lonely = 0;
  const held = rack && fight.find(rack)[0];
  fight.script((n) => {
    if (n === 1 && land) {
      const to = fight.tile(...land, npc.getSize());
      fight.show(FLIES);
      fight.animate(14995);
      state.flight = [npc.getLocation().clone(), to];
    }
    if (land && n === 4) npc.moveTo(state.flight[1]);
    if (n === 6 && land) fight.show(FLIES);
    if (n === 8 && held) { npc.setPositionToFace(held.getLocation()); fight.animate(15027); }
    if (n === 10 && held) fight.animate(14923 + stage);
    if (n === 11 && held) { floor.remove(held); fight.become(fight.id + FORM * stage); }
    if (n < (held ? 14 : 7)) return true;
    fight.safe = false;
    if (stage === 5) for (const player of fight.players) if (steals(player)) { state.stolen = true; Common.message(player, "The Warmonger steals the effects of your prayers!"); }
    if (stage === 5) fight.say("Your gods can't help you now!");
    if (state.sphere) state.sphere.moveTo(fight.tile(...SPHERE_AT[stage]));
    return false;
  });
}
const steals = (player) => (player.getPrayerActive?.() ?? []).filter(Boolean).length > 0;
/** Whoever keeps away from him for too long is dragged in and burnt. */
function drag(fight) {
  fight.say("You dare hide from me? BURN!");
  fight.animate(14996);
  fight.state.lonely = 0;
  const held = fight.players;
  fight.script((n) => {
    if (n === 1) for (const player of held) { Common.show(player, 2767); fight.fling(player, fight.tile(9, 8), { anim: 14388 }); fight.hold(player, 8, "You can't move!"); }
    if (n === 7) fight.animate(14996);
    if (n > 3 && n < 10) for (const player of held) if (fight.players.includes(player)) { if (Common.oneIn(5)) player.forceChat("Ow!"); fight.burn(player, 8, 3); }
    return n < 10;
  });
}
const warmonger = {
  ids: range(12752, 12766), others: range(12767, 12841), anims: [14416, 14965, 14964], exit: [15, 3, 0], health: 1.5, pierce: 0.6,
  attacks: STAGES.map(({ attack }, i) => ({ ...attack, when: (fight) => fight.state.stage === i, then: (fight, player, hit) => grumbles(fight, player, hit) })),
  begin(fight) {
    fight.state = { stage: -1, lonely: 0, anger: 0 };
    fight.safe = true;
    fight.later(3, () => {
      fight.say("NOW IT'S YOUR TURN!");
      fight.state.sphere = fight.call(SPHERE, fight.tile(...SPHERE_AT[0]), { calm: true });
      nextStage(fight);
    });
  },
  tick(fight) {
    const { state, npc } = fight;
    if (state.sphere && SENT_TO[state.stage]) {
      const at = state.sphere.getLocation(), to = SENT_TO[state.stage];
      for (const player of fight.playersOn(at)) if (!player.getForceMovement?.()) { fight.burn(player, 10, 10); Common.show(player, 2437); player.moveTo(fight.tile(...to)); }
    }
    if (state.stage < 0 || fight.scripted) return;
    if (state.stage < 5 && fight.health <= endOf(state.stage)) return nextStage(fight);
    state.lonely = fight.players.length && !fight.close().length && STAGES[state.stage].attack.style === "melee" ? state.lonely + 1 : 0;
    if (state.lonely >= PULLS_AFTER) drag(fight);
  },
  turn(fight) {
    const { state, npc } = fight, melee = STAGES[Math.max(0, state.stage)].attack.style === "melee";
    if (state.stage < 0) return true;
    if (!melee || !fight.close(0).length) return null;
    fight.animate(14968);
    fight.show(2867);
    fight.shake(true);
    fight.later(2, () => fight.shake(false));
    for (const player of fight.players) if (Common.gapBetween(npc, player) <= 3) fight.burn(player, fight.most, fight.most * 0.6);
    return true;
  },
  /** One stage at a time. */
  hurt(fight, hit) {
    const { state, npc } = fight;
    if (state.stage < 5) hit.setTotalDamage(Math.min(hit.getTotalDamage(), Math.max(0, npc.getHitpoints() - Math.floor(npc.getMaxHitpoints() * endOf(state.stage)) + 1)));
  },
  dying(fight, event) {
    const { state, npc } = fight;
    if (state.stage < 5) { event.preventDeath = true; npc.setHitpoints(Math.ceil(npc.getMaxHitpoints() * 0.1)); return; }
    fight.show(2754);
    fight.say("Impossible!");
    const { players } = fight, at = npc.getLocation().clone(), size = npc.getSize();
    Common.later(2, () => { for (const player of players) if (fight.floor.players.includes(player) && Common.gap(at, size, player.getLocation(), 1) <= 4) fight.burn(player, 60, 25); });
  },
  left(fight, player) { for (const axis of [0, 1, 2]) player.getPacketSender().sendCameraShake(axis, 0, 0, 0); },
};
/** Every blow a prayer stops makes him angrier, until one gets through. */
function grumbles(fight, player, hit) {
  const { state } = fight;
  if (state.stolen) hit.setProtectionShare(1);
  if (!fight.protects(player)) return;
  if (++state.anger === 8) fight.say("GRRRR!");
  if (state.anger < 10) return;
  state.anger = 0;
  fight.say("ENOUGH!");
  fight.silence(player, 3);
  Common.message(player, "You have been injured and cannot use protective prayers.");
  hit.setProtectionShare(1);
  hit.setTotalDamage(Math.max(1, Math.min(player.getHitpoints() - 1, fight.most * 2)));
}

// ---- Blink ----

const SUNKEN = [32195, 32201, 32231], RAISED = 32196, STAYS_UP = 4;
Things.alsoUses(SUNKEN, RAISED);
/** The lanes he runs along: from one end to the other, or back. */
const LANES = [[2, 3, 13, 3], [2, 6, 13, 6], [2, 9, 13, 9], [2, 12, 13, 12], [3, 2, 3, 13], [6, 2, 6, 13], [9, 2, 9, 13], [12, 2, 12, 13]];
const RAVES = ["Grrrr...", "More t...tea Alice?", "Where...who?", "H..here it comes!", "See you all next year!", "Coo-coo-ca-choo!", "Ah! Grrrr...", "Aha! Huh? Ahaha!", "A face! A huuuge face!", "Aaahaahaha!", "C...can't catch me!", "A whole new world!", "Over here!", "There's no place like home.", "The...spire...doors...everywhere..."];
function rush(fight) {
  const { state, npc } = fight;
  let runs = 0, at = 0, lane = null;
  npc.setMovementSteps(2);
  fight.safe = true;
  const over = () => { fight.safe = false; npc.setMovementSteps(1); npc.setVisible(true); state.raised = null; return false; };
  fight.script((n) => {
    if (n === 2) fight.say("He saw me!");
    if (n === 3) { fight.animate(14994); fight.show(2868); }
    if (n < 5) return true;
    const step = (n - 5) % 12;
    if (step === 0) { if (++runs > 6) return over(); npc.setVisible(false); }
    if (step === 3) {
      const [a, b, c, d] = Common.pick(LANES);
      lane = Common.oneIn(2) ? [a, b, c, d] : [c, d, a, b];
      npc.moveTo(fight.tile(lane[0], lane[1]));
      npc.setVisible(true);
      fight.say(Common.pick(RAVES));
    }
    if (step === 5) {
      fight.show(2869);
      for (const player of fight.players) if (Common.gapBetween(npc, player) <= 5) {
        Common.show(player, 2854);
        const guarded = fight.protects(player, "magic") || fight.protects(player, "ranged");
        fight.burn(player, guarded ? 30 : 60, guarded ? 10 : 20);
      }
    }
    if (step < 4 || step > 10) return true;
    // A pillar raised in his way stops him dead.
    const to = fight.tile(lane[2], lane[3]), here = npc.getLocation();
    const dx = Math.sign(to.getX() - here.getX()), dy = Math.sign(to.getY() - here.getY());
    const pillar = state.raised;
    if (pillar && [1, 2, 3].some((far) => here.transform(dx * far, dy * far).equals(pillar))) {
      over();
      fight.stay();
      fight.say("Oof!");
      fight.animate(14946);
      state.owed = true;
      fight.rest(8);
      return false;
    }
    if (dx || dy) Common.walk(npc, dx, dy, 2);
    return true;
  });
}
const blink = {
  ids: range(12865, 12878), anims: [12310, 14946, 836], exit: [7, 14, 3],
  attacks: [
    { style: "melee", anim: 12310, pierce: 0.8, weight: 6 },
    { style: "magic", anim: 14956, starts: 2854, lands: 2854, pierce: 0.5, weight: 2, then: (fight) => { if (Common.oneIn(7)) fight.say("Magicinyaface!"); } },
    { style: "ranged", anim: 14949, flies: 2853, height: 18, pierce: 0.6 },
  ],
  begin(fight) { fight.state = { rushes: 4, owed: false, raised: null }; },
  tick(fight) {
    const { state } = fight;
    if (fight.scripted || !fight.target || fight.health > state.rushes * 0.2125 + 0.1 || !state.rushes) return;
    state.rushes--;
    rush(fight);
  },
  turn(fight) {
    const { state } = fight;
    if (!state.owed && !Common.oneIn(10)) return null;
    state.owed = false;
    fight.say("H...Here it comes...");
    fight.rest(8);
    fight.later(5, () => {
      fight.animate(14956);
      fight.say("Kapow!!");
      for (const player of fight.players) { Common.show(player, 2855, 0, 50); Common.message(player, "You are hit by a powerful magical blast."); fight.burn(player, fight.most, fight.most * 0.6); }
    });
    return true;
  },
  click(fight, player, id, object) {
    if (!SUNKEN.includes(id)) return false;
    const { floor, state } = fight, tile = object.getLocation(), face = object.getFace();
    Common.animate(player, 14566);
    floor.placeAt(RAISED, tile, face);
    state.raised = tile;
    Common.later(STAYS_UP + 2, () => { if (floor.ended) return; if (state.raised === tile) state.raised = null; floor.placeAt(id, tile, face); });
    return true;
  },
};

module.exports = { gulega, dreadnaut, hopeDevourer, worldGorger, warmonger, blink };
