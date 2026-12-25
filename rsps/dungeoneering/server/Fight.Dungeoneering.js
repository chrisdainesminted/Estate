/** One boss fight: who is in it, and what bosses can do besides hitting. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");

const STATS = ["ATTACK", "STRENGTH", "DEFENCE", "RANGED", "MAGIC"];
const THROWN = 10070;
/** The hardest blow of a boss of a level. */
const mostDamage = (level) => Math.max(2, Math.round(2 + level / 9));

class Fight {
  constructor(floor, room, name, boss) {
    Object.assign(this, { floor, room, name, boss, ticks: 0, state: {}, zones: [], helpers: new Set(), over: false });
  }
  get players() { return this.floor.playersIn(this.room).filter((player) => player.getHitpoints() > 0); }
  get level() { return this.npc.getDefinition().getCombatLevel(); }
  get most() { return mostDamage(this.level); }
  get health() { return this.npc.getHitpoints() / this.npc.getMaxHitpoints(); }
  get target() { return this.npc.getCombat().getTarget?.() ?? null; }
  get going() { return !this.over && !this.floor.ended && this.npc.getHitpoints() > 0; }
  say(text) { this.npc.forceChat(text); }
  tell(text) { for (const player of this.players) Common.message(player, text); }
  animate(id) { Common.animate(this.npc, id); }
  show(id, height = 0) { Common.show(this.npc, id, height); }
  showAt(tile, id, height = 0) { Common.showAt(this.floor.area, tile, id, height); }
  /** Runs in a while, unless the fight is over by then. */
  later(ticks, action) { Common.later(ticks, () => { if (this.going) action(); }); }

  // ---- places, all as if the room weren't turned ----

  tile(x, y, size = 1) { return this.floor.tile(this.room, x, y, size, size); }
  spot(location, size = 1) { return this.floor.inRoom(this.room, location, size, size); }
  find(id, type = 10) { return this.floor.find(this.room, id, type); }
  randomTile(options) { return this.floor.randomTile(this.room, options?.size ?? 1, options); }
  /** The tiles around one, that one included, without those that are filled. */
  around(tile, reach = 1) {
    const out = [];
    for (let x = -reach; x <= reach; x++) for (let y = -reach; y <= reach; y++) { const one = tile.transform(x, y); if (this.floor.roomAt(one) === this.room) out.push(one); }
    return out;
  }
  playersOn(tile) { return this.players.filter((player) => player.getLocation().equals(tile)); }
  /** 1: next to it, 0: right under it. */
  close(reach = 1) { return this.players.filter((player) => Common.gapBetween(this.npc, player) <= reach); }
  sees(player) { return Common.core.RegionManager.canProjectileAttackTarget(this.npc, player); }

  /** Which of some forms, weakest first, is nearest a level. */
  rung(ids, level) {
    const { levelOf } = require("./Fighting.Dungeoneering"), away = (id) => Math.abs(levelOf(id) - level);
    return ids.reduce((best, id, i) => (away(id) < away(ids[best]) ? i : best), 0);
  }

  // ---- what the boss itself does ----

  /** Holds back its attacks for a while. */
  rest(ticks) { this.restUntil = this.floor.ticks + ticks; }
  get resting() { return this.scripted || this.floor.ticks < (this.restUntil ?? 0); }
  stay() { this.npc.getMovementQueue().setBlockMovement(true).reset(); }
  walkAgain() { if (!this.boss.still) this.npc.getMovementQueue().setBlockMovement(false); }
  stepTo(tile) { const at = this.npc.getLocation(); Common.walk(this.npc, Math.sign(tile.getX() - at.getX()), Math.sign(tile.getY() - at.getY())); }
  /** Becomes another of its forms, by number. */
  become(id, npc = this.npc) { npc.setNpcTransformationId(Things.npc(id)); }
  heal(amount) { this.npc.heal(Math.round(amount)); }
  /** Takes the boss out of its ordinary fighting: `step(n)` runs every tick until it answers false. */
  script(step) {
    const { npc } = this, target = npc.getCombat().getTarget?.();
    this.scripted = npc.dungeonCalm = true;
    npc.setFlag("combat:no-retaliate", true);
    npc.getCombat().reset();
    this.stay();
    let n = 0;
    Common.everyTick(() => {
      if (!this.going) return false;
      if (step(n++) !== false) return true;
      this.scripted = npc.dungeonCalm = false;
      npc.setFlag("combat:no-retaliate", false);
      this.stay();
      this.walkAgain();
      const next = this.players.includes(target) ? target : this.players[0];
      if (next) npc.getCombat().attack(next);
      return false;
    });
  }
  /** Vanishes and appears somewhere else. Each of `out` and `back` is [animation, effect]. */
  teleport(tile, { out, back, ticks = 2 }) {
    this.animate(out[0]);
    this.show(out[1]);
    this.script((n) => {
      if (n < ticks) return true;
      this.npc.moveTo(tile);
      this.animate(back[0]);
      this.show(back[1]);
      return false;
    });
  }

  /** Calls something to its aid: an ordinary monster, gone with the boss. `attacks`: who it goes for. */
  call(id, tile, { attacks = null, gone = null, ...options } = {}) {
    const npc = this.floor.spawn(this.room, id, tile, options);
    if (!npc) return null;
    this.helpers.add(npc);
    npc.dungeonHelps = this;
    npc.dungeonDies = (killer) => { this.helpers.delete(npc); gone?.(npc, killer); };
    if (attacks) npc.getCombat().attack(attacks);
    return npc;
  }
  dismissHelpers() { for (const npc of this.helpers) this.floor.dismiss(npc); this.helpers.clear(); }

  // ---- what it does to players ----

  /** Damage nothing protects from. */
  burn(player, most, least = 1) { Common.hurt(player, Common.between(least, Math.max(least, Math.round(most)))); }
  /** The same, as a share of the player's health. */
  burnShare(player, most, least = 0) { const all = Common.fullHealth(player); this.burn(player, all * most, Math.max(1, Math.round(all * least))); }
  hold(player, ticks, text = "You have been held in place!") { Common.core.CombatFactory.freezeTicks(player, ticks, text, this.npc); }
  stun(player, ticks) { Common.core.CombatFactory.stunTicks(player, ticks, true); }
  drain(player, skill, amount) { if (amount > 0) player.getSkillManager().decreaseCurrentLevel(Common.skill(skill), Math.ceil(amount), 0); }
  /** Lowers what a player fights with: `amount(level)` for each skill. */
  weaken(player, amount, skills = STATS) { for (const skill of skills) this.drain(player, skill, amount(Common.levelNow(player, skill))); }
  /** Whether a protection prayer is on: any, or the one against a style. */
  protects(player, style = null) {
    const { PrayerHandler } = Common.core, ids = { magic: PrayerHandler.PROTECT_FROM_MAGIC, ranged: PrayerHandler.PROTECT_FROM_MISSILES, melee: PrayerHandler.PROTECT_FROM_MELEE };
    return (style ? [ids[style]] : Object.values(ids)).some((id) => PrayerHandler.isActivated(player, id));
  }
  /** Puts protection prayers out, and keeps them out for some seconds. */
  silence(player, seconds = 5) { Common.core.CombatFactory.disableProtectionPrayers(player, seconds); }
  prayersOff(player) { Common.core.PrayerHandler.deactivatePrayers(player); }

  /** Throws a player away from the boss, as far as there is room. */
  throwBack(player, tiles, { anim = THROWN, from = this.npc } = {}) {
    if (player.getForceMovement?.()) return;
    const start = player.getLocation().clone(), middle = Math.floor(Common.sizeOf(from) / 2);
    const offX = start.getX() - from.getLocation().getX() - middle, offY = start.getY() - from.getLocation().getY() - middle;
    const [dx, dy] = offX || offY ? [Math.sign(offX), Math.sign(offY)] : Common.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    let end = start;
    for (let step = 1; step <= tiles; step++) {
      const next = start.transform(dx * step, dy * step);
      if (this.floor.roomAt(next) !== this.room || !Common.core.RegionManager.canMovestart(end, next, 1, 1, this.floor.area)) break;
      end = next;
    }
    this.fling(player, end, { anim, facing: Math.abs(offX) >= Math.abs(offY) ? (offX < 0 ? 1 : 3) : (offY < 0 ? 0 : 2) });
  }
  /** Makes a player fly to a tile, whatever is in between. `facing`: 0 north, 1 east, 2 south, 3 west. */
  fling(player, end, { anim = THROWN, facing = 0 } = {}) {
    const { ForceMovement, ForceMovementTask, Location, TaskManager } = Common.core;
    if (player.getForceMovement?.()) return;
    const start = player.getLocation().clone();
    player.getMovementQueue().reset();
    Common.animate(player, anim);
    if (end.equals(start)) return;
    TaskManager.submit(new ForceMovementTask(player, 2, new ForceMovement(start, new Location(end.getX() - start.getX(), end.getY() - start.getY(), 0), 5, 60, facing, Things.anim(anim))));
  }
  shake(on) {
    for (const player of this.players) for (const axis of [0, 1, 2]) player.getPacketSender().sendCameraShake(axis, on ? 6 : 0, on ? 4 : 0, on ? 20 : 0);
  }

  /**
   * Makes some tiles bad to stand on for `ticks`: `act(player, zone)` for everyone on them every `every` ticks,
   * and `gfx` shown on them (or only on the tiles in `on`) now and every `again` ticks.
   */
  lay(tiles, { ticks, every = 2, gfx = 0, again = 0, act = null, wait = 0, on = tiles }) {
    const zone = { tiles, on, ticks, every, gfx, again, act, wait, age: 0 };
    this.zones.push(zone);
    this.showZone(zone);
    return zone;
  }
  showZone({ on, gfx }) { if (gfx) for (const tile of on) this.showAt(tile, typeof gfx === "function" ? gfx() : gfx); }
  throwAt(from, tile, options) { return Common.throwAt(from, tile, { ...options, area: this.floor.area }); }
  /** Something comes down on some tiles in a while: `act` for whoever is still there. */
  strikeTiles(tiles, ticks, gfx, act) {
    this.later(ticks, () => { for (const tile of tiles) { if (gfx) this.showAt(tile, gfx); for (const player of this.playersOn(tile)) act(player); } });
  }
  onZone(zone, mobile) { return zone.tiles.some((tile) => Common.gap(mobile.getLocation(), Common.sizeOf(mobile), tile, 1) === 0); }
  tickZones() {
    for (const zone of [...this.zones]) {
      zone.age++;
      if (zone.age > zone.ticks) { this.zones.splice(this.zones.indexOf(zone), 1); zone.gone?.(); continue; }
      if (zone.again && zone.age % zone.again === 0) this.showZone(zone);
      if (zone.act && zone.age > zone.wait && zone.age % zone.every === 0) for (const player of this.players) if (this.onZone(zone, player)) zone.act(player, zone);
    }
  }

  /** Sends hits off outside the boss's own turn. */
  launch(hits) { for (const hit of hits) Common.core.CombatFactory.addPendingHit(hit); }
  /** What a hit on the boss was made with: "melee", "ranged" or "magic". */
  styleOf(hit) {
    const { CombatType } = Common.core, type = hit.getCombatType?.();
    return type === CombatType.MELEE ? "melee" : type === CombatType.RANGED ? "ranged" : type === CombatType.MAGIC ? "magic" : null;
  }

  /**
   * One attack on `target`, or on everyone if it is that kind. `landed(fight, player, hit)` runs as it does damage,
   * `then` as it is made. Answers the hits.
   */
  attack(target, attack, npc = this.npc) {
    if (attack.anim) Common.animate(npc, attack.anim);
    Common.show(npc, attack.starts ?? 0, attack.startsHigh ?? 0);
    const targets = attack.all ? this.players.filter((one) => attack.style !== "melee" || Common.gapBetween(npc, one) <= 1) : [target];
    return targets.flatMap((one) => Array.from({ length: attack.times ?? 1 }, (_, i) => {
      const hit = attack.style === "melee"
        ? Common.strike(npc, one, i)
        : Common.shoot(npc, one, { style: attack.style, flies: attack.flies ?? 0, lands: attack.lands ?? 0, landsHigh: attack.landsHigh ?? (attack.style === "magic" ? 100 : 0), height: attack.height ?? 40, delay: (attack.delay ?? 35) + 30 * i });
      if (attack.style === "melee" && attack.lands) Common.show(one, attack.lands);
      const pierce = attack.pierce ?? this.boss.pierce;
      if (pierce) hit.setProtectionShare(pierce);
      if (attack.power) hit.multiplyRolls(attack.power);
      attack.then?.(this, one, hit);
      if (attack.landed && hit.isAccurate()) hit.getHits()[0]?.onApplied(() => { if (this.going && one.getHitpoints() > 0) attack.landed(this, one, hit); });
      return hit;
    }));
  }
}

module.exports = { Fight, mostDamage, STATS };
