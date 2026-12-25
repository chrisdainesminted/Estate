/** How the ordinary monsters fight: how strong each is, and what it does when its turn comes. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const { SPECIES, SLAYER, SPELLS, WEAKEN, STUN, speciesOf } = require("./Monsters.Dungeoneering");

/** Species that are close enough: the store knows each monster's level. */
const levelOf = (id) => Common.core.CacheDefinitions.getNpc(Things.npc(id))?.combatLevel ?? 1;

const HEALTH = 0.8;
/** The hardest blow of a monster of this level. */
const mostDamage = (level) => Math.max(1, Math.round(1 + level / 10));

/** Tells the server how strong a monster is and how it moves. */
function describe(id, { style = "melee", anims, level = levelOf(id), health = Math.round(level * HEALTH) + 1, most = mostDamage(level), speed = 4, slayer = 0, aggressive = true, range = 1, guard = {} }) {
  const { NpcDefinition, CombatType } = Common.core;
  const definition = NpcDefinition.forId(Things.npc(id));
  const skill = Math.max(1, Math.round(level * 0.9)), armour = Math.round(level * 0.35);
  const guarded = (kind) => Math.round(armour * (guard[kind] ?? 1));
  Object.assign(definition, {
    hitpoints: Math.max(3, health), maxHit: most, attackSpeed: speed, aggressive, aggressiveTolerance: false, attackable: true, slayerLevel: slayer,
    attackAnim: Things.anim(anims[0]), defenceAnim: Things.anim(anims[1]), deathAnim: Things.anim(anims[2]), deathTicks: 3,
    attackType: { melee: CombatType.MELEE, ranged: CombatType.RANGED, magic: CombatType.MAGIC }[style], attackRange: range,
    stats: [skill, skill, Math.round(skill * 0.8), skill, skill, armour, 0, armour, 0, armour, guarded("melee"), guarded("melee"), guarded("melee"), guarded("magic"), guarded("ranged")],
    combatFollowDistance: 16, respawn: -1,
  });
  definition.setHuntRange?.(12);
}

/** Steel stops blades but not spells, leather stops spells but not blades, and robes stop arrows least. */
const GUARD = {
  forgottenWarrior: { melee: 1.6, ranged: 1.3, magic: 0 }, forgottenRanger: { melee: 0.3, ranged: 1.2, magic: 1.5 }, forgottenMage: { melee: 0.6, ranged: 0, magic: 1.6 },
  skeletonArcher: { melee: 0.4 }, skeletonMage: { ranged: 0.4 }, rebornMage: { ranged: 0.3 }, rebornWarrior: { magic: 0.3 }, necromancer: { ranged: 0.3 }, iceWarrior: { magic: 0.5 }, earthWarrior: { magic: 0.5 },
};
const REACH = { ranged: 8, magic: 8 };

function prepare() {
  for (const [id, species] of speciesOf) {
    const level = levelOf(id);
    const dragon = species.breath ? 1.5 : 1;
    describe(id, {
      style: species.style, anims: species.anims, level, slayer: species.slayer, guard: GUARD[species.name], health: Math.round(level * HEALTH * dragon) + 1,
      range: REACH[species.style] ?? (species.breath || species.also ? 8 : 1),
    });
  }
}

// ---- turns ----

/** A spell: [animation, on the caster, in the air, on the target]. */
function cast(npc, target, [anim, starts, flies, lands]) {
  Common.animate(npc, anim);
  Common.show(npc, starts);
  return Common.shoot(npc, target, { style: "magic", flies, lands, landsHigh: 100 });
}

/** Forgotten mages know more the stronger they are, and now and then weaken or hold instead of hurting. */
function mageTurn(npc, target, level) {
  if (Common.oneIn(6)) {
    const player = target.isPlayer?.() ? target.getAsPlayer() : null;
    if (player && Common.chance(0.5)) {
      const { skill, by, spell } = Common.pick(WEAKEN);
      const hit = cast(npc, target, spell);
      if (hit.isAccurate?.()) player.getSkillManager().decreaseCurrentLevel(Common.skill(skill), Math.ceil(Common.levelNow(player, skill) * by), 1);
      return [];
    }
    if (level >= 20) {
      const { hold, spell } = STUN[level >= 80 ? 2 : level >= 50 ? 1 : 0];
      const hit = cast(npc, target, spell);
      if (hit.isAccurate?.()) Common.core.CombatFactory.freezeTicks(target, hold, "You have been held in place!", npc);
      return [];
    }
  }
  const best = Math.min(SPELLS.length - 1, Math.floor(level / 8) + 3);
  return [cast(npc, target, SPELLS[best - Common.below(4)])];
}

/** Dragons breathe over everything near them. A dragonfire shield takes most of it. */
const SHIELD = 16933;
function breathe(npc, target, breath) {
  const player = target.isPlayer?.() ? target.getAsPlayer() : null;
  const close = Common.gapBetween(npc, target) <= 1 && breath.close;
  Common.animate(npc, close ? close[0] : breath.anim);
  if (close) Common.show(npc, close[1]);
  const level = npc.getDefinition().getCombatLevel();
  const shielded = player && wearsShield(player);
  const burn = Common.below(Math.round((shielded ? 3 : 14) + (level / 10) * (shielded ? 0.4 : 2)) + 1);
  if (player) Common.message(player, shielded ? "Your shield absorbs most of the dragon's fiery breath!" : "You're horribly burnt by the dragon's fire!");
  const ticks = close ? 1 : Math.max(1, Math.ceil(Common.gapBetween(npc, target) / 3));
  if (!close) Common.shoot(npc, target, { style: "magic", flies: breath.flies });
  Common.later(ticks, () => { if (npc.getPrivateArea?.() === target.getPrivateArea?.()) Common.hurt(target, burn); });
  return [];
}
function wearsShield(player) {
  const shield = player.getEquipment().getItems()[Common.core.Equipment.SHIELD_SLOT];
  return shield?.getId() === Things.item(SHIELD) || /anti-?dragon|dragonfire/i.test(shield?.getDefinition()?.getName() ?? "");
}

function turn(npc, target) {
  const id = Things.oldNpc(npc.getId());
  const species = speciesOf.get(id);
  if (!species) return [];
  const level = npc.getDefinition().getCombatLevel();
  const near = Common.gapBetween(npc, target) <= 1;
  if (species.breath && (!near || Common.oneIn(4))) {
    if (species.also && Common.oneIn(2)) return shootStyle(npc, target, species.also.style, species.also.anim, species.also.shoots);
    return breathe(npc, target, species.breath);
  }
  if (species.casts) return mageTurn(npc, target, level);
  if (species.also && (!near || Common.oneIn(2))) return shootStyle(npc, target, species.also.style, species.also.anim, species.also.shoots);
  if (species.style !== "melee") return shootStyle(npc, target, species.style, species.anims[0], species.shoots);
  Common.animate(npc, species.anims[0]);
  const hit = Common.strike(npc, target);
  if (species.poison && hit.isAccurate?.() && Common.oneIn(4)) Common.core.CombatFactory.poisonEntity(target, Math.max(2, Math.round(level / 12)));
  if (species.drains && hit.getTotalDamage?.() > 0) npc.heal(Math.floor(hit.getTotalDamage() / 2));
  return [hit];
}
function shootStyle(npc, target, style, anim, [starts, flies, lands]) {
  Common.animate(npc, anim);
  Common.show(npc, starts, style === "ranged" ? 90 : 0);
  return [Common.shoot(npc, target, { style, flies, lands, landsHigh: style === "magic" ? 100 : 0, height: 35 })];
}

function attach(api) {
  const { CombatMethod, CombatType } = Common.core;
  const types = { melee: CombatType.MELEE, ranged: CombatType.RANGED, magic: CombatType.MAGIC };
  for (const style of ["melee", "ranged", "magic"]) {
    const ids = [...speciesOf].filter(([, species]) => species.style === style).map(([id]) => Things.npc(id));
    api.registerNpcCombatMethodProvider(ids, class DungeonCombat extends CombatMethod {
      type() { return types[style]; }
      hits(npc, target) { return turn(npc, target); }
      attackDistance(npc) {
        const species = speciesOf.get(Things.oldNpc(npc.getId()));
        return REACH[style] ?? (species?.breath || species?.also ? 7 : 1);
      }
    }, { singleton: true });
  }
}

// ---- who lives in a room ----

/** For each species of a theme, its numbers from the weakest up. */
const ladders = new Map();
function ladder(name, table) {
  const key = `${name}`;
  if (!ladders.has(key)) ladders.set(key, table[name].ids.map((id) => ({ id, level: levelOf(id) })).sort((a, b) => a.level - b.level));
  return ladders.get(key);
}

/** The monster of a species nearest a level, a random one of those that share it. */
function nearest(name, wanted, table = SPECIES) {
  const rungs = ladder(name, table);
  const distance = Math.min(...rungs.map((rung) => Math.abs(rung.level - wanted)));
  return Common.pick(rungs.filter((rung) => Math.abs(rung.level - wanted) === distance)).id;
}

/** A band of monsters for one room, together worth about `total` levels and none above `most`. */
function band(theme, total, most, count) {
  const here = Object.keys(SPECIES).filter((name) => SPECIES[name].themes.includes(theme) && ladder(name, SPECIES)[0].level <= most * 1.1);
  const out = [];
  let left = total;
  for (let i = 0; i < count && left > 0; i++) {
    const share = left / (count - i);
    const wanted = Math.max(1, Math.min(most, share * (0.75 + Math.random() * 0.5)));
    const id = nearest(Common.pick(here), wanted);
    out.push(id);
    left -= levelOf(id);
  }
  return out;
}

/** A creature that takes Slayer, now and then: never one that nobody here can hurt. */
function slayerCreature(theme, slayerLevel) {
  const open = Object.values(SLAYER).filter((one) => one.themes.includes(theme) && one.slayer <= slayerLevel);
  let roll = Common.below(open.reduce((sum, one) => sum + one.share, 0));
  for (const one of open) if ((roll -= one.share) < 0) return one.ids[0];
  return null;
}

module.exports = { prepare, attach, describe, band, slayerCreature, levelOf, nearest, turn, cast, shootStyle, wearsShield };
