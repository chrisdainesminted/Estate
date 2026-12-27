/** What every part of the dungeons shares: the server's plugin interface, chance, time and small conversions. */
const Things = require("./Things.Dungeoneering");

let api = null, core = null;
function init(pluginApi) {
  api = pluginApi;
  core = pluginApi.core;
}

const below = (n) => Math.floor(Math.random() * n);
const between = (a, b) => a + below(b - a + 1);
const chance = (p) => Math.random() < p;
const oneIn = (n) => below(n) === 0;
const pick = (list) => list[below(list.length)];

/** Runs `action` in `ticks` ticks from now, at least one. */
function later(ticks, action) {
  core.TaskManager.submit(new (class extends core.Task {
    constructor() { super(Math.max(1, ticks), null, false); }
    execute() { this.stop(); action(); }
  })());
}

/** Runs `action` every tick until it answers false. */
function everyTick(action) {
  core.TaskManager.submit(new (class extends core.Task {
    constructor() { super(1, null, false); }
    execute() { if (action() === false) this.stop(); }
  })());
}

const skill = (name) => core.Skill[name];
/** A player's level in a skill: as it is right now, or without anything that raises or lowers it. */
const levelNow = (player, name) => player.getSkillManager().getCurrentLevel(skill(name)) + (FIGHTING.has(name) ? 0 : boostOf(player));
/** Skills that working faster doesn't touch. */
const FIGHTING = new Set(["ATTACK", "STRENGTH", "DEFENCE", "HITPOINTS", "RANGED", "PRAYER", "MAGIC", "SUMMONING"]);
/** A lift to every working skill that doesn't show in the panel: { by, until }. */
const boosts = new WeakMap();
const boost = (player, by, ticks) => boosts.set(player, { by, until: core.World.getProcessCycle() + ticks });
const boostOf = (player) => { const now = boosts.get(player); return now && core.World.getProcessCycle() < now.until ? now.by : 0; };
const level = (player, name) => player.getSkillManager().getMaxLevel(skill(name));
const xp = (player, name, amount) => player.getSkillManager().addExperience(skill(name), amount);

const animate = (mobile, id) => mobile.performAnimation(new core.Animation(Things.anim(id)));
const show = (mobile, id, height = 0, delay = 0) => { if (id > 0) mobile.performGraphic(core.Graphic.delayed(Things.gfx(id), delay, height)); };
/** An effect on a tile, for everybody in the area. */
function showAt(area, location, id, height = 0, delay = 0) {
  for (const player of area.getPlayers()) player.getPacketSender().sendGraphic(core.Graphic.delayed(Things.gfx(id), delay, height), location);
}
/** Tells the achievements what somebody did, and asks whether they have a relic. */
const did = (player, kind, more) => api?.emitCustomEvent?.("relics2010:did", { player, kind, ...more });
const relic = (player, name) => { const query = { player, relic: name, has: false }; api?.emitCustomEvent?.("relics2010:has", query); return query.has; };
const message = (player, text) => player.getPacketSender().sendMessage(text);
const newItem = (id, amount = 1) => new core.Item(Things.item(id), amount);

/** Steps between two squares of things, counting a diagonal as one: 0 when they overlap. */
function gap(a, sizeA, b, sizeB) {
  const along = (p, lp, q, lq) => (q > p + lp - 1 ? q - (p + lp - 1) : p > q + lq - 1 ? p - (q + lq - 1) : 0);
  return Math.max(along(a.getX(), sizeA, b.getX(), sizeB), along(a.getY(), sizeA, b.getY(), sizeB));
}
const sizeOf = (mobile) => (mobile.isNpc?.() ? mobile.getSize?.() ?? 1 : 1);
const gapBetween = (a, b) => gap(a.getLocation(), sizeOf(a), b.getLocation(), sizeOf(b));

/** Has an attack of `attacker` land on `target` as it arrives. Answers the hit, for the game's own fighting code. */
function shoot(attacker, target, { style, flies, lands, height = 28, end = 16, delay = 35, pace = 5, landsHigh = 0 }) {
  const { Projectile, PendingHit, Graphic, CombatFactory } = core;
  const from = Projectile.centreOf ? Projectile.centreOf(attacker) : attacker.getLocation();
  const to = target.getLocation();
  const arrives = delay + pace * Math.max(1, gapBetween(attacker, target)) + 10;
  if (flies > 0) {
    new Projectile(from, to, target, Things.gfx(flies), delay, arrives, height, end, attacker.getPrivateArea?.() ?? null).sendProjectile();
  }
  if (lands > 0) target.performGraphicInSlot(1, Graphic.delayed(Things.gfx(lands), arrives, landsHigh));
  return new PendingHit(attacker, target, styleOf(style), Projectile.ticksToLand(arrives));
}

/** Throws something from somebody or somewhere at a tile. Answers how many ticks it takes to get there. */
function throwAt(attacker, tile, { flies, area, height = 40, end = 0, delay = 35, pace = 5 }) {
  const { Projectile } = core;
  const from = attacker.getLocation ? Projectile.centreOf(attacker) : attacker;
  const arrives = delay + pace * Math.max(1, gap(from, 1, tile, 1)) + 10;
  new Projectile(from, tile, null, Things.gfx(flies), delay, arrives, height, end, area).sendProjectile();
  return Projectile.ticksToLand(arrives);
}

/** The game asks an attack for its style through an object; these stand for a plain one of each. */
const styles = {};
function styleOf(style) {
  return styles[style] ??= new (class extends core.CombatMethod {
    type() { return { melee: core.CombatType.MELEE, ranged: core.CombatType.RANGED, magic: core.CombatType.MAGIC }[style]; }
    hits() { return []; }
  })();
}
const strike = (attacker, target, delay = 0) => new core.PendingHit(attacker, target, styleOf("melee"), delay);

/** Sends somebody a few tiles in one direction. */
function walk(mobile, dx, dy, steps = 1) {
  const queue = mobile.getMovementQueue();
  queue.setBlockMovement(false);
  queue.reset();
  for (let step = 1; step <= steps; step++) queue.walkStep(dx * step, dy * step);
}
/** Which option of a creature was clicked. */
const optionOf = (event) => core.CacheDefinitions.getNpc(event.npcId)?.getActions?.()?.[event.clickType - 1] ?? null;

/** A player's health when nothing has hurt them. */
const fullHealth = (player) => level(player, "HITPOINTS");

/** Damage that no roll decides. */
function hurt(mobile, amount) {
  if (amount > 0 && mobile.getHitpoints() > 0) mobile.getCombat().getHitQueue().addPendingDamage([new core.HitDamage(Math.min(amount, mobile.getHitpoints()), core.HitMask.RED)]);
}

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

module.exports = {
  init, below, between, chance, oneIn, pick, later, everyTick, skill, level, levelNow, boost, boostOf, xp, animate, show, showAt, message, did, relic, newItem,
  gap, gapBetween, sizeOf, shoot, throwAt, strike, styleOf, hurt, fullHealth, capital, walk, optionOf,
  get api() { return api; },
  get core() { return core; },
};
