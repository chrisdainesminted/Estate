/**
 * Familiars: summoned out of a pouch, they follow their owner about the floor, and each kind helps in
 * its own way. Three kinds fight, one heals, one carries and one finds materials.
 */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Goods = require("./Goods.Dungeoneering");
const Work = require("./Work.Dungeoneering");
const Recipes = require("./Recipes.Dungeoneering");
const { Panel, GOLD, DIM, LIT } = require("./Panels.Dungeoneering");
const { floorOf } = require("./Floor.Dungeoneering");

const TIER_COUNT = 10;
/** The two bodies they come in: how each arrives, defends itself and dies. */
const STURDY = { rises: 13684, guards: [13618, 13619] }, FLOATING = { rises: 13676, guards: [13674, 13675] };
/**
 * `first` is the weakest one's number, and every tier after it is two on. `scroll` works the same, one on.
 * `fights`: [animation, starts, flies, lands] and how far it reaches. `packs`: room in its pack by tier.
 */
const KINDS = {
  bloodrager: { first: 11106, scroll: 18027, xp: 0.5, ...STURDY, style: "melee", fights: [13617, 0, 0, 0], special: [13198, 2444, 0, 0], power: "Sundering strike" },
  stormbringer: { first: 11126, scroll: 18047, xp: 0.7, ...FLOATING, style: "magic", fights: [13620, 2591, 2592, 2593], special: [13620, 2591, 2592, 2593], power: "Snaring wave" },
  deathslinger: { first: 11206, scroll: 18037, xp: 0.6, ...STURDY, style: "ranged", fights: [13203, 0, 2448, 0], special: [13203, 2447, 2448, 0], power: "Poisonous shot" },
  hoardstalker: { first: 11146, scroll: 18057, xp: 0.8, ...STURDY, packs: () => 30, power: "Aptitude" },
  worldbearer: { first: 11186, scroll: 18067, xp: 0.9, ...STURDY, packs: (tier) => 12 + 2 * tier, stores: true, power: "Second wind" },
  skinweaver: { first: 11166, scroll: 18077, xp: 1, ...FLOATING, power: "Glimmer of light" },
};
const BY_POUCH = new Map(Object.entries(KINDS).flatMap(([name]) => Recipes.TIERS.map((tier) => [Recipes.FAMILIARS[name][0] + tier, { name, tier }])));
const BY_SCROLL = new Map(Object.entries(KINDS).flatMap(([name, { scroll }]) => Recipes.TIERS.map((tier) => [scroll + tier, { name, tier }])));

const LASTS = 6400, RENEW_FROM = 200, DRAIN_EVERY = 100;
const ENERGY = 60, CAST = 6, REFILL = 15, REFILL_EVERY = 50, CAST_AGAIN = 4;
const FAR = 12, SPEED = 4, ASSIST = 6, FORAGE_EVERY = 50, FORAGE_ONE_IN = 5, MEND_EVERY = 50;
const APTITUDE_LASTS = 100;

/** The hardest blow of a familiar, on this world's scale. */
const mostDamage = (tier) => Math.round(4 + (tier * 20) / (TIER_COUNT - 1));
const skillOf = (tier) => Math.round(15 + (tier * 84) / (TIER_COUNT - 1));
const summonXp = (name, tier) => KINDS[name].xp + 0.5 * tier;
const levelFor = (name, tier) => tier * 10 + Recipes.FAMILIARS[name][1];
/** What a hoardstalker digs up: any raw material of its own tier. */
const FORAGE = [Goods.ore, Goods.hide, Goods.branch, Goods.textile, Goods.rawFish];

/** What a scroll does, by its tier from 1. Those that fight do it with their next blow. */
const POWERS = {
  hoardstalker(familiar, player, tier) {
    if (Common.boostOf(player)) { Common.message(player, "Your skills are already sharpened."); return false; }
    familiar.act(13213, 1300);
    Common.boost(player, tier, APTITUDE_LASTS);
    Common.message(player, `For a minute, you work as if your skills were ${tier} level${tier === 1 ? "" : "s"} higher.`);
    return true;
  },
  worldbearer(familiar, player, tier) {
    if (player.getRunEnergy() >= 100) { Common.message(player, "You aren't tired."); return false; }
    familiar.act(13213, 1300);
    player.setRunEnergy(Math.min(100, player.getRunEnergy() + 18 + 2 * tier));
    return true;
  },
  skinweaver(familiar, player, tier) {
    if (player.getHitpoints() >= Common.fullHealth(player)) { Common.message(player, "You aren't hurt."); return false; }
    familiar.act(13678, 2443, 2445);
    familiar.mend(2 * tier);
    return true;
  },
};
/** What a fighter's special blow does besides hurting. `damage` is what it did. */
const BLOWS = {
  bloodrager(target, damage, tier) {
    const { DEFENCE } = Common.core.Skill;
    if (damage > 0) target.setCurrentLevels(DEFENCE, Math.max(0, target.getCurrentLevel(DEFENCE) - Math.max(1, Math.floor((damage * tier) / 2))));
  },
  stormbringer(target, damage, tier, npc) { Common.core.CombatFactory.freezeTicks(target, 8, null, npc); },
  deathslinger(target, damage, tier) { if (damage > 0) Common.core.CombatFactory.poisonEntity(target, 1 + tier); },
};

const REACH = 7, shots = {};
const shooting = (style) => shots[style] ??= Object.assign(Object.create(Common.styleOf(style)), { attackDistance: () => REACH });

const familiars = new Map();
const familiarOf = (player) => familiars.get(player) ?? null;

/** One that is out. `floor` is where it lives: the world outside has a stand-in with the same few answers. */
class Familiar {
  constructor(player, floor, name, tier, kind = KINDS[name], lasts = LASTS) {
    Object.assign(this, { player, floor, name, tier, kind, left: lasts, energy: ENERGY, ready: 0, ticks: 0, struck: 0, target: null, armed: false, pack: [], gone: false });
    this.room = this.kind.packs?.(tier) ?? 0;
    this.npc = this.arrive();
  }
  get title() { return this.npc.getDefinition().getName().toLowerCase(); }

  /** Its number as a monster. */
  monster() { return this.kind.first + 2 * this.tier; }
  isHere() { return !this.floor.ended && floorOf(this.player) === this.floor; }
  arrive() {
    const { player, floor } = this, at = this.beside();
    const npc = Common.api.spawnNpc({ id: Things.npc(this.monster()), x: at.getX(), y: at.getY(), z: at.getZ(), wanderRadius: 0 });
    npc.__skipDefaultRespawn = true;
    npc.dungeonFamiliar = this;
    npc.setOwner(player);
    npc.setPet(true);
    npc.setFlag(Common.core.NPC.WALK_THROUGH_ENTITIES_FLAG);
    npc.setUntargetable(true);
    floor.area.add(npc);
    npc.setFollowing(player);
    Common.later(1, () => { if (!this.gone) Common.animate(npc, this.kind.rises); });
    return npc;
  }
  /** A free tile next to the owner. */
  beside() {
    const room = this.floor.roomOf(this.player);
    return room ? this.floor.randomTile(room, 1, { near: this.player.getLocation(), within: 1 }) : this.player.getLocation().clone();
  }
  call() {
    this.rest();
    this.npc.moveTo(this.beside());
    this.npc.setFollowing(this.player);
    Common.animate(this.npc, this.kind.rises);
  }
  /** Moves for one of its powers: itself, and what shows on its owner and on it. */
  act(anim, onOwner, onSelf = 0) {
    Common.animate(this.npc, anim);
    Common.show(this.npc, onSelf);
    Common.later(1, () => Common.show(this.player, onOwner));
  }
  mend(amount) {
    const before = this.player.getHitpoints();
    this.player.heal(amount);
    const deeds = this.floor.deeds.get(this.player);
    if (deeds) deeds.healed += Math.max(0, this.player.getHitpoints() - before);
  }

  // ---- every tick ----

  /** Answers false once it is gone. */
  tick() {
    const { player, floor, npc } = this;
    if (this.gone) return false;
    if (!this.isHere()) { this.dismiss({ quietly: true }); return false; }
    this.ticks++;
    if (--this.left <= 0) { Common.message(player, `Your ${this.title} has gone.`); this.dismiss({ quietly: true }); return false; }
    if (this.left === 100 || this.left === 50) Common.message(player, `<col=ff0000>You have ${this.left === 100 ? "1 minute" : "30 seconds"} before your familiar vanishes.</col>`);
    if (this.ticks % DRAIN_EVERY === 0) player.getSkillManager().decreaseCurrentLevel(Common.skill("SUMMONING"), 1, 0);
    if (this.ticks % REFILL_EVERY === 0) this.energy = Math.min(ENERGY, this.energy + REFILL);
    this.habits();
    if (!npc.isRegistered() || player.getHitpoints() <= 0) return true;
    if (!floor.sameRoom(npc, player) || Common.gapBetween(npc, player) > FAR) { this.call(); return true; }
    if (this.kind.fights) this.fight();
    else if (npc.getFollowing() !== player) npc.setFollowing(player);
    return true;
  }

  /** What it does by itself now and then. */
  habits() {
    const { player, ticks } = this;
    if (this.name === "hoardstalker" && ticks % FORAGE_EVERY === 0) this.forage();
    if (this.name === "skinweaver" && ticks % MEND_EVERY === 0 && player.getHitpoints() < Common.fullHealth(player)) { this.act(13678, 2443, 2445); this.mend(1 + this.tier); }
  }

  /** Whether it can go for a monster: one in its owner's room that may be fought. */
  mayFight(target) {
    return !!target?.isNpc?.() && !target.dungeonFamiliar && target.isRegistered() && target.getHitpoints() > 0 && !target.isUntargetable?.()
      && target.getDefinition().isAttackable?.() !== false && this.floor.sameRoom(target, this.player);
  }
  /** What its owner fights, or now and then whatever fights its owner. */
  choose() {
    const theirs = this.player.getCombat().getTarget?.();
    if (this.mayFight(theirs)) return theirs;
    if (this.mayFight(this.target)) return this.target;
    if (!Common.oneIn(ASSIST)) return null;
    return this.floor.npcsIn(this.floor.roomOf(this.player)).find((one) => this.mayFight(one) && one.getCombat().getTarget?.() === this.player) ?? null;
  }
  rest() {
    if (!this.target) return;
    this.target = null;
    this.npc.getMovementQueue().reset();
    this.npc.setMobileInteraction(null);
  }
  /** Whether it can hit a target from where it stands: walls count. */
  reaches(target) {
    const { CombatRange, PathFinder } = Common.core;
    if (Common.gapBetween(this.npc, target) === 0) return false;
    return this.kind.style === "melee" ? PathFinder.reachedEntity(this.npc, target) : CombatRange.canReach(this.npc, shooting(this.kind.style), target);
  }
  fight() {
    const { npc } = this, target = this.choose();
    if (!target) { this.rest(); if (npc.getFollowing() !== this.player) npc.setFollowing(this.player); return; }
    if (npc.getFollowing()) { npc.setFollowing(null); npc.getMovementQueue().reset(); }
    if (this.target !== target) { this.target = target; npc.setFlag("interaction:keep"); npc.setMobileInteraction(target); }
    if (!this.reaches(target)) { Common.core.PathFinder.calculateSmartPursuit(npc, target); return; }
    npc.getMovementQueue().reset();
    if (this.ticks - this.struck < SPEED) return;
    this.struck = this.ticks;
    this.strike(target);
  }

  /** One blow. With a scroll ready it is likelier to land, hits harder and does what the scroll says. */
  strike(target) {
    const { name, tier, kind } = this, special = this.armed;
    this.armed = false;
    this.blow(target, { looks: special ? kind.special : kind.fights, by: special ? 1 + 0.05 * (tier + 1) : 1, sure: special, after: special && ((damage) => BLOWS[name](target, damage, tier + 1, this.npc)) });
  }
  /** `looks`: [animation, starts, flies, lands]. `by` multiplies the damage, and a `sure` one gets a second try. */
  blow(target, { looks: [anim, starts, flies, lands], style = this.kind.style, by = 1, sure = false, after }) {
    const { npc, player } = this;
    Common.animate(npc, anim);
    Common.show(npc, starts);
    const { PendingHit, HitDamage, HitMask } = Common.core;
    const wait = flies > 0 ? Common.shoot(npc, target, { style, flies, lands, height: 41, end: 16, delay: 41, landsHigh: 50 }).getDelay() : 1;
    if (!(flies > 0)) Common.later(1, () => Common.show(target, lands));
    const roll = () => new PendingHit(npc, target, Common.styleOf(style), { delay: wait, damageMultiplier: by, handleAfterHitEffects: false });
    let hit = roll();
    if (sure && !hit.isAccurate()) hit = roll();
    Common.later(Math.max(1, wait), () => {
      if (this.gone || !target.isRegistered() || target.getHitpoints() <= 0 || target.isUntargetable?.() || player.getHitpoints() <= 0) return;
      const damage = Math.min(hit.getTotalDamage(), target.getHitpoints());
      // Its owner gets the credit, or the monster would count as nobody's kill.
      target.getCombat().getHitQueue().addPendingDamage([new HitDamage(damage, HitMask.RED).setSource(player).setOrigin("familiar").onApplied((done) => target.getCombat().addDamage(player, done))]);
      const deeds = this.floor.deeds.get(player);
      if (deeds) deeds.damage += damage;
      after?.(damage);
    });
  }

  // ---- scrolls ----

  cast() {
    const { player, tier } = this, scroll = this.kind.scroll + tier;
    if (!Work.has(player, scroll)) return Common.message(player, `You need a ${this.kind.power.toLowerCase()} scroll of this familiar's own tier.`);
    if (this.energy < CAST) return Common.message(player, "Your familiar is too tired for that. It gets its strength back in a little while.");
    if (this.armed) return Common.message(player, "Your familiar is already getting ready for it.");
    if (this.ticks < this.ready) return;
    if (this.kind.fights) {
      if (!this.target && !this.mayFight(player.getCombat().getTarget?.())) return Common.message(player, "Your familiar isn't fighting anything.");
      this.armed = true;
    } else if (!POWERS[this.name](this, player, tier + 1)) return;
    Work.move(player, 7660);
    Common.show(player, 1316);
    Work.take(player, scroll);
    this.energy -= CAST;
    this.ready = this.ticks + CAST_AGAIN;
  }

  // ---- its pack ----

  forage() {
    if (this.pack.length >= this.room || !Common.oneIn(FORAGE_ONE_IN)) return;
    this.pack.push({ id: Things.item(Common.pick(FORAGE)(this.tier)), amount: 1 });
    this.changed();
  }
  /** Why something can't go in, or nothing. */
  refuses(id) {
    const old = Things.oldItem(id);
    if ([Goods.KINSHIP, Goods.GATESTONE, Goods.GROUP_GATESTONE].includes(old)) return "You need to keep that on you.";
    return require("./Binding.Dungeoneering").isBound(old) ? "That is bound to you, so your familiar can't carry it." : null;
  }
  /** Puts up to `most` of one item from its owner's pack into its own. */
  store(id, most = 1) {
    const { player } = this, inventory = player.getInventory();
    if (!this.kind.stores) return;
    const why = this.refuses(id);
    if (why) return Common.message(player, why);
    const stacks = Common.core.ItemDefinition.forId(id).isStackable();
    const amount = Math.min(most, inventory.getAmount(id));
    if (amount < 1) return;
    const pile = stacks && this.pack.find((one) => one.id === id);
    const fits = pile ? amount : stacks ? (this.pack.length < this.room ? amount : 0) : Math.min(amount, this.room - this.pack.length);
    if (!fits) return Common.message(player, "Your familiar can't carry any more.");
    inventory.delete(id, fits);
    if (pile) pile.amount += fits;
    else if (stacks) this.pack.push({ id, amount: fits });
    else for (let i = 0; i < fits; i++) this.pack.push({ id, amount: 1 });
    this.changed();
  }
  /** Gives back one place of its pack, or everything like it. */
  giveBack(slot, all = false) {
    const wanted = this.pack[slot];
    if (!wanted) return;
    const inventory = this.player.getInventory();
    for (let i = this.pack.length - 1; i >= 0; i--) {
      const one = this.pack[i];
      if (all ? one.id !== wanted.id : i !== slot) continue;
      const stacks = Common.core.ItemDefinition.forId(one.id).isStackable();
      if (!inventory.getFreeSlots() && !(stacks && inventory.contains(one.id))) { Common.message(this.player, "Your pack is full."); break; }
      inventory.addItem(new Common.core.Item(one.id, one.amount));
      this.pack.splice(i, 1);
    }
    this.changed();
  }
  changed() { if (panel?.isOpen(this.player)) draw(this.player); }

  spill({ id, amount }) { this.floor.drop(Things.oldItem(id), amount, this.floor.roomOf(this.npc) ? this.npc.getLocation() : this.player.getLocation()); }
  dismiss({ quietly = false } = {}) {
    if (this.gone) return;
    this.gone = true;
    familiars.delete(this.player);
    panel?.close(this.player);
    const { floor, npc } = this;
    if (!floor.ended && !floor.area.isDestroyed()) {
      for (const one of this.pack) this.spill(one);
      if (this.pack.length && !quietly) Common.message(this.player, "Your familiar drops what it was carrying.");
    }
    this.leaves?.();
    // It may have followed its owner out already, so clearing the floor wouldn't find it.
    npc.setFollowing(null);
    npc.getPrivateArea?.()?.detach?.(npc);
    Common.api.removeNpc(npc);
  }
}

// ---- summoning ----

/** Sets a new familiar going. */
function bring(familiar) {
  familiars.set(familiar.player, familiar);
  Common.everyTick(() => familiar.tick());
  return familiar;
}
function summon(player, floor, pouch) {
  const found = BY_POUCH.get(pouch);
  if (!found) return false;
  const { name, tier } = found, here = familiarOf(player);
  const level = levelFor(name, tier), skill = Common.skill("SUMMONING");
  if (Common.level(player, "SUMMONING") < level) { Common.message(player, `You need a Summoning level of ${level} to summon this familiar.`); return true; }
  if (Common.levelNow(player, "SUMMONING") < 1) { Common.message(player, "You have no summoning points left. Touch an obelisk to get them back."); return true; }
  if (here && (here.name !== name || here.tier !== tier)) { Common.message(player, "You already have a familiar."); return true; }
  if (here && here.left > RENEW_FROM) { Common.message(player, "Your familiar has plenty of time left."); return true; }
  Work.stop(player);
  Work.take(player, pouch);
  player.getSkillManager().decreaseCurrentLevel(skill, 1, 0);
  Work.earn(player, "SUMMONING", summonXp(name, tier));
  if (here) { here.left = LASTS; Common.message(player, "Your familiar will stay a while longer."); return true; }
  const familiar = bring(new Familiar(player, floor, name, tier));
  Common.message(player, `You summon a ${familiar.title}.`);
  return true;
}
/** A click on a scroll in the pack. */
function read(player, scroll) {
  const found = BY_SCROLL.get(scroll);
  if (!found) return false;
  const familiar = familiarOf(player);
  if (!familiar) Common.message(player, `You need a ${found.name} to use this on.`);
  else if (familiar.name !== found.name || familiar.tier !== found.tier) Common.message(player, "This scroll is for another familiar.");
  else familiar.cast();
  return true;
}

function click(player, npc, option) {
  const familiar = npc.dungeonFamiliar;
  if (familiar.player !== player) { Common.message(player, "This isn't your familiar."); return true; }
  if (option === "Store" || option === "Take") { open(player); return true; }
  talk(player, familiar);
  return true;
}
/** Everything its owner can ask of it. */
function talk(player, familiar) {
  const minutes = Math.ceil(familiar.left / 100);
  Work.ask(player, `${Common.capital(familiar.title)}: ${minutes} minute${minutes === 1 ? "" : "s"} left, ${familiar.energy} of ${ENERGY} strength`, [
    [`Use a scroll: ${familiar.kind.power.toLowerCase()}`, () => familiar.cast()],
    ...(familiar.renew ? [["Renew it with another pouch", () => familiar.renew()]] : []),
    ...(familiar.room ? [["See what it carries", () => open(player)]] : []),
    ["Call it to me", () => familiar.call()],
    ["Send it away", () => sendAway(player, familiar)],
  ]);
}
const sendAway = (player, familiar) => Work.ask(player, "Send your familiar away for good?", [["Yes", () => familiar.dismiss()], ["No"]]);

/** What the orb by the minimap offers, in its order there. */
const ORDERS = [
  talk,
  (player, familiar) => familiar.call(),
  (player, familiar) => (familiar.room ? open(player) : Common.message(player, "Your familiar doesn't carry things.")),
  (player, familiar) => (familiar.renew ? familiar.renew() : Common.message(player, "Down here you can't renew a familiar.")),
  sendAway,
];
function order(player, number) {
  const familiar = familiarOf(player);
  if (!familiar) Common.message(player, "You don't have a familiar out.");
  else ORDERS[number - 1]?.(player, familiar);
}
/** Things handed to a familiar go in its pack. */
function hand(player, npc, item) {
  const familiar = npc.dungeonFamiliar;
  if (familiar?.player !== player) return false;
  if (!familiar.kind.stores) { Common.message(player, "Your familiar has no use for that."); return true; }
  familiar.store(item, Infinity);
  return true;
}

// ---- the window with both packs ----

const WINDOW = 30114, CELL = 38, THEIR_SLOTS = 30, OUR_SLOTS = 28;
let panel = null;
const all = (event) => event?.option === "All" || event?.opId === 2;
const build = (window) => {
  const grid = (left, columns, count, words, press) => Array.from({ length: count }, (_, i) => {
    const at = [left + (i % columns) * CELL, 62 + Math.floor(i / columns) * (CELL - 4), 36, 32];
    window.presses.set(window.box(at, { mouseOverColor: LIT, actions: [words, "All"], flags: 6 }), (player, event) => press(player, i, all(event)));
    window.rim(at);
    return window.icon(at, undefined, true);
  });
  const title = window.text([18, 36, 230, 20], "", { textColor: GOLD });
  const own = window.text([276, 36, 150, 20], "Your pack", { textColor: GOLD });
  const theirs = grid(18, 6, THEIR_SLOTS, "Take", (player, i, every) => familiarOf(player)?.giveBack(i, every));
  const ours = grid(276, 5, OUR_SLOTS, "Store", (player, i, every) => { const item = player.getInventory().getItems()[i]; if (item?.getId() > 0) familiarOf(player)?.store(item.getId(), every ? Infinity : 1); });
  window.button([18, 266, 110, 28], "Take everything", (player) => { const familiar = familiarOf(player); for (let i = (familiar?.pack.length ?? 0) - 1; i >= 0; i--) familiar.giveBack(i); }, "Take");
  const storeAll = window.button([276, 266, 110, 28], "Store everything", (player) => {
    const familiar = familiarOf(player);
    if (familiar) for (const id of new Set(player.getInventory().getValidItems().map((item) => item.getId()))) if (!familiar.refuses(id) && familiar.pack.length < familiar.room) familiar.store(id, Infinity);
  }, "Store");
  const note = window.text([138, 266, 130, 28], "", { fontId: 494, textColor: DIM });
  return { title, own, theirs, ours, storeAll, note };
};
function open(player) {
  if (!familiarOf(player)?.room) return;
  panel.open(player);
  draw(player);
}
function draw(player) {
  const familiar = familiarOf(player), { title, theirs, ours, note } = panel.parts, out = player.getPacketSender();
  panel.say(player, title, `${Common.capital(familiar.title)}: ${familiar.pack.length} of ${familiar.room}`).say(player, note, familiar.kind.stores ? "" : "It finds things as you go.");
  theirs.forEach((icon, i) => { const one = familiar.pack[i]; panel.show(player, icon, !!one); if (one) out.sendItemOnInterface(icon, one.id, 0, one.amount); });
  const mine = player.getInventory().getItems();
  ours.forEach((icon, i) => { const one = mine[i], here = one?.getId() > 0; panel.show(player, icon, here); if (here) out.sendItemOnInterface(icon, one.getId(), 0, one.getAmount()); });
}

/** Tells the server how strong each is. They are never the one attacked. */
function prepare() {
  const { describe } = require("./Fighting.Dungeoneering");
  for (const kind of Object.values(KINDS)) for (const tier of Recipes.TIERS) {
    describe(kind.first + 2 * tier, { style: kind.style, anims: [kind.fights?.[0] ?? 13617, ...kind.guards], level: Math.round(skillOf(tier) / 0.9), health: 19 + tier * 9, most: mostDamage(tier), aggressive: false, range: kind.style === "melee" ? 1 : REACH });
  }
}
function attach(api) {
  panel = new Panel(WINDOW, "Familiar", build, "black");
  panel.register(api);
}
const leave = (player) => familiarOf(player)?.dismiss({ quietly: true });

module.exports = { KINDS, BY_POUCH, BY_SCROLL, POWERS, BLOWS, Familiar, familiarOf, bring, talk, order, ORDERS, summon, read, click, hand, open, leave, prepare, attach, levelFor, summonXp, mostDamage };
