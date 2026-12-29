/** Solgrim's fight: he stands in the middle of the Fallen throne and turns to whoever he is after. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Place = require("./Place.WorldBoss");
const Board = require("./Board.WorldBoss");

const { MIDDLE, SOLGRIM, SOLGRIM_SIZE, EFFECTS, FLIGHT, ZONE, SKY, ECLIPSE, world, far, onRing, walkable, EDGE } = Place;
/** His health with one player, and what each further one who hurts him adds. */
const HEALTH = { one: 5000, each: 2500, most: 50_000 }, LEVEL = 1250;
/** He attacks every so many ticks, with one of his four great attacks after so many plain ones: fewer once he is below half. */
const PACE = 6, PLAIN = 3, PLAIN_ANGRY = 2, STAYS = 2000;
const CLAW = { anim: 7900, most: 38 }, BOLT = { anim: 7914, delay: 45, pace: 3, from: 190, to: 24 }, REACH = 2;
/** What his great attacks do, and how many ticks one has to get away. */
const BREATH = { warning: 5, burns: 4, wide: 2.2, first: [40, 55], after: [12, 18], anim: 7901 };
const STARS = { waves: 3, every: 3, falls: 4, from: 420, starts: 25, hits: [32, 45], more: 3 };
const TAIL = { warning: 5, reach: 8.2, hits: [40, 55], anim: 7912 };
const DARK = { warning: 8, hits: [62, 78] };

const base = world([0, 0]);
/** A player's place on the island's own map. */
const placeOf = (player) => { const at = player.getLocation(); return [at.getX() - base[0], at.getY() - base[1]]; };
const inside = (player) => { const at = player.getLocation(); return at.getZ() === 0 && at.getX() >= ZONE.minX && at.getX() <= ZONE.maxX && at.getY() >= ZONE.minY && at.getY() <= ZONE.maxY; };
const tile = ([x, y]) => new Common.core.Location(...world([x, y]), 0);
/** Every tile one can stand on, outside of him. */
const FLOOR = [];
for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) if (walkable(x, y) && Math.max(Math.abs(x - MIDDLE[0]), Math.abs(y - MIDDLE[1])) > (SOLGRIM_SIZE - 1) / 2) FLOOR.push([x, y]);

const same = (a, b) => a[0] === b[0] && a[1] === b[1];
/** The strip his breath burns: from him to the edge, past `to`. To the south for somebody right under his middle. */
function strip(to, wide = BREATH.wide) {
  const dx = to[0] - MIDDLE[0], dy = same(to, MIDDLE) ? -1 : to[1] - MIDDLE[1], long = Math.hypot(dx, dy), [ux, uy] = [dx / long, dy / long];
  return FLOOR.filter(([x, y]) => { const px = x - MIDDLE[0], py = y - MIDDLE[1]; return px * ux + py * uy > 0 && Math.abs(px * uy - py * ux) <= wide; });
}
const near = () => FLOOR.filter(([x, y]) => far(x, y) <= TAIL.reach);
const rings = () => FLOOR.filter(([x, y]) => onRing(x, y));
/** Lights only on some of the tiles, spread evenly: enough to see where it is. */
const some = (tiles, one) => tiles.filter(([x, y]) => (x + y * 2) % one === 0);

class Fight {
  /** `ended(fight, beaten)` once he is dead or has gone. */
  constructor({ ended, players = () => [...Common.core.World.getPlayers()] }) {
    Object.assign(this, { ended, all: players, ticks: 0, plain: 0, next: PACE * 2, busy: false, over: false, damage: new Map(), names: new Map(), order: [] });
    const { api, core } = Common, half = (SOLGRIM_SIZE - 1) / 2, [x, y] = world([MIDDLE[0] - half, MIDDLE[1] - half]);
    const npc = this.npc = api.spawnNpc({ id: SOLGRIM, x, y, z: 0, wanderRadius: 0 });
    npc.solgrim = this;
    npc.setScriptedMovement(true);
    npc.setMultiCombat(true);
    npc.setMaxHitpoints(HEALTH.one).setHitpoints(HEALTH.one);
    animate(npc, FLIGHT.down);
    this.say("Who wakes the sun?");
    for (const player of this.here()) this.board(player);
    Common.everyTick(() => { this.tick(); return !this.over; });
    this.core = core;
  }
  here() { return this.all().filter((player) => player?.isRegistered?.() && inside(player)); }
  alive() { return this.here().filter((player) => player.getHitpoints() > 0); }
  say(text) { this.npc.forceChat(text); }
  tell(text) { for (const player of this.here()) player.sendMessage(`<col=b08000>${text}</col>`); }
  get going() { return !this.over && this.npc.getHitpoints() > 0; }

  /** His health and the best five, on everybody's screen. */
  board(player) { Board.show(player, { npc: SOLGRIM, name: "Solgrim", now: this.npc.getHitpoints(), most: this.npc.getMaxHitpoints(), damage: this.damage, called: (name) => this.names.get(name) ?? name }); }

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
    if (this.over) return;
    if (this.npc.getHitpoints() <= 0) return;
    this.ticks++;
    for (const player of this.here()) this.board(player);
    if (this.ticks >= STAYS && !this.busy) return this.go();
    if (this.busy || this.ticks < this.next) return;
    const targets = this.alive();
    if (!targets.length) return;
    this.next = this.ticks + PACE;
    if (this.plain < (this.npc.getHitpoints() * 2 < this.npc.getMaxHitpoints() ? PLAIN_ANGRY : PLAIN)) { this.plain++; this.strike(targets); return; }
    this.plain = 0;
    if (!this.order.length) this.order = shuffled(["breath", "stars", "tail", "eclipse"], this.last);
    this.last = this.order.shift();
    this[this.last](targets);
  }
  /** Runs `action` in so many ticks, unless the fight is over by then. */
  after(ticks, action) { Common.later(ticks, () => { if (this.going) action(); }); }
  /** Nothing else happens for so many ticks. */
  hold(ticks) { this.busy = true; this.after(ticks, () => { this.busy = false; this.next = this.ticks + 3; }); }
  mark(tiles, id, height = 0) {
    const { Graphic } = Common.core, light = Graphic.atHeight(id, height), places = tiles.map(tile);
    for (const player of this.here()) for (const at of places) player.getPacketSender().sendGraphic(light, at);
  }
  /** Hurts everybody who stands where `on(place)` says. */
  burn(on, [least, most], words) {
    for (const player of this.alive()) {
      if (!on(placeOf(player))) continue;
      Common.hurt(player, Common.between(least, most));
      if (words) player.sendMessage(words);
    }
  }
  face(player) { this.npc.setPositionToFace(player.getLocation()); }

  /** His claws for one who stands close, and golden fire for some of the others. Prayers help against both. */
  strike(targets) {
    const { npc } = this, { CombatFactory } = Common.core;
    const close = targets.filter((player) => Common.gapBetween(npc, player) <= REACH), others = targets.filter((player) => !close.includes(player));
    const clawed = close.length && (!others.length || Math.random() < 0.6) ? Common.pick(close) : null;
    if (clawed) {
      this.face(clawed);
      animate(npc, CLAW.anim);
      CombatFactory.addPendingHit(new Common.core.PendingHit(npc, clawed, Common.styleOf("melee"), 1));
      return;
    }
    const chosen = shuffled(targets).slice(0, Math.min(8, Math.ceil(targets.length / 3)));
    this.face(chosen[0]);
    animate(npc, BOLT.anim);
    for (const player of chosen) fling(npc, player);
  }

  /** He breathes in, and then burns everything in front of him, from wall to wall. */
  breath(targets) {
    const tiles = strip(placeOf(Common.pick(targets))), on = (place) => tiles.some((at) => same(at, place)), [x, y] = tiles.reduce(([a, b], [c, d]) => [a + c, b + d], [0, 0]).map((sum) => Math.round(sum / tiles.length));
    this.hold(BREATH.warning + BREATH.burns + 1);
    this.npc.setPositionToFace(tile([x, y]));
    this.say("Burn!");
    this.tell("Solgrim breathes in. Get out of his way!");
    this.mark(some(tiles, 3), EFFECTS.glint);
    this.after(2, () => this.mark(some(tiles, 3), EFFECTS.glint));
    this.after(BREATH.warning - 2, () => animate(this.npc, BREATH.anim));
    for (let i = 0; i < BREATH.burns; i++) this.after(BREATH.warning + i, () => {
      this.mark(tiles.filter(([a, b]) => (a + b + i) % 2 === 0), i % 2 ? EFFECTS.flame : EFFECTS.burst);
      this.burn(on, i ? BREATH.after : BREATH.first, i ? undefined : "The golden fire burns you!");
    });
  }

  /** Dark rounds show where stars will come down, three times over. */
  stars() {
    this.hold(STARS.every * (STARS.waves - 1) + STARS.falls + 1);
    animate(this.npc, BOLT.anim);
    this.say("Fall!");
    this.tell("Stars are falling. Keep off the dark circles!");
    for (let wave = 0; wave < STARS.waves; wave++) this.after(1 + wave * STARS.every, () => {
      const targets = this.alive(), places = targets.map(placeOf);
      for (let i = 0; i < STARS.more + Math.min(8, targets.length); i++) places.push(Common.pick(FLOOR));
      const spots = places.filter((place, i) => places.findIndex((other) => Math.abs(other[0] - place[0]) <= 1 && Math.abs(other[1] - place[1]) <= 1) === i);
      this.mark(spots, EFFECTS.shadow);
      spots.forEach(drop);
      this.after(2, () => this.mark(spots, EFFECTS.shadow));
      this.after(STARS.falls, () => {
        this.mark(spots, EFFECTS.blaze);
        this.burn(([x, y]) => spots.some(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) <= 1), STARS.hits, "A star crashes down on you!");
      });
    });
  }

  /** He lifts his tail, and then sweeps it all the way around. */
  tail() {
    const tiles = near();
    this.hold(TAIL.warning + 3);
    this.tell("Solgrim lifts his tail. Step back!");
    animate(this.npc, CLAW.anim);
    this.mark(some(tiles, 4), EFFECTS.glint);
    this.after(2, () => this.mark(some(tiles, 4), EFFECTS.glint));
    this.after(TAIL.warning - 1, () => animate(this.npc, TAIL.anim));
    this.after(TAIL.warning, () => {
      this.mark(some(tiles.filter(([x, y]) => far(x, y) > TAIL.reach - 1.6), 2), EFFECTS.burst);
      this.burn(([x, y]) => far(x, y) <= TAIL.reach, TAIL.hits, "Solgrim's tail sweeps you off your feet!");
    });
  }

  /** The sky goes black and he with it. When he comes down, only the gold rings are safe. */
  eclipse() {
    const lit = some(rings(), 3);
    this.hold(DARK.warning + 4);
    this.say("Darkness!");
    this.tell("The sun goes out. Stand on the gold rings in the floor!");
    this.sky(ECLIPSE);
    this.npc.setUntargetable(true);
    animate(this.npc, FLIGHT.id);
    this.mark(lit, EFFECTS.glint);
    for (let i = 2; i < DARK.warning; i += 2) this.after(i, () => this.mark(lit, EFFECTS.glint));
    this.after(DARK.warning, () => {
      this.mark(some(FLOOR.filter(([x, y]) => !onRing(x, y)), 5), EFFECTS.blaze);
      this.burn(([x, y]) => !onRing(x, y), DARK.hits, "The dark sun burns you!");
    });
    this.after(DARK.warning + 2, () => { this.npc.setUntargetable(false); this.sky(SKY); });
  }
  sky(id) { this.dark = id === ECLIPSE; for (const player of this.here()) player.getPacketSender().sendCameraSkybox(id); }

  /** Nobody beat him in time. */
  go() {
    this.say("The sun sets...");
    this.end(false);
    Common.api.removeNpc(this.npc);
  }
  beaten() { this.end(true); }
  end(beaten) {
    if (this.over) return;
    this.over = true;
    if (this.dark) this.sky(SKY);
    for (const player of this.here()) Board.hide(player);
    this.ended(this, beaten);
  }
}

/** `Common.animate` is for the movements of 2010, whose numbers it changes into the ones they have here. */
const animate = (npc, id) => npc.performAnimation(new Common.core.Animation(id));
/** Golden fire at somebody, wherever they go. */
function fling(npc, player) {
  const { Projectile, PendingHit, Graphic, CombatFactory } = Common.core, arrives = BOLT.delay + BOLT.pace * Math.max(1, Common.gapBetween(npc, player)) + 10;
  new Projectile(Projectile.centreOf ? Projectile.centreOf(npc) : npc.getLocation(), player.getLocation(), player, EFFECTS.bolt, BOLT.delay, arrives, BOLT.from, BOLT.to, null).sendProjectile();
  player.performGraphicInSlot(1, Graphic.delayed(EFFECTS.burst, arrives, 0));
  CombatFactory.addPendingHit(new PendingHit(npc, player, Common.styleOf("magic"), Projectile.ticksToLand(arrives)));
}
/** A star, straight down on a tile. A tick is 30 of the game's own steps. */
function drop(place) {
  const { Projectile } = Common.core, at = tile(place);
  new Projectile(at, at, null, EFFECTS.star, STARS.starts, STARS.falls * 30 - 4, STARS.from, 0, null).sendProjectile();
}
/** In any order, but not `last` first. */
function shuffled(list, last) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Common.below(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  if (out[0] === last && out.length > 1) out.push(out.shift());
  return out;
}

function attach(api) {
  const { NpcDefinition, CombatType } = api.core;
  api.onServerStartup(() => {
    const skill = 330, armour = 80;
    Object.assign(NpcDefinition.forId(SOLGRIM), {
      hitpoints: HEALTH.one, maxHit: CLAW.most, attackSpeed: PACE, aggressive: false, attackable: true, slayerLevel: 0, attackAnim: CLAW.anim, defenceAnim: -1, deathAnim: 7915, deathTicks: 14,
      attackType: CombatType.MELEE, attackRange: 15, stats: [skill, skill, 160, skill, skill, armour, armour, armour, armour, armour, armour, armour, armour, armour, armour], combatFollowDistance: 40, respawn: -1, combatLevel: LEVEL, immunePoison: true, immuneVenom: true,
    });
  });
  api.onNpcDeath(({ npc }) => npc?.solgrim?.beaten());
  api.onPlayerDealtDamage(({ player, target, hit }) => {
    const amount = Number(hit?.getTotalDamage?.() ?? 0);
    if (target?.solgrim?.going && amount > 0) target.solgrim.hurtBy(player, amount);
  });
}

module.exports = { Fight, attach, strip, near, rings, inside, placeOf, FLOOR, HEALTH, EDGE };
