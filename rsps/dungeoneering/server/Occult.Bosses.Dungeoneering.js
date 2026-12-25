/** The bosses of the Occult floors, 36 to 47. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const { range } = require("./Monsters.Dungeoneering");

const steps = (from, to, step) => range(from, to).filter((id) => (id - from) % step === 0);
const STYLES = ["melee", "ranged", "magic"];

// ---- The skeletal trio ----

/** Each stands somewhere, fights one way, and comes with three prayers: one number for each. */
const TRIO = [
  { ids: steps(11940, 11982, 3), at: [5, 6], attacks: [{ style: "melee", anim: 390 }] },
  { ids: steps(12044, 12086, 3), at: [7, 9], attacks: [{ style: "ranged", anim: 426, starts: 2466, startsHigh: 90, flies: 2467 }] },
  { ids: steps(11999, 12041, 3), at: [7, 6], attacks: [{ style: "magic", anim: 14220, starts: 2701, flies: 2703, lands: 2708 }] },
];
const trio = {
  ids: TRIO[0].ids, anims: [390, 424, 836], health: 0.5,
  others: [...range(11940, 11984), ...range(11999, 12088)].filter((id) => !TRIO[0].ids.includes(id)),
  attacks: TRIO[0].attacks,
  begin(fight) {
    const rung = TRIO[0].ids.indexOf(fight.id);
    const three = TRIO.map(({ ids, at, attacks }, i) => (i ? require("./Bosses.Dungeoneering").spawnBoss(fight, ids[rung], fight.tile(...at), { attacks }) : fight.npc));
    fight.state = { alive: new Set(three), forms: new Map(three.map((npc, i) => [npc, { base: TRIO[i].ids[rung], prays: 0 }])) };
    for (const npc of three) trio.pray(fight, npc);
  },
  pray(fight, npc) { const form = fight.state.forms.get(npc); form.prays = Common.below(3); fight.become(form.base + form.prays, npc); },
  tick(fight) { for (const npc of fight.state.alive) if (Common.oneIn(15)) trio.pray(fight, npc); },
  hurt(fight, hit, npc) { if (fight.styleOf(hit) === STYLES[fight.state.forms.get(npc)?.prays]) hit.setTotalDamage(0); },
  oneDied(fight, npc) {
    const { alive } = fight.state;
    alive.delete(npc);
    if (!alive.size) { fight.npc = npc; return require("./Bosses.Dungeoneering").won(fight); }
    if (npc === fight.npc) [fight.npc] = alive;
  },
};

// ---- Runebound behemoth ----

const CRYSTALS = [{ on: 53977, off: 53980, name: "melee" }, { on: 53979, off: 53982, name: "ranged" }, { on: 53978, off: 53981, name: "magic" }];
Things.alsoUses(CRYSTALS.map(({ on, off }) => [on, off]));
/** How far each form is from the one that shrugs off everything: which of melee, ranged and magic can hurt it. */
const FORMS = { "": 0, m: -15, r: -30, g: -60, mr: 30, mg: 15, rg: 45, mrg: -45 };
const WEAK_FOR = 25, CRYSTAL_BACK = 50;
const runebound = {
  ids: range(11812, 11826), others: [...range(11752, 11811), ...range(11827, 11871)], anims: [14423, 14422, 14425],
  attacks: [
    { style: "melee", anim: 14423, when: (fight, player) => !fight.protects(player, "melee") },
    { style: "magic", anim: 14427, flies: 2414, lands: 2417, when: (fight, player) => !fight.protects(player, "magic") },
    { style: "ranged", anim: 14424, starts: 2394, flies: 2395, lands: 2396, when: (fight, player) => !fight.protects(player, "ranged") },
  ],
  begin(fight) { fight.state = { open: [0, 0, 0] }; },
  shape(fight) {
    const open = fight.state.open.map((since, i) => (since && fight.ticks - since < WEAK_FOR ? "mrg"[i] : "")).join("");
    if (open === fight.state.shape) return;
    fight.state.shape = open;
    fight.become(fight.id + FORMS[open]);
  },
  tick(fight) {
    fight.state.open.forEach((since, i) => {
      if (!since || fight.ticks - since < CRYSTAL_BACK) return;
      fight.state.open[i] = 0;
      fight.floor.placeAt(CRYSTALS[i].on, fight.state[i].getLocation(), fight.state[i].getFace());
      fight.tell(`The ${CRYSTALS[i].name} artifact has been re-charged!`);
    });
    runebound.shape(fight);
  },
  turn(fight, target) {
    const under = fight.close(0);
    if (under.length) {
      fight.animate(14426);
      for (const player of under) { fight.burn(player, fight.most * 1.2); Common.message(player, "The beast tramples you."); }
      return true;
    }
    if (!Common.oneIn(15)) return null;
    fight.say("Raaaaaaaaaaaaaaaaaaaaaaaaaawr!");
    fight.rest(8);
    fight.later(1, () => fight.show(2769));
    fight.later(4, () => fight.show(2770));
    fight.later(5, () => {
      fight.show(2771);
      const spots = fight.players.flatMap((player) => Array.from({ length: 4 }, () => fight.randomTile({ near: player.getLocation(), within: 2 })));
      for (const spot of spots) fight.throwAt(fight.npc, spot, { flies: 2414, height: 120, delay: 20 });
      fight.strikeTiles(spots, 3, 2399, (player) => fight.burn(player, fight.most, fight.most * 0.6));
    });
    return true;
  },
  hurt(fight, hit) { const i = STYLES.indexOf(fight.styleOf(hit)); if (i >= 0 && !(fight.state.shape ?? "").includes("mrg"[i])) hit.setTotalDamage(0); },
  click(fight, player, id, object) {
    const i = CRYSTALS.findIndex(({ on }) => on === id);
    if (i < 0 || fight.state.open[i]) return false;
    player.performAnimation(new Common.core.Animation(832));
    fight.state.open[i] = fight.ticks;
    fight.state[i] = fight.floor.placeAt(CRYSTALS[i].off, object.getLocation(), object.getFace());
    fight.tell(`The ${CRYSTALS[i].name} artifact has been deactivated!`);
    runebound.shape(fight);
    return true;
  },
};

// ---- Gravecreeper ----

const TOMBS = [54439, 54441, 54445, 54447, 54451, 54453, 54455], PLINTHS = [54443, 54449, 54457], ON_FLOOR = 22;
Things.alsoUses(TOMBS, TOMBS.map((id) => id + 1), PLINTHS.map((id) => id + 1));
/** The tomb of every plinth, row by row from the south. */
const TOMB_AT = [[[2, 2], [6, 2], [9, 2], [13, 2]], [[2, 6], [7, 7], [8, 7], [13, 6]], [[2, 9], [7, 8], [8, 8], [13, 9]], [[2, 13], [6, 13], [9, 13], [13, 13]]];
const BURNS = 17;
/** A burning square of floor. */
const burning = (fight, middle, ticks) => fight.lay(fight.around(middle), { ticks, again: 2, gfx: 133, on: [middle], act: (player) => {
  fight.burn(player, fight.most * 0.25, fight.most * 0.1);
  fight.drain(player, "PRAYER", 2);
  fight.prayersOff(player);
} });
function burrow(fight) {
  const { state, npc, floor } = fight, last = fight.health < 0.03;
  fight.say(last ? "Brrainnns" : Common.pick(["Burrrrrry", "Digggggg", "Brrainnns"]));
  const down = [0, 1, 2, 3].flatMap((x) => [0, 1, 2, 3].map((y) => fight.tile(3 + 3 * x, 3 + 3 * y))).reduce((a, b) => (Common.gap(b, 1, npc.getLocation(), 1) < Common.gap(a, 1, npc.getLocation(), 1) ? b : a));
  let since = 0;
  fight.script((n) => {
    if (!since) {
      if (!npc.getLocation().equals(down) && n < 6) { fight.stepTo(down); return true; }
      since = n;
      fight.safe = true;
      fight.animate(14507);
      // Graves open, more of them for a bigger party.
      for (const grave of state.graves) if (!grave.open && Common.below(15) < Math.max(3, floor.party.members.length * 3)) {
        grave.open = true;
        floor.placeAt(grave.plinth + 1, grave.at, grave.face, ON_FLOOR);
        floor.placeAt(grave.tomb + 1, grave.tombAt, grave.tombFace);
        fight.showAt(grave.tombAt, 2752);
      }
      return true;
    }
    if (n === since + 2) npc.moveTo(fight.tile(3 + 3 * Common.below(4), 3 + 3 * Common.below(4))), npc.setVisible?.(false);
    if (n < since + 9) return true;
    npc.setVisible?.(true);
    fight.animate(14506);
    fight.safe = false;
    if (last) state.done = true;
    for (const grave of state.graves) if (grave.open && !grave.zone) {
      fight.showAt(grave.tombAt, 2751);
      grave.zone = burning(fight, grave.at, 100000);
      for (const player of fight.players) if (Common.gap(player.getLocation(), 1, grave.tombAt, 1) <= 2) fight.burnShare(player, 0.1);
    }
    return false;
  });
}
const gravecreeper = {
  ids: range(11708, 11720), anims: [14503, 14507, 14500], pierce: 0.6,
  attacks: [{ style: "melee", anim: 14503, pierce: 0 }, { style: "ranged", anim: 14504, flies: 2753, height: 65 }],
  begin(fight) {
    const at = (list, type) => new Map(list.flatMap((id) => fight.find(id, type).map((object) => [object.getLocation().toString(), [id, object.getFace()]])));
    const plinths = at(PLINTHS, ON_FLOOR), tombs = at(TOMBS);
    const graves = [];
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
      const here = fight.tile(3 + 3 * x, 3 + 3 * y), tombAt = fight.tile(...TOMB_AT[y][x]);
      const plinth = plinths.get(here.toString()), tomb = tombs.get(tombAt.toString());
      if (plinth && tomb) graves.push({ at: here, plinth: plinth[0], face: plinth[1], tombAt, tomb: tomb[0], tombFace: tomb[1], open: false, zone: null });
    }
    fight.state = { graves, next: 0, done: false };
  },
  tick(fight) { if (!fight.scripted && !fight.state.done && fight.health < 0.03) burrow(fight); },
  turn(fight) {
    const { state, npc } = fight;
    if (fight.ticks < state.next || !Common.oneIn(10)) return null;
    state.next = fight.ticks + BURNS;
    if (Common.oneIn(3)) { burrow(fight); return true; }
    fight.say("Burrrnnn!");
    const here = npc.getLocation().clone();
    fight.later(1, () => burning(fight, here, BURNS));
    return true;
  },
  /** It goes under once more before it can be killed. */
  dying(fight, event) { if (!fight.state.done) { event.preventDeath = true; fight.npc.setHitpoints(1); } },
  click(fight, player, id, object) {
    const grave = fight.state.graves.find((one) => one.open && one.tombAt.equals(object.getLocation()));
    if (!grave) return false;
    if (Common.levelNow(player, "PRAYER") < 1) { Common.message(player, "You need some prayer points to bless the grave."); return true; }
    player.performAnimation(new Common.core.Animation(645));
    Common.message(player, "Blessing the grave costs prayer points, but evil retreats.");
    fight.drain(player, "PRAYER", 1);
    grave.open = false;
    if (grave.zone) fight.zones = fight.zones.filter((zone) => zone !== grave.zone);
    grave.zone = null;
    fight.showAt(grave.at, 2320);
    fight.floor.placeAt(grave.plinth, grave.at, grave.face, ON_FLOOR);
    fight.floor.placeAt(grave.tomb, grave.tombAt, grave.tombFace);
    return true;
  },
};

// ---- Necrolord ----

const MINIONS = { ids: range(11722, 11736), anims: [5485, 5489, 5491], pierce: 0.6, attacks: [{ style: "melee", anim: 5485, pierce: 0.6, power: 1.5 }] };
const curse = (kind) => (fight, target) => {
  // Aimed at the ground: whoever walks off isn't caught.
  const tile = target.getLocation().clone();
  fight.animate(kind.anim);
  fight.show(kind.starts, 65);
  const ticks = fight.throwAt(fight.npc, tile, { flies: kind.flies, delay: 55 });
  fight.later(ticks, () => {
    for (const player of fight.players) if (Common.gap(player.getLocation(), 1, tile, 1) <= 1) { Common.show(player, kind.lands, 65); kind.act(fight, player); }
  });
  return true;
};
const binds = curse({ anim: 710, starts: 177, flies: 178, lands: 179, act: (fight, player) => fight.hold(player, 13) });
const tires = curse({ anim: 729, starts: 167, flies: 168, lands: 169, act: (fight, player) => { player.setRunEnergy(Math.floor(player.getRunEnergy() / 2)); Common.message(player, "You feel weary."); fight.burn(player, fight.most * 0.8); } });
const necrolord = {
  ids: range(11737, 11751), anims: [14209, 424, 836], exit: [15, 3, 0], still: true, pierce: 0.6, helpers: [MINIONS],
  attacks: [{ style: "magic", anim: 14209, starts: 2716, flies: 2721, lands: 2726 }],
  begin(fight) { fight.state = { alone: 0 }; },
  tick(fight) {
    fight.state.alone = fight.players.length ? 0 : fight.state.alone + 1;
    if (fight.state.alone === 50) fight.dismissHelpers();
  },
  turn(fight, target) {
    if (Common.oneIn(10) && fight.helpers.size < 3 * fight.players.length) {
      const id = MINIONS.ids[fight.rung(MINIONS.ids, fight.level * 0.35)];
      for (const player of fight.players) {
        const spot = fight.randomTile({ near: fight.tile(Common.pick([5, 10]), 5), within: 3 });
        fight.later(2, () => fight.throwAt(fight.npc, spot, { flies: 2590, height: 65, delay: 30 }));
        fight.later(4, () => { fight.showAt(spot, 2399); fight.call(id, spot, { attacks: player }); });
      }
    }
    const roll = Common.below(4);
    return roll < 2 ? null : (roll === 2 ? binds : tires)(fight, target);
  },
};

// ---- Flesh-Spoiler Haasghenahk ----

const RIDERLESS = 30, SPAWNS = { ids: range(11910, 11924), anims: [14474, 14475, 14487], speed: 3, attacks: [{ style: "melee", anim: 14474 }, { style: "melee", anim: 14475 }] };
const fleshSpoiler = {
  ids: range(11925, 11939), others: range(11895, 11909), anims: [14463, 14471, 14468], helpers: [SPAWNS],
  attacks: [
    { style: "magic", anim: 14463, lands: 2775, when: (fight) => fight.state.magic || Common.oneIn(4) },
    { style: "melee", anim: 13320, when: (fight) => !fight.state.magic },
  ],
  begin(fight) { fight.state = { second: false, magic: true }; },
  tick(fight) {
    const { state, npc } = fight;
    if (state.second && fight.floor.ticks % 3 === 0 && fight.helpers.size) { // its spawn all go for one player at a time
      if (!fight.players.includes(state.prey)) state.prey = Common.pick(fight.players);
      if (state.prey) for (const spawn of fight.helpers) if (spawn.getCombat().getTarget?.() !== state.prey) spawn.getCombat().attack(state.prey);
    }
    if (fight.scripted || fight.ticks % 25 || !npc.getCombat().getTarget?.()) return;
    if (state.second) fight.animate(14469);
    for (const player of fight.players) { Common.show(player, 2775); fight.burn(player, fight.most * 0.6); }
  },
  turn(fight, target) {
    const under = fight.close(0);
    for (const player of under) fight.burn(player, fight.most * 0.7);
    if (fight.state.second) return true;
    if (fight.state.magic && fight.protects(target, "magic") && Common.oneIn(3)) fight.state.magic = false;
    return null;
  },
  /** Its rider falls first. Then the beast itself fights on, and its flesh with it. */
  dying(fight, event) {
    const { state, npc } = fight;
    if (state.second) return;
    event.preventDeath = true;
    state.second = true;
    npc.setHitpoints(npc.getMaxHitpoints());
    fight.safe = true;
    fight.animate(14467);
    fight.show(2765, 240);
    fight.script((n) => {
      if (n < 5) return true;
      fight.safe = false;
      fight.become(fight.id - RIDERLESS);
      npc.getMovementQueue().setBlockMovement(true).reset();
      const id = SPAWNS.ids[fight.rung(SPAWNS.ids, fight.level * 0.55)];
      for (let i = 0; i < 5; i++) {
        const tile = fight.randomTile({ near: fight.tile(8, 7), within: 6 });
        fight.throwAt(npc, tile, { flies: 2765, height: 150, delay: 30 });
        fight.later(3, () => fight.call(id, tile, { attacks: Common.pick(fight.players) }));
      }
      return false;
    });
  },
};

// ---- Yk'Lagor the Thunderous ----

const MAGE = { ids: [11887], anims: [3645, 424, 836], health: 65, attacks: [{ style: "magic", anim: 3645, flies: 2704 }] };
const MAGES_AT = [[7, 3], [4, 5], [3, 8], [4, 11], [7, 12], [10, 11], [11, 8], [10, 5]];
const THREATS = ["We will break you!", "You've outlived your use!", "You do not belong here.", "Your soul belongs to us!", "Mah zodas'bakh me'ah."];
/** Behind each pillar is one tile he can't see. */
const HIDDEN = [[1, 6], [1, 9], [14, 9], [14, 6]];
const CRACKS = [[5, 11], [2, 13], [10, 11], [13, 12], [11, 8], [11, 6], [13, 4], [9, 5], [10, 3], [3, 3], [4, 9], [7, 4], [4, 6]];
const BLAST = { style: "magic", anim: 14525, starts: 2754, flies: 2733, lands: 2755, height: 75, all: true };
const hides = (fight, player) => HIDDEN.some(([x, y]) => player.getLocation().equals(fight.tile(x, y)));
const thunderous = {
  ids: range(11872, 11886), anims: [14392, 14371, 14378], still: true, pierce: 0.6, helpers: [MAGE],
  attacks: [
    { style: "melee", anim: 14392, landed: (fight, player, hit) => fight.drain(player, "PRAYER", hit.getTotalDamage() / 2) },
    { ...BLAST, then: (fight) => { if (Common.oneIn(8)) fight.say("Fear my wrath!"); } },
  ],
  begin(fight) {
    fight.state = { bound: true, mages: [], next: 0, pulls: true };
    fight.safe = true;
    fight.npc.dungeonCalm = true;
    fight.scripted = true;
    for (const [x, y] of MAGES_AT) { const mage = fight.call(11887, fight.tile(x, y), { calm: true, still: true, face: fight.npc.getLocation(), health: 65 }); if (mage) fight.state.mages.push(mage); }
  },
  tick(fight) {
    const { state, npc } = fight;
    if (!state.bound || !fight.players.length) return;
    // The mages hold him until half of them have something else to do.
    const busy = state.mages.filter((mage) => !fight.helpers.has(mage) || mage.getCombat().getTarget?.());
    for (const mage of state.mages) if (!busy.includes(mage) && (fight.ticks + mage.getIndex()) % 6 === 0) {
      Common.animate(mage, 3645);
      fight.throwAt(mage, npc.getLocation().transform(2, 2), { flies: 2704, end: 39 });
      if (Common.oneIn(20)) mage.forceChat(Common.pick(THREATS));
    }
    if (state.wakes) {
      if (--state.wakes) return;
      state.bound = fight.safe = fight.scripted = npc.dungeonCalm = false;
      fight.say("You dare steal my power?!");
      for (const mage of [...fight.helpers]) { Common.show(mage, 2755); Common.hurt(mage, mage.getHitpoints()); }
      fight.launch(fight.attack(null, BLAST));
      npc.getCombat().attack(fight.players[0]);
      return;
    }
    if (busy.length >= 4 && Common.oneIn(5)) { fight.animate(14443); fight.show(166); fight.say("MY TURN!"); state.wakes = 10; return; }
    fight.animate(14442);
    fight.show(165);
  },
  turn(fight) {
    const { state, npc } = fight;
    if (fight.ticks < state.next) return null;
    state.next = fight.ticks + 40 + Common.below(24);
    fight.rest(10);
    if ((state.pulls = !state.pulls) === false) {
      fight.say("Come closer!");
      fight.later(3, () => { fight.animate(14390); fight.show(2768); });
      fight.later(7, () => {
        let caught = 0;
        for (const player of fight.players) {
          if (hides(fight, player)) { Common.message(player, "Hiding behind the pillar manages to stop Yk'Lagor from pulling you in."); continue; }
          caught++;
          Common.show(player, 2767);
          fight.fling(player, npc.getLocation().transform(2, 2), { anim: 14388 });
          fight.hold(player, 8);
          fight.silence(player, 3);
          fight.heal(npc.getMaxHitpoints() * 0.15);
          Common.message(player, "Yk'Lagor sees you and pulls you closer, energising him.");
        }
        if (caught) fight.say("There is no escape!");
      });
      return true;
    }
    fight.say("This is...");
    fight.later(2, () => { fight.animate(14384); fight.show(2776); fight.shake(true); });
    fight.later(5, () => { fight.say("TRUE POWER!"); for (const [x, y] of CRACKS) fight.showAt(fight.tile(x, y), 1551); });
    fight.later(7, () => { fight.shake(false); for (const player of fight.players) if (!hides(fight, player)) fight.burnShare(player, 0.8, 0.2); });
    return true;
  },
  left(fight, player) { for (const axis of [0, 1, 2]) player.getPacketSender().sendCameraShake(axis, 0, 0, 0); },
};

module.exports = { trio, runebound, gravecreeper, necrolord, fleshSpoiler, thunderous };
