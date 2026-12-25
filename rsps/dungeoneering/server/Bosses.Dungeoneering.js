/**
 * Every boss of the dungeons. What is common to them is here; each theme's file says what its bosses
 * are, how they attack and what is special about them:
 *
 *   ids      its 2010 numbers, one for each level it comes in
 *   anims    [attack, block, death]
 *   attacks  { style, anim, starts, flies, lands, all, weight }: `all` hits everyone in the room
 *   exit     where the ladder comes up: [x, y, face]
 *   begin(fight), tick(fight), turn(fight, target), hurt(fight, hit), dying(fight), dead(fight)
 */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Fighting = require("./Fighting.Dungeoneering");

const BOSSES = {
  ...require("./Frozen.Bosses.Dungeoneering"), ...require("./Abandoned.Bosses.Dungeoneering"), ...require("./Furnished.Bosses.Dungeoneering"),
  ...require("./Occult.Bosses.Dungeoneering"), ...require("./Warped.Bosses.Dungeoneering"),
};
const byId = new Map(Object.entries(BOSSES).flatMap(([name, boss]) => [...boss.ids, ...(boss.others ?? [])].map((id) => [id, name])));

const LEVEL = 1.5, HEALTH = 2.5, MORE_HEALTH = 0.5;
const EXIT = [7, 15, 3];
const mostDamage = (level) => Math.max(2, Math.round(2 + level / 9));

class Fight {
  constructor(floor, room, name) {
    Object.assign(this, { floor, room, name, boss: BOSSES[name], ticks: 0, state: {}, over: false });
  }
  get players() { return this.floor.playersIn(this.room).filter((player) => player.getHitpoints() > 0); }
  get level() { return this.npc.getDefinition().getCombatLevel(); }
  get most() { return mostDamage(this.level); }
  get health() { return this.npc.getHitpoints() / this.npc.getMaxHitpoints(); }
  say(text) { this.npc.forceChat(text); }
  tell(text) { this.floor.tell(text); }
  animate(id) { Common.animate(this.npc, id); }
  show(id, height = 0) { Common.show(this.npc, id, height); }
  /** Holds back its attacks for a while. */
  rest(ticks) { this.restUntil = this.floor.ticks + ticks; }
  get resting() { return this.floor.ticks < (this.restUntil ?? 0); }
  /** Runs in a while, unless the fight is over by then. */
  later(ticks, action) { Common.later(ticks, () => { if (!this.over && !this.floor.ended && this.npc.getHitpoints() > 0) action(); }); }
  tile(x, y) { return this.floor.tile(this.room, x, y); }
  /** Damage nothing protects from. */
  burn(player, most, least = 1) { Common.hurt(player, Common.between(least, Math.max(least, Math.round(most)))); }
  attack(target, attack) { return useAttack(this, target, attack); }
  stay() { this.npc.getMovementQueue().setBlockMovement(true).reset(); }
  walkAgain() { this.npc.getMovementQueue().setBlockMovement(false); }
}

/** One attack of a fight's boss on `target`, or on everyone if it is that kind. */
function useAttack(fight, target, attack) {
  const { npc } = fight;
  Common.animate(npc, attack.anim);
  Common.show(npc, attack.starts ?? 0, attack.startsHigh ?? 0);
  const targets = attack.all ? fight.players : [target];
  return targets.map((one) => {
    const hit = attack.style === "melee"
      ? Common.strike(npc, one)
      : Common.shoot(npc, one, { style: attack.style, flies: attack.flies ?? 0, lands: attack.lands ?? 0, landsHigh: attack.landsHigh ?? (attack.style === "magic" ? 100 : 0), height: attack.height ?? 40, delay: attack.delay ?? 35 });
    if (attack.style === "melee" && attack.lands) Common.show(one, attack.lands);
    attack.then?.(fight, one, hit);
    return hit;
  });
}

function takeTurn(npc, target) {
  const fight = npc.dungeonFight;
  if (!fight || fight.over || fight.resting) return [];
  const { boss } = fight;
  const special = boss.turn?.(fight, target);
  if (special) return special === true ? [] : special;
  const near = Common.gapBetween(npc, target) <= 1;
  const able = boss.attacks.filter((attack) => (attack.style !== "melee" || near) && (!attack.when || attack.when(fight, target)));
  if (!able.length) return [];
  let roll = Math.random() * able.reduce((sum, one) => sum + (one.weight ?? 1), 0);
  for (const attack of able) if ((roll -= attack.weight ?? 1) < 0) return useAttack(fight, target, attack);
  return [];
}

/** The boss of a level nearest the party's. */
function pickId(boss, wanted) {
  return boss.ids.reduce((best, id) => (Math.abs(Fighting.levelOf(id) - wanted) < Math.abs(Fighting.levelOf(best) - wanted) ? id : best));
}

function arrive(floor, room) {
  const { boss: name, spot } = room.from;
  const boss = BOSSES[name];
  const fight = new Fight(floor, room, name);
  room.fight = fight;
  const id = pickId(boss, floor.averageCombat * LEVEL);
  const size = Common.core.CacheDefinitions.getNpc(Things.npc(id))?.size ?? 1;
  fight.id = id;
  fight.npc = spawnBoss(fight, id, floor.tile(room, spot[0], spot[1], size, size));
  room.tick = (ticks) => {
    if (fight.over) return;
    if (fight.npc.getHitpoints() <= 0) return;
    fight.ticks++;
    boss.tick?.(fight);
  };
  boss.begin?.(fight);
}
/** Puts one of a boss room's fighters down, as strong as the party calls for. */
function spawnBoss(fight, id, at, { share = 1, ...options } = {}) {
  const { floor, room } = fight;
  const health = Math.round(Fighting.levelOf(id) * HEALTH * (fight.boss.health ?? 1) * share * (1 + MORE_HEALTH * (floor.party.members.length - 1)));
  const npc = floor.spawn(room, id, at, { health, still: fight.boss.still, ...options });
  npc.dungeonFight = fight;
  npc.dungeonDies = () => fight.boss.oneDied ? fight.boss.oneDied(fight, npc) : won(fight);
  return npc;
}
function won(fight) {
  if (fight.over) return;
  fight.over = true;
  fight.boss.dead?.(fight);
  dropFor(fight);
  fight.floor.bossDied(fight.room, fight.boss.exit ?? EXIT);
}

/** Every boss leaves one good piece of its theme's gear, better for harder floors. */
function dropFor(fight) {
  const { floor, npc } = fight;
  const Goods = require("./Goods.Dungeoneering");
  const { complexity, plan } = floor;
  const best = Math.min(10, Math.floor(plan.floor / 6) + (complexity === 6 ? 1 : 0));
  const kinds = fight.boss.drops ?? Object.keys(Goods.GEAR);
  for (const _ of floor.party.members) {
    const tier = Math.max(0, best - Math.floor(Math.random() ** 2 * 4));
    floor.drop(Goods.GEAR[Common.pick(kinds)](tier), 1, npc.getLocation());
  }
  if (fight.boss.own && Common.oneIn(10)) floor.drop(Common.pick([fight.boss.own].flat()), 1, npc.getLocation());
}

function prepare() {
  for (const boss of Object.values(BOSSES)) {
    const far = boss.attacks.some((attack) => attack.style !== "melee");
    for (const id of [...boss.ids, ...(boss.others ?? [])]) {
      const level = Fighting.levelOf(id);
      Fighting.describe(id, { style: far ? "magic" : "melee", anims: boss.anims, level, health: Math.round(level * HEALTH * (boss.health ?? 1)), most: mostDamage(level), speed: boss.speed ?? 4, range: boss.reach ?? (far ? 14 : 1), guard: boss.guard });
    }
  }
}

function attach(api) {
  const { CombatMethod, CombatType } = Common.core;
  api.registerNpcCombatMethodProvider([...byId.keys()].map(Things.npc), class DungeonBossCombat extends CombatMethod {
    type() { return CombatType.MAGIC; }
    hits(npc, target) { return takeTurn(npc, target); }
    attackDistance(npc) { const boss = npc.dungeonFight?.boss; return boss ? boss.reach ?? (boss.attacks.some((attack) => attack.style !== "melee") ? 14 : 1) : 1; }
    canAttackInPlace() { return false; }
  }, { singleton: true });
  api.onNpcHitModify(({ npc, hit }) => { const fight = npc?.dungeonFight; if (fight) fight.boss.hurt?.(fight, hit, npc); });
  api.onNpcBeforeDeath((event) => { const fight = event.npc?.dungeonFight; if (fight) fight.boss.dying?.(fight, event); });
}

module.exports = { BOSSES, arrive, attach, prepare, spawnBoss, won, takeTurn, useAttack };
