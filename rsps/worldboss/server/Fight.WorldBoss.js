/** What the fights of all world bosses share: health that grows with every helper, who did how much, and when he does what. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Board = require("./Board.WorldBoss");

/** Their health with one player, and what each further one who hurts them adds. */
const HEALTH = { one: 5000, each: 2500, most: 50_000 }, LEVEL = 1250;
/** They attack every so many ticks, with one of their great attacks after so many plain ones, and leave after so many ticks. */
const PACE = 6, PLAIN = 3, STAYS = 2000;

const same = (a, b) => a[0] === b[0] && a[1] === b[1];
/** Lights only on some of the tiles, spread evenly: enough to see where it is. */
const some = (tiles, one) => tiles.filter(([x, y]) => (x + y * 2) % one === 0);
/** In any order, but not `last` first. */
function shuffled(list, last) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Common.below(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  if (out[0] === last && out.length > 1) out.push(out.shift());
  return out;
}
/** `Common.animate` is for the movements of 2010, whose numbers it changes into the ones they have here. */
const animate = (npc, id) => npc.performAnimation(new Common.core.Animation(id));
/** Fire at somebody, wherever they go: `flies` on the way, and `lands` as it hits. */
function fling(npc, player, { flies, lands, delay, pace, from, to, style = "magic" }) {
  const { Projectile, PendingHit, Graphic, CombatFactory } = Common.core, arrives = delay + pace * Math.max(1, Common.gapBetween(npc, player)) + 10;
  new Projectile(Projectile.centreOf ? Projectile.centreOf(npc) : npc.getLocation(), player.getLocation(), player, flies, delay, arrives, from, to, null).sendProjectile();
  player.performGraphicInSlot(1, Graphic.delayed(lands, arrives, 0));
  CombatFactory.addPendingHit(new PendingHit(npc, player, Common.styleOf(style), Projectile.ticksToLand(arrives)));
}

/** Where one fights: `place` says how wide he is, where the middle is and where one can walk (Place.WorldBoss.js). Its tiles are counted from the corner of its map square. */
function arena({ ZONE, MIDDLE, SIZE, world, walkable }) {
  const base = world([0, 0]), floor = [];
  // Every tile one can stand on, outside of him.
  for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) if (walkable(x, y) && Math.max(Math.abs(x - MIDDLE[0]), Math.abs(y - MIDDLE[1])) > (SIZE - 1) / 2) floor.push([x, y]);
  return {
    floor,
    placeOf: (player) => { const at = player.getLocation(); return [at.getX() - base[0], at.getY() - base[1]]; },
    inside: (player) => { const at = player.getLocation(); return at.getZ() === 0 && at.getX() >= ZONE.minX && at.getX() <= ZONE.maxX && at.getY() >= ZONE.minY && at.getY() <= ZONE.maxY; },
    tile: (at) => new Common.core.Location(...world(at), 0),
  };
}

/** One fight. Each boss's own has a method for each name in `great`. */
class Fight {
  /**
   * `boss`: one of Rules.WorldBoss.js. `place` as for `arena`, with his number `NPC`. `blows`: his plain attacks, `{ close: { anim, reach }, far }`, where `far` is
   * what `fling` wants, with an `anim`. `ended(fight, beaten)` once he is dead or has gone.
   */
  constructor({ boss, place, arena: ground, great, blows, comes, says }, { ended, players = () => [...Common.core.World.getPlayers()] }) {
    Object.assign(this, { boss, place, ground, great, blows, ended, all: players, ticks: 0, plain: 0, next: PACE * 2, busy: false, over: false, damage: new Map(), names: new Map(), order: [] });
    const { NPC, SIZE, MIDDLE, world } = place, half = (SIZE - 1) / 2, [x, y] = world([MIDDLE[0] - half, MIDDLE[1] - half]);
    const npc = this.npc = Common.api.spawnNpc({ id: NPC, x, y, z: 0, wanderRadius: 0 });
    npc.worldBoss = this;
    npc.setScriptedMovement(true);
    npc.setMultiCombat(true);
    npc.setMaxHitpoints(HEALTH.one).setHitpoints(HEALTH.one);
    animate(npc, comes);
    this.say(says);
    for (const player of this.here()) this.board(player);
    Common.everyTick(() => { this.tick(); return !this.over; });
  }
  here() { return this.all().filter((player) => player?.isRegistered?.() && this.ground.inside(player)); }
  alive() { return this.here().filter((player) => player.getHitpoints() > 0); }
  say(text) { this.npc.forceChat(text); }
  tell(text) { for (const player of this.here()) player.sendMessage(`<col=${this.boss.colour}>${text}</col>`); }
  get going() { return !this.over && this.npc.getHitpoints() > 0; }
  /** How much of his health is left, from 1 to 0. */
  get left() { return this.npc.getHitpoints() / this.npc.getMaxHitpoints(); }
  /** Ticks between his attacks, and how many plain ones come before a great one: fewer once he is below half. */
  get pace() { return PACE; }
  get plains() { return this.left < 0.5 ? PLAIN - 1 : PLAIN; }

  /** The number of the monster he looks like now. */
  get looks() { return this.place.NPC; }
  /** His health and the best five, on everybody's screen. */
  board(player) { Board.show(player, { npc: this.looks, name: this.boss.name, now: this.npc.getHitpoints(), most: this.npc.getMaxHitpoints(), damage: this.damage, called: (name) => this.names.get(name) ?? name }); }

  /** `player` hurt him. Each new helper makes him stronger. */
  hurtBy(player, amount) {
    const name = player.getUsername();
    if (!this.damage.has(name) && this.damage.size) this.grow();
    this.names.set(name, player.getDisplayName());
    this.damage.set(name, (this.damage.get(name) ?? 0) + amount);
  }
  grow() {
    const { npc } = this, more = Math.min(HEALTH.each, HEALTH.most - npc.getMaxHitpoints());
    if (more <= 0 || npc.getHitpoints() <= 0) return;
    npc.setMaxHitpoints(npc.getMaxHitpoints() + more).setHitpoints(npc.getHitpoints() + more);
  }

  tick() {
    if (!this.going) return;
    this.ticks++;
    for (const player of this.here()) this.board(player);
    if (this.ticks >= STAYS && !this.busy) return this.go();
    if (this.busy || this.ticks < this.next) return;
    const targets = this.alive();
    if (!targets.length || this.first?.()) return;
    this.next = this.ticks + this.pace;
    if (this.plain < this.plains) { this.plain++; this.strike(targets); return; }
    this.plain = 0;
    if (!this.order.length) this.order = shuffled(this.great, this.last);
    this.last = this.order.shift();
    this[this.last](targets);
  }
  /** Runs `action` in so many ticks, unless the fight is over by then. */
  after(ticks, action) { Common.later(ticks, () => { if (this.going) action(); }); }
  /** Nothing else happens for so many ticks. */
  hold(ticks) { this.busy = true; this.after(ticks, () => { this.busy = false; this.next = this.ticks + 3; }); }
  mark(tiles, id, height = 0) {
    const { Graphic } = Common.core, light = Graphic.atHeight(id, height), places = tiles.map(this.ground.tile);
    for (const player of this.here()) for (const at of places) player.getPacketSender().sendGraphic(light, at);
  }
  /** Hurts everybody who stands where `on(place)` says. */
  burn(on, [least, most], words) {
    for (const player of this.alive()) {
      if (!on(this.ground.placeOf(player))) continue;
      Common.hurt(player, Common.between(least, most));
      if (words) player.sendMessage(words);
    }
  }
  /** A blow for one who stands close, and fire for some of the others. Prayers help against both. */
  strike(targets) {
    const { npc, blows: { close, far } } = this, { CombatFactory, PendingHit } = Common.core;
    const near = targets.filter((player) => Common.gapBetween(npc, player) <= close.reach), others = targets.filter((player) => !near.includes(player));
    const struck = near.length && (!others.length || Math.random() < 0.6) ? Common.pick(near) : null;
    if (struck) {
      this.face(struck);
      animate(npc, close.anim);
      CombatFactory.addPendingHit(new PendingHit(npc, struck, Common.styleOf("melee"), 1));
      return;
    }
    const chosen = shuffled(targets).slice(0, Math.min(8, Math.ceil(targets.length / 3)));
    this.face(chosen[0]);
    animate(npc, far.anim);
    for (const player of chosen) fling(npc, player, far);
  }
  face(player) { this.npc.setPositionToFace(player.getLocation()); }

  /** Nobody beat him in time. */
  go() {
    if (this.leaves) this.say(this.leaves);
    this.end(false);
    Common.api.removeNpc(this.npc);
  }
  beaten() { this.end(true); }
  end(beaten) {
    if (this.over) return;
    this.over = true;
    this.closing?.();
    for (const player of this.here()) Board.hide(player);
    this.ended(this, beaten);
  }
}

/** What every world boss is to the game: `more` is his own, such as his hardest hit, and how he hits and dies. */
function define(api, npc, more) {
  const { NpcDefinition, CombatType } = api.core, skill = 330, armour = 80;
  api.onServerStartup(() => Object.assign(NpcDefinition.forId(npc), {
    hitpoints: HEALTH.one, attackSpeed: PACE, aggressive: false, attackable: true, slayerLevel: 0, defenceAnim: -1,
    attackType: CombatType.MELEE, attackRange: 15, stats: [skill, skill, 160, skill, skill, ...Array(10).fill(armour)], combatFollowDistance: 40, respawn: -1, combatLevel: LEVEL, immunePoison: true, immuneVenom: true, ...more,
  }));
}
function attach(api) {
  api.onNpcDeath(({ npc }) => npc?.worldBoss?.beaten());
  api.onPlayerDealtDamage(({ player, target, hit }) => {
    const amount = Number(hit?.getTotalDamage?.() ?? 0);
    if (target?.worldBoss?.going && amount > 0) target.worldBoss.hurtBy(player, amount);
  });
}

module.exports = { Fight, arena, define, attach, animate, fling, some, same, shuffled, HEALTH, PACE, STAYS };
