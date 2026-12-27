/**
 * Soul steal: a Dominion weapon takes the soul of what it kills, once its owner has the relic for it. The souls stay on
 * the weapon, and the more there are, the more it does.
 */
const { WEAPONS } = require("./Ranks.Prestige");

/** Monsters of this level have a soul, and so has every boss. One kind gives no more than so many. */
const LEVEL = 300, EACH = 500, MOST = 10_000;
const LIFE = 1_000, ACCURACY = 2_500, DAMAGE = 5_000, PRAYER = 7_500, STRIKE = 10_000;
const STEPS = {
  [LIFE]: "1 in 10 hits heals you for 10% of its damage", [ACCURACY]: "you hit 10% more often", [DAMAGE]: "you hit 15% harder",
  [PRAYER]: "1 in 10 hits restores prayer for 5% of its damage", [STRIKE]: "1 in 20 hits lands twice",
};
const SOULS = "prestige2010:souls", WEAPON_SLOT = 3;
/** A boss has a level and is in the log: a kill counts once when both come this soon after each other, in ticks. */
const SAME_KILL = 10;

/** The same monster by any of its names. */
const kindOf = (name) => name.toLowerCase().replace(/^the /, "").replace(/ \(.*\)$/, "").trim();
const taken = (item) => item?.getMetaValue?.(SOULS) ?? {};
const soulsOf = (item) => Math.min(MOST, Object.values(taken(item)).reduce((sum, count) => sum + count, 0));
/** Adds a soul to a weapon. Answers how many it had and has, or null when it takes no more of that kind. */
function add(item, name) {
  const all = taken(item), kind = kindOf(name), before = soulsOf(item);
  if (before >= MOST || (all[kind] ?? 0) >= EACH) return null;
  item.setMetaValue(SOULS, { ...all, [kind]: (all[kind] ?? 0) + 1 });
  return { before, now: before + 1 };
}
const styles = new Map(WEAPONS.flatMap(({ style, items }) => Object.values(items).map((item) => [item, style])));

function register(api, { roll = Math.random } = {}) {
  const { core } = api, last = new WeakMap(), second = new WeakSet();
  let ticks = 0;
  /** The relic that wakes the souls is the last of the relic tree, which answers this. Without it there are none. */
  const unlocked = (player) => { const query = { player, relic: "soul-steal", has: false }; api.emitCustomEvent("relics2010:has", query); return query.has; };
  /** Somebody's Dominion weapon, when they hold one and may use its souls, or null. */
  function heldBy(entity) {
    const player = entity?.isPlayer?.() ? entity.getAsPlayer() : null, item = player?.getEquipment().getItems()[WEAPON_SLOT];
    return item && styles.has(item.getId()) && unlocked(player) ? item : null;
  }
  function take(player, name) {
    const item = heldBy(player), got = item && add(item, name);
    if (!got) return;
    const step = STEPS[got.now];
    if (step) player.sendMessage(`<col=6a1fa0>Your ${item.getDefinition().getName()} holds ${got.now.toLocaleString("en-US")} souls: ${step}!</col>`);
  }
  api.onNpcDeath(({ npc, killer }) => {
    if (!killer?.isPlayer?.() || killer.isPlayerBot?.() || !(npc.getDefinition().getCombatLevel() >= LEVEL)) return;
    last.set(killer, ticks);
    take(killer, npc.getDefinition().getName());
  });
  api.onCustomEvent("prestige2010:killed", ({ player, boss }) => {
    if (boss && !(ticks - last.get(player) <= SAME_KILL)) take(player, boss);
  });

  const stronger = (style, souls, times) => (entity, base) => { const item = heldBy(entity); return item && styles.get(item.getId()) === style && soulsOf(item) >= souls ? base * times : base; };
  for (const style of ["Melee", "Ranged", "Magic"]) {
    api[`register${style}HitModifier`](stronger(style, DAMAGE, 1.15));
    api[`register${style}AttackAccuracyModifier`](stronger(style, ACCURACY, 1.1));
  }
  /** Each hit as it leaves the weapon. What it steals depends on what it takes when it lands. */
  api.onCustomEvent("combat:hit-queued", ({ player, target, hit }) => {
    const item = second.has(hit) ? null : heldBy(player), souls = item ? soulsOf(item) : 0;
    if (souls < LIFE || !target || hit.isStatusDamage?.() || hit.getCombatType() !== core.CombatType[styles.get(item.getId()).toUpperCase()]) return;
    for (const part of hit.getHits()) {
      if (!(part.getDamage() > 0)) continue;
      if (roll() < 1 / 10) part.onApplied((done) => { if (done > 0) player.heal(Math.max(1, Math.floor(done / 10))); });
      if (souls >= PRAYER && roll() < 1 / 10) part.onApplied((done) => { if (done > 0) player.getSkillManager().increaseCurrentLevel(core.Skill.PRAYER, Math.max(1, Math.floor(done / 20)), player.getSkillManager().getMaxLevel(core.Skill.PRAYER)); });
    }
    if (souls < STRIKE || !(hit.getTotalDamage() > 0) || roll() >= 1 / 20) return;
    const again = new core.PendingHit(player, target, hit.getCombatMethod(), { delay: hit.getDelay(), rollAccuracy: false, handleAfterHitEffects: false });
    again.setTotalDamage(hit.getTotalDamage());
    second.add(again);
    core.CombatFactory.addPendingHit(again);
  });
  /** The player's game shows them with the weapon's name: [slot, item, souls]. */
  api.onCustomEvent("upgrade2010:shown", ({ player, places, more }) => {
    if (!unlocked(player)) return;
    more.souls = Object.fromEntries(Object.entries(places).map(([place, items]) => [place, items.flatMap((item, slot) => (item && styles.has(item.getId()) ? [[slot, item.getId(), soulsOf(item)]] : []))]).filter(([, list]) => list.length));
  });
  return { beat: () => { ticks++; } };
}

module.exports = { register, add, soulsOf, kindOf, STEPS, EACH, MOST, LEVEL, SOULS };
