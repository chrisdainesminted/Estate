/**
 * Every boss of the dungeons. What is common to them is here; each theme's file says what its bosses
 * are, how they attack and what is special about them:
 *
 *   ids      its 2010 numbers, one for each level it comes in
 *   anims    [attack, block, death]
 *   attacks  { style, anim, starts, flies, lands, all, weight, times, pierce, power, when, landed }: `all` hits everyone
 *            in the room, or everyone near it for a melee one
 *   helpers  what it calls to its aid: [{ ids, anims, attacks, health, most, speed }], see Fight.call
 *   pierce   the share of its hits that goes through a protection prayer
 *   exit     where the ladder comes up: [x, y, face]
 *   begin(fight), tick(fight), turn(fight, target, npc), hurt(fight, hit, npc), dying(fight, event, npc), dead(fight), and
 *   left(fight, player) as somebody dies or leaves, click(fight, player, id, object, option), clickNpc(fight, player, npc, option), useItem(fight, player, item, id, object)
 */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Fighting = require("./Fighting.Dungeoneering");
const { Fight, mostDamage } = require("./Fight.Dungeoneering");

const BOSSES = {
  ...require("./Frozen.Bosses.Dungeoneering"), ...require("./Abandoned.Bosses.Dungeoneering"), ...require("./Furnished.Bosses.Dungeoneering"),
  ...require("./Occult.Bosses.Dungeoneering"), ...require("./Warped.Bosses.Dungeoneering"),
};
/** The bosses' helpers: number -> what it is. */
const helperOf = new Map(Object.values(BOSSES).flatMap((boss) => (boss.helpers ?? []).flatMap((helper) => helper.ids.map((id) => [id, helper]))));
const byId = new Map(Object.entries(BOSSES).flatMap(([name, boss]) => [...boss.ids, ...(boss.others ?? [])].map((id) => [id, name])));

const LEVEL = 1.5, HEALTH = 2.5, MORE_HEALTH = 0.5;
const EXIT = [7, 15, 3];
/** A boss that is several uses the attacks of the one whose turn it is. */
const attacksOf = (npc) => npc.dungeonAttacks ?? npc.dungeonFight?.boss.attacks ?? helperOf.get(Things.oldNpc(npc.getId()))?.attacks ?? [];
const reachOf = (npc) => npc.dungeonFight?.boss.reach ?? (attacksOf(npc).some((attack) => attack.style !== "melee") ? 14 : 1);

/** What a boss's helper does: one of its attacks, as hard as its own level allows. */
function helperTurn(npc, target) {
  const near = Common.gapBetween(npc, target) <= 1, able = attacksOf(npc).filter((attack) => attack.style !== "melee" || near);
  return able.length && npc.dungeonHelps ? npc.dungeonHelps.attack(target, Common.pick(able), npc) : [];
}

function takeTurn(npc, target) {
  if (npc.dungeonHelps) return helperTurn(npc, target);
  const fight = npc.dungeonFight;
  if (!fight || fight.over || fight.resting) return [];
  const { boss } = fight;
  const special = boss.turn?.(fight, target, npc);
  if (special) return special === true ? [] : special;
  const near = Common.gapBetween(npc, target) <= 1;
  const able = attacksOf(npc).filter((attack) => (attack.style !== "melee" || near) && (!attack.when || attack.when(fight, target)));
  if (!able.length) return [];
  let roll = Math.random() * able.reduce((sum, one) => sum + (one.weight ?? 1), 0);
  for (const attack of able) if ((roll -= attack.weight ?? 1) < 0) return fight.attack(target, attack, npc);
  return [];
}

/** The boss of a level nearest the party's. */
function pickId(boss, wanted) {
  return boss.ids.reduce((best, id) => (Math.abs(Fighting.levelOf(id) - wanted) < Math.abs(Fighting.levelOf(best) - wanted) ? id : best));
}

function arrive(floor, room) {
  const { boss: name, spot } = room.from;
  const boss = BOSSES[name];
  const fight = new Fight(floor, room, name, boss);
  room.fight = fight;
  const id = pickId(boss, floor.averageCombat * LEVEL);
  const size = Common.core.CacheDefinitions.getNpc(Things.npc(id))?.size ?? 1;
  fight.id = id;
  fight.npc = spawnBoss(fight, id, floor.tile(room, spot[0], spot[1], size, size));
  room.tick = (ticks) => {
    if (fight.over) return;
    if (fight.npc.getHitpoints() <= 0) return;
    fight.ticks++;
    fight.tickZones();
    boss.tick?.(fight);
  };
  room.click = (player, objectId, object, option) => boss.click?.(fight, player, objectId, object, option) ?? false;
  room.clickNpc = (player, npcId, npc, event) => boss.clickNpc?.(fight, player, npc, Common.optionOf(event)) ?? false;
  room.useItem = (player, item, objectId, object) => boss.useItem?.(fight, player, item, objectId, object) ?? false;
  boss.begin?.(fight);
}
/** Puts one of a boss room's fighters down, as strong as the party calls for. */
function spawnBoss(fight, id, at, { share = 1, attacks = null, ...options } = {}) {
  const { floor, room } = fight;
  const health = Math.round(Fighting.levelOf(id) * HEALTH * (fight.boss.health ?? 1) * share * (1 + MORE_HEALTH * (floor.party.members.length - 1)));
  const npc = floor.spawn(room, id, at, { health, still: fight.boss.still, ...options });
  npc.dungeonFight = fight;
  npc.dungeonAttacks = attacks;
  npc.dungeonDies = () => npc !== fight.npc && !fight.boss.oneDied ? null : fight.boss.oneDied ? fight.boss.oneDied(fight, npc) : won(fight);
  return npc;
}
function won(fight) {
  if (fight.over) return;
  fight.over = true;
  fight.zones.length = 0;
  fight.dismissHelpers();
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
    for (const helper of boss.helpers ?? []) for (const id of helper.ids) Fighting.describe(id, { range: 1, speed: 4, ...helper, style: helper.attacks.some((attack) => attack.style !== "melee") ? "magic" : "melee" });
    for (const id of [...boss.ids, ...(boss.others ?? [])]) {
      const level = Fighting.levelOf(id);
      Fighting.describe(id, { style: far ? "magic" : "melee", anims: boss.ids.includes(id) ? boss.anims : boss.otherAnims ?? boss.anims, level, health: Math.round(level * HEALTH * (boss.health ?? 1)), most: mostDamage(level), speed: boss.speed ?? 4, range: boss.reach ?? (far ? 14 : 1), guard: boss.guard });
    }
  }
}

function attach(api) {
  const { CombatMethod, CombatType } = Common.core;
  api.registerNpcCombatMethodProvider([...byId.keys(), ...helperOf.keys()].map(Things.npc), class DungeonBossCombat extends CombatMethod {
    type() { return CombatType.MAGIC; }
    hits(npc, target) { return takeTurn(npc, target); }
    attackDistance(npc) { return reachOf(npc); }
    canAttackInPlace() { return false; }
  }, { singleton: true });
  api.onNpcHitModify(({ npc, hit }) => { npc?.dungeonGuards?.(hit); const fight = npc?.dungeonFight; if (!fight) return; if (fight.safe && npc === fight.npc) hit.setTotalDamage(0); else fight.boss.hurt?.(fight, hit, npc); });
  api.onNpcBeforeDeath((event) => { const fight = event.npc?.dungeonFight; if (fight) fight.boss.dying?.(fight, event, event.npc); });
}

module.exports = { BOSSES, arrive, attach, prepare, spawnBoss, won, takeTurn };
