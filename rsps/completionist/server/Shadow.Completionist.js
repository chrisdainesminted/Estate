/** Somebody's own shadow: how it takes after them, and how it fights. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const { STAFF_LOOK } = require("./Rules.Completionist");
const Place = require("./Place.Completionist");

/** A monster's shapes are sent with numbers below this. */
const MOST_MODEL = 65_536;
/** The parts of a body by their place in a player's look, and the place of what is worn that hides each. */
const PARTS = [[1, 8], [2, 4], [3, 6], [4, 9], [5, 7], [6, 10], [7, 11]];
const STATS = { health: 750, most: 32, speed: 5, level: 126 };
/** Dark violet over everything, for so many ticks at a time. The client counts in steps of 20 ms, and no further than 32,767, and the weight ends at 127. */
const DARK = { startCycle: 0, endCycle: 32_000, hue: 48, saturation: 2, lightness: 10, weight: 118 }, DARK_TICKS = 900;
/** It changes to the other style after so many attacks, and leaves darkness on the floor every so many. */
const TURNS = 5, POOLS = 3, POOL_TICKS = 3;
const MAGIC = { anim: 1979, flies: 378, lands: 383 }, ARROW = { flies: 1101, lands: 1103 }, SWIRL = 379, BURST = 382;
const FAR = 8;

/**
 * The shapes and colours of somebody and all they wear. `look` is their sex and body parts, `worn` the items they show;
 * `itemOf(id)` and `kitOf(id)` answer what the game knows of an item and a body part.
 */
function lookOf(look, worn, itemOf, kitOf) {
  const items = worn.filter((id) => id > 0).map(itemOf).filter(Boolean), woman = look[0] === 1;
  const hidden = new Set(items.flatMap(({ wearPos, wearPos2, wearPos3 }) => [wearPos, wearPos2, wearPos3]));
  const body = PARTS.filter(([, place]) => !hidden.has(place)).flatMap(([part]) => kitOf(look[part])?.modelIds ?? []);
  const clothes = items.flatMap((item) => (woman ? [item.femaleModel, item.femaleModel1, item.femaleModel2] : [item.maleModel, item.maleModel1, item.maleModel2]));
  const colours = new Map();
  for (const { recolorFrom, recolorTo } of items) recolorFrom?.forEach((from, i) => { if (!colours.has(from)) colours.set(from, recolorTo[i]); });
  return {
    models: [...body, ...clothes].map((id) => STAFF_LOOK[id] ?? id).filter((id) => id > 0 && id < MOST_MODEL),
    recolours: [...colours].slice(0, 255).map(([from, to]) => ({ from, to })),
  };
}
/** The style somebody fights in, going by what they hold, and the one their shadow changes to and back. */
const other = (style) => (style === "magic" ? "ranged" : "magic");

/** An attack through the air, with the game's own effects. Answers the hit. */
function fire(npc, target, style, flies, lands) {
  const { Projectile, Graphic, PendingHit } = Common.core, delay = 41, arrives = delay + 10 + 5 * Math.max(1, Common.gapBetween(npc, target));
  new Projectile(npc.getLocation(), target.getLocation(), target, flies, delay, arrives, 40, 30, npc.getPrivateArea()).sendProjectile();
  target.performGraphicInSlot(1, Graphic.delayed(lands, arrives, 0));
  return new PendingHit(npc, target, Common.styleOf(style), Projectile.ticksToLand(arrives));
}

class Shadow {
  /** `won(player)` once it is beaten. */
  constructor(player, area, { won }) {
    Object.assign(this, { player, area, won, attacks: 0, over: false, ticks: 0 });
    const { core, api } = Common, [x, y] = Place.FRONT, at = area.at(x, y), combat = core.CombatFactory.getMethod(player).type(), { CombatType } = core;
    this.own = combat === CombatType.MAGIC ? "magic" : combat === CombatType.RANGED ? "ranged" : "melee";
    this.style = this.own;
    const npc = this.npc = api.spawnNpc({ id: Place.SHADOW, x: at.getX(), y: at.getY(), z: 0, wanderRadius: 0 });
    npc.__skipDefaultRespawn = true;
    npc.shadowOf = this;
    area.add(npc);
    npc.setMaxHitpoints(STATS.health).setHitpoints(STATS.health);
    const look = {
      ...lookOf(player.getAppearanceLook(), player.getAppearanceEquipmentIds(), (id) => core.CacheDefinitions.getItem(id), (id) => core.CacheDefinitions.getIdentKits()[id]),
      name: `${player.getDisplayName()}'s shadow`, combatLevel: STATS.level,
    };
    const weapon = player.getEquipment().getItems()[3]?.getDefinition?.();
    // The player's game has to know of it before it can change its look.
    this.dress = () => {
      npc.setTypeCustomisation(look).setBaseAnimations({ idle: weapon?.getStandAnim?.() ?? 808, walk: weapon?.getWalkAnim?.() ?? 819 });
      npc.tint(DARK);
    };
    this.dress();
    Common.later(1, () => { if (this.going) this.dress(); });
    this.swing = player.getAttackAnim(npc);
    npc.performGraphic(new core.Graphic(BURST));
    npc.forceChat("Everything you are, I am.");
    Common.later(2, () => { if (this.going) npc.getCombat().attack(player); });
    Common.everyTick(() => this.tick());
  }
  get going() { return !this.over && !this.area.isDestroyed() && this.npc.getHitpoints() > 0 && this.player.getPrivateArea?.() === this.area; }
  get reach() { return this.style === "melee" ? 1 : FAR; }
  tick() {
    if (this.over) return false;
    if (!this.going && this.npc.getHitpoints() > 0) { this.end(); return false; }
    if (++this.ticks % DARK_TICKS === 0) this.npc.tint(DARK);
    return true;
  }
  /** Takes it away, beaten or not. */
  end() {
    if (this.over) return;
    this.over = true;
    this.area.detach(this.npc);
    Common.api.removeNpc(this.npc);
  }
  beaten() {
    if (this.over) return;
    this.over = true;
    this.won(this.player);
  }

  /** One attack. Answers the hits it brings. */
  turn(target) {
    const { npc } = this;
    if (++this.attacks % TURNS === 0) {
      this.style = this.style === this.own ? other(this.own) : this.own;
      npc.forceChat({ melee: "Steel!", ranged: "Arrows!", magic: "Shadows!" }[this.style]);
    }
    if (this.attacks % POOLS === 0) this.pools();
    const { style } = this;
    if (style === "melee") { npc.performAnimation(new Common.core.Animation(this.swing)); return [Common.strike(npc, target)]; }
    const { anim, flies, lands } = style === "magic" ? MAGIC : { ...ARROW, anim: this.own === "ranged" ? this.swing : 426 };
    npc.performAnimation(new Common.core.Animation(anim));
    return [fire(npc, target, style, flies, lands)];
  }
  /** Darkness gathers under the player, and more of it around them once the shadow is hurt: it bites whoever is still there. */
  pools() {
    const { player } = this, middle = player.getLocation().clone(), hurt = this.npc.getHitpoints() < this.npc.getMaxHitpoints() / 2;
    const tiles = hurt ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => middle.transform(x, y)) : [middle];
    this.mark(tiles, SWIRL);
    Common.later(POOL_TICKS, () => {
      if (!this.going) return;
      this.mark(tiles, BURST);
      if (tiles.some((tile) => tile.equals(player.getLocation()))) Common.hurt(player, Common.between(12, hurt ? 28 : 20));
    });
  }
  mark(tiles, id) { for (const tile of tiles) this.player.getPacketSender().sendGraphic(new Common.core.Graphic(id), tile); }
}

function attach(api) {
  const { CombatMethod, CombatType, NpcDefinition } = api.core;
  api.onServerStartup(() => {
    const { health, most, speed, level } = STATS, skill = 220, armour = 90;
    Object.assign(NpcDefinition.forId(Place.SHADOW), {
      hitpoints: health, maxHit: most, attackSpeed: speed, aggressive: false, attackable: true, slayerLevel: 0, attackAnim: 422, defenceAnim: 424, deathAnim: 836, deathTicks: 4,
      attackType: CombatType.MELEE, attackRange: 1, stats: [skill, skill, 180, skill, skill, armour, 0, armour, 0, armour, armour, armour, armour, armour, armour], combatFollowDistance: 40, respawn: -1, combatLevel: level,
    });
  });
  api.registerNpcCombatMethodProvider([Place.SHADOW], class ShadowCombat extends CombatMethod {
    type() { return CombatType.MAGIC; }
    hits(npc, target) { return npc.shadowOf?.turn(target) ?? []; }
    attackDistance(npc) { return npc.shadowOf?.reach ?? 1; }
    canAttackInPlace() { return false; }
  }, { singleton: true });
  api.onNpcDeath(({ npc }) => npc?.shadowOf?.beaten());
}

module.exports = { Shadow, attach, lookOf, other };
