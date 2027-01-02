/**
 * Familiars out in the world. They are the dungeons' own (Familiars.Dungeoneering), with the whole
 * world where a dungeon floor would be, a creature's own row for what it is, and more to their scrolls.
 */
const dungeons = require("./Dungeons.Summoning");
const Common = dungeons("Common"), Work = dungeons("Work"), Familiars = dungeons("Familiars"), { floorOf } = dungeons("Floor"), { describe } = dungeons("Fighting");
const Things = require("./Things.Summoning");
const { CREATURES, BY_POUCH, BY_SCROLL } = require("./Creatures.Summoning");
const { POWERS, FINDS, MENDS, looksOf } = require("./Powers.Summoning");

/** What is kept of somebody's familiar in their save: { pouch, left, energy, pack }. */
const KEPT = "summoning2010:out";
const TICKS_A_MINUTE = 100, RENEW_FROM = 200, FINDER_ROOM = 30, SPILL_LASTS = 3000, AREA_REACH = 3, NEAR = 15;
const SAVE_EVERY = 10, SETTLES = 5;

/** The world, answering what a familiar asks of the floor it is on. */
class World {
  constructor(player) {
    this.player = player;
    this.deeds = new Map();
    this.area = {
      add: (npc) => player.getPrivateArea()?.add(npc),
      isDestroyed: () => false,
      getPlayers: () => [player, ...player.getLocalPlayers()],
    };
  }
  get ended() { return false; }
  roomOf() { return this; }
  sameRoom(a, b) {
    const from = a.getLocation(), to = b.getLocation();
    return from.getZ() === to.getZ() && (a.getPrivateArea() ?? null) === (b.getPrivateArea() ?? null) && Common.gapBetween(a, b) <= NEAR;
  }
  /** A tile next to somewhere that can be walked to from there, or that very tile. */
  randomTile(room, size, { near }) {
    const { RegionManager, Location } = Common.core, area = this.player.getPrivateArea() ?? null, open = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if (!dx && !dy) continue;
      const to = new Location(near.getX() + dx, near.getY() + dy, near.getZ());
      if (!RegionManager.blocked(to, area) && RegionManager.canMovestart(near, to, 1, 1, area)) open.push(to);
    }
    return open.length ? Common.pick(open) : near.clone();
  }
  npcsIn() { return this.player.getLocalNpcs(); }
}

/** What a creature is to the shared code. */
const kinds = new Map();
function kindOf(creature) {
  if (!kinds.has(creature)) {
    const { fights, room, scroll, power, rises } = creature, finds = FINDS[creature.name];
    kinds.set(creature, {
      creature, rises, power, scroll, stores: room > 0 && !finds, packs: () => room || (finds ? FINDER_ROOM : 0),
      style: fights?.style, fights: fights && [fights.anims[0], fights.starts, fights.flies, 0],
    });
  }
  return kinds.get(creature);
}

class Follower extends Familiars.Familiar {
  constructor(player, creature, kept) {
    super(player, new World(player), creature.name, 0, kindOf(creature), creature.minutes * TICKS_A_MINUTE);
    if (kept) Object.assign(this, { left: kept.left, energy: kept.energy, pack: kept.pack.map(({ id, amount }) => ({ id, amount })) });
    this.keep();
  }
  get creature() { return this.kind.creature; }
  get powers() { return POWERS[this.kind.power]; }
  monster() { return this.creature.npc; }
  isHere() { return !floorOf(this.player) && this.player.isRegistered(); }
  arrive() {
    this.since = this.ticks ?? 0;
    this.place = this.player.getPrivateArea() ?? null;
    return super.arrive();
  }
  /** Writes down what is out, so it is there again at the next login. */
  keep() {
    this.player.setAttribute(KEPT, { pouch: this.creature.pouch, left: this.left, energy: this.energy, pack: this.pack.map(({ id, amount }) => ({ id, amount })) });
  }
  changed() { this.keep(); super.changed(); }

  tick() {
    if (this.gone) return false;
    if (!this.isHere()) { this.hide(); return false; }
    // Going in or out of a place of its owner's own, or that place closing, takes a new body.
    if ((this.player.getPrivateArea() ?? null) !== this.place || (!this.npc.isRegistered() && this.ticks - this.since > SETTLES)) this.reappear();
    if (this.ticks % SAVE_EVERY === 0) this.keep();
    return super.tick();
  }
  removeBody() {
    this.npc.setFollowing(null);
    this.npc.getPrivateArea?.()?.detach?.(this.npc);
    if (this.npc.isRegistered()) Common.api.removeNpc(this.npc);
  }
  reappear() {
    this.removeBody();
    this.target = null;
    this.npc = this.arrive();
  }
  /** Out of sight, with all it carries, until its owner is back in the world. */
  hide() {
    this.keep();
    this.hidden = true;
    this.pack = [];
    this.dismiss({ quietly: true });
    const { player } = this;
    Common.everyTick(() => {
      if (!player.isRegistered()) return false;
      if (floorOf(player)) return true;
      comeBack(player);
      return false;
    });
  }
  /** Gone for good, unless it only went out of sight. */
  dismiss(how) {
    if (this.gone) return;
    super.dismiss(how);
    if (!this.hidden) this.player.setAttribute(KEPT, null);
  }
  leaveSoon() { this.leaving ??= Common.later(2, () => this.dismiss()) ?? true; }
  spill({ id, amount }) {
    const { ItemOnGroundManager, Item } = Common.core, stacks = Common.core.ItemDefinition.forId(id).isStackable(), at = this.player.getLocation().clone();
    for (let left = stacks ? 1 : amount; left > 0; left--) ItemOnGroundManager.registerLocation(this.player, new Item(id, stacks ? amount : 1), at, this.player.getPrivateArea(), { despawnDelay: SPILL_LASTS });
  }

  habits() {
    const { player, ticks, name, creature } = this, finds = FINDS[name], mends = MENDS[name];
    if (finds && ticks % TICKS_A_MINUTE === 0 && this.pack.length < this.room && Common.oneIn(finds[0])) {
      this.pack.push({ id: Things.item(finds[1]()), amount: 1 });
      Common.message(player, `Your ${creature.name} found something.`);
      this.changed();
    }
    if (mends && ticks % mends[0] === 0 && player.getHitpoints() < Common.fullHealth(player)) {
      Common.animate(this.npc, mends[2]);
      Common.show(player, 1507);
      this.mend(mends[1](player));
    }
  }

  refuses(id) {
    // Places of one's own lend things, take things or keep them out.
    if (this.player.getPrivateArea()) return "Your familiar can't take anything here.";
    return Things.isSummoning(id) || Common.core.ItemDefinition.forId(id).isTradeable() ? null : "Your familiar can't carry that for you.";
  }
  /** It only remembers what things are and how many, so an upgrade would be gone. */
  store(id, most) {
    if (this.player.getInventory().getItems().some((item) => item?.getId() === id && item.getMetaValue?.("upgrade2010:level"))) return Common.message(this.player, "Your familiar can't carry upgraded items.");
    super.store(id, most);
  }
  giveBack(slot, all) {
    if (this.player.getPrivateArea()) return Common.message(this.player, "Your familiar can't give you anything here.");
    super.giveBack(slot, all);
  }

  // ---- its power ----

  hasScroll() { return Things.count(this.player, this.kind.scroll) > 0; }
  /** Takes a scroll and some strength for using its power. Answers false when there isn't enough of either. */
  pay() {
    const { player, powers } = this;
    if (this.gone || !this.hasScroll() || this.energy < powers.cost) return false;
    Things.take(player, this.kind.scroll);
    this.energy -= powers.cost;
    this.ready = this.ticks + 4;
    Common.xp(player, "SUMMONING", powers.xp);
    Work.move(player, 7660);
    Common.show(player, 1316);
    this.keep();
    return true;
  }
  cast() {
    const { player, powers } = this;
    if (this.gone) return;
    if (!this.hasScroll()) return Common.message(player, `You need ${Work.an(Things.nameOf(this.kind.scroll).toLowerCase())} for this.`);
    if (this.energy < powers.cost) return Common.message(player, "Your familiar is too tired for that. It gets its strength back in a little while.");
    if (this.armed) return Common.message(player, "Your familiar is already getting ready for it.");
    if (this.ticks < this.ready) return;
    if (powers.style) {
      if (!this.target && !this.mayFight(player.getCombat().getTarget?.())) return Common.message(player, "Your familiar isn't fighting anything.");
      if (this.pay()) this.armed = true;
      return;
    }
    if (powers.use(this, player) === false || !this.pay()) return;
    const [anim, starts] = looksOf(this.name, this.kind.power);
    this.act(anim, 0, starts);
  }
  strike(target) {
    const { powers, creature } = this;
    if (!this.armed) return this.blow(target, { looks: this.kind.fights });
    this.armed = false;
    const looks = looksOf(this.name, this.kind.power), by = powers.most / creature.fights.most;
    const land = (one, first) => this.blow(one, { looks: first ? looks : [looks[0], 0, looks[2], looks[3]], style: powers.style, by, sure: true, after: powers.after && ((damage) => powers.after(this, one, damage)) });
    land(target, true);
    for (let more = 1; more < (powers.hits ?? 1); more++) land(target, false);
    for (const other of this.around(target).slice(0, (powers.area ?? 1) - 1)) land(other, false);
  }
  /** Others near its target, where the game lets several fight at once. */
  around(target) {
    if (!Common.core.AreaManager.inMulti(target)) return [];
    return this.floor.npcsIn().filter((one) => one !== target && this.mayFight(one) && Common.gapBetween(one, target) <= AREA_REACH);
  }

  /** Has it stay for its whole time again, for another pouch of its kind. */
  renew() {
    const { player, creature } = this;
    if (this.left > RENEW_FROM) return Common.message(player, "You can renew it in its last two minutes.");
    if (!Things.count(player, creature.pouch)) return Common.message(player, `You need another ${creature.name} pouch.`);
    if (!spend(player, creature)) return;
    this.left = creature.minutes * TICKS_A_MINUTE;
    this.keep();
    Common.message(player, "Your familiar will stay a while longer.");
  }
  /** What a unicorn does for its owner when asked. */
  curePoison() {
    const { player } = this;
    if (!Things.poisoned(player)) return Common.message(player, "You aren't poisoned.");
    if (Common.levelNow(player, "SUMMONING") < CURE_COST) return Common.message(player, `You need ${CURE_COST} summoning points for this.`);
    player.getSkillManager().decreaseCurrentLevel(Common.skill("SUMMONING"), CURE_COST, 0);
    this.act(8267, 1300, 1356);
    Things.cure(player);
    Common.message(player, "Your unicorn cures you.");
  }
}
const CURE_COST = 2;

/** Takes a pouch and the points for summoning what is in it. */
function spend(player, creature) {
  if (Common.level(player, "SUMMONING") < creature.level) { Common.message(player, `You need a Summoning level of ${creature.level} to summon this familiar.`); return false; }
  if (Common.levelNow(player, "SUMMONING") < creature.cost) { Common.message(player, `You need ${creature.cost} summoning points for this. Touch an obelisk to get yours back.`); return false; }
  Things.take(player, creature.pouch);
  player.getSkillManager().decreaseCurrentLevel(Common.skill("SUMMONING"), creature.cost, 0);
  Common.xp(player, "SUMMONING", creature.xpSummoned);
  return true;
}
/** A click on a pouch. Answers whether it was one. */
function summon(player, pouch) {
  const creature = BY_POUCH.get(pouch);
  if (!creature) return false;
  const here = Familiars.familiarOf(player);
  if (here) { if (here.creature === creature) here.renew(); else Common.message(player, "You already have a familiar. Send it away first."); return true; }
  if (player.getAttribute(KEPT)) { Common.message(player, "Your familiar is on its way back to you."); return true; }
  if (!spend(player, creature)) return true;
  Work.stop(player);
  Familiars.bring(new Follower(player, creature));
  Common.did(player, "summon", { npc: creature.name });
  Common.message(player, `You summon ${Work.an(creature.name)}. It stays for ${creature.minutes} minutes.`);
  return true;
}
/** A click on a scroll. */
function read(player, scroll) {
  const owners = BY_SCROLL.get(scroll);
  if (!owners) return false;
  const here = Familiars.familiarOf(player);
  if (here && owners.includes(here.creature)) here.cast();
  else Common.message(player, owners.length > 2 ? "You need another familiar out to use this scroll." : `You need ${owners.map(({ name }) => Work.an(name)).join(" or ")} out to use this scroll.`);
  return true;
}
function click(player, npc, option) {
  const familiar = npc.dungeonFamiliar;
  if (!familiar) return false;
  if (option === "Cure" && familiar.player === player) { familiar.curePoison?.(); return true; }
  return Familiars.click(player, npc, option === "Withdraw" ? "Take" : option);
}

/** Brings back what somebody had out, once they stand in the world. */
function comeBack(player) {
  const kept = player.getAttribute(KEPT), creature = kept && BY_POUCH.get(kept.pouch);
  if (!creature || Familiars.familiarOf(player) || floorOf(player)) return;
  Familiars.bring(new Follower(player, creature, kept));
}
/** In their owner's death outside, familiars go too, and leave what they carried. Places of one's own keep to their own rules. */
function ownerDied(player) {
  const familiar = Familiars.familiarOf(player);
  if (familiar instanceof Follower && !player.getPrivateArea()) familiar.dismiss();
}

function prepare() {
  for (const { npc, fights } of CREATURES) {
    if (fights) describe(npc, { style: fights.style, anims: [fights.anims[0], fights.anims[1], fights.anims[1]], level: Math.max(1, Math.round(fights.level / 0.9)), health: Math.max(3, fights.health), most: Math.max(1, fights.most), aggressive: false, range: fights.style === "melee" ? 1 : 7 });
  }
}
function attach(api) {
  api.persistAttribute(KEPT, null);
  api.onPlayerLogin(({ player }) => Common.later(3, () => comeBack(player)));
  api.onPlayerLogout(({ player }) => { const familiar = Familiars.familiarOf(player); if (familiar instanceof Follower) familiar.hide(); });
  api.onPlayerDeath(({ player }) => ownerDied(player));
}

module.exports = { Follower, KEPT, summon, read, click, comeBack, prepare, attach };
