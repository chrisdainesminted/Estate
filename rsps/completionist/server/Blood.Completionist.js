/** The Keeper of Blood. The shades of those he killed come for him every night in a graveyard near Canifis. Stand by him for one night, and beat the one who killed him. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Place = require("./Place.Completionist");
const Folk = require("./Folk.Completionist");
const Area = require("./Area.Completionist");
const { fire } = require("./Shadow.Completionist");
const { runeOf } = require("./Rules.Completionist");

const KEY = "blood", { keeper: NAME } = runeOf(KEY);
/** Where he stands in the world, and the same graveyard as a copy: its south-west corner, and where the shades come from. */
const HOME = [3573, 3529], CORNER = [3544, 3496], STAND = [3575, 3530], ARRIVAL = [3575, 3528], FROM = [[3566, 3530], [3585, 3530], [3575, 3538], [3577, 3523], [3565, 3536], [3586, 3524], [3580, 3536]];
const SEES = 15, LOST = 24, HEALTH = 500, BREATH = 6;
/** What each kind can take and do. */
const KINDS = {
  [Place.SHADE]: { health: 70, most: 12, speed: 4, skill: 120, armour: 40, level: 84 }, [Place.HUNTER]: { health: 110, most: 22, speed: 4, skill: 190, armour: 60, level: 112 },
  [Place.LEECH]: { health: 45, most: 0, speed: 4, skill: 60, armour: 0, level: 40 }, [Place.SLAYER]: { health: 600, most: 28, speed: 5, skill: 200, armour: 50, level: 312 },
};
const { SHADE, HUNTER, SLAYER, LEECH } = Place;
/** Their own shape is as black as the night there, so a tint tells them apart: ash, violet, fresh blood and old. It lasts eleven minutes. */
const tint = (hue, saturation, lightness, weight) => ({ startCycle: 0, endCycle: 32_000, hue, saturation, lightness, weight });
const TINTS = { [SHADE]: tint(0, 1, 40, 60), [HUNTER]: tint(48, 4, 46, 75), [LEECH]: tint(0, 7, 56, 100), [SLAYER]: tint(0, 7, 38, 95) };
const WAVES = [[SHADE, SHADE, SHADE, SHADE], [SHADE, SHADE, HUNTER, SHADE, SHADE], [SHADE, HUNTER, SHADE, SHADE, HUNTER, SHADE]];
const BITE = [4, 9], BOLT = [8, 15], DRINK = 60, POOL_TICKS = 3, SWIRL = 382, HIT = 377, FLIES = 378;
const MEETING = [
  "Keep your distance. I have killed people for coming closer than that.",
  ["me", "You're the Keeper of Blood. I need your rune."],
  "I put blood in the spring, and it gave me an army's strength. I never lost a fight. Then the ones I killed came back.",
  "They come every night. And with them the one who killed me, for he had been killed by me first. I can't leave, and I can't win.",
  "Stand by me for one night. Bring me through it, and the rune is yours.",
];
const THANKS = ["It's quiet. I had forgotten what that sounds like.", "You fight like I did. Remember what it brought me: whoever takes enough lives is never alone again.", ["me", "Who stands at the spring?"], "The only one I never dared to fight."];

let story, Vigil = null;
/** player -> his ghost in the world, as they see it. */
const ghosts = new Map();

const areaClass = () => Vigil ??= class NightWatch extends Area.base() {
  constructor(player) {
    super(CORNER, [HOME[0], HOME[1] - 1]);
    Object.assign(this, { player, wave: -1, foes: new Set(), rest: BREATH, ticks: 0 });
  }
  getName() { return "Graveyard by night"; }
  isMulti() { return true; }
  here([x, y]) { return [x - CORNER[0], y - CORNER[1]]; }
  begin() {
    const keeper = this.keeper = this.spawn(Place.BLOOD, this.here(STAND));
    keeper.setMaxHitpoints(HEALTH).setHitpoints(HEALTH);
    keeper.setScriptedMovement(true);
    keeper.forceChat("They're coming. Don't let them touch me!");
    this.player.sendMessage("<col=a01010>Keep the shades away from the keeper: one that you hit leaves him alone and turns on you. If he falls, or you do, you can try again.</col>");
    Common.everyTick(() => this.tick());
  }
  foe(id, at) {
    const npc = this.spawn(id, this.here(at)), kind = KINDS[id];
    npc.setMaxHitpoints(kind.health).setHitpoints(kind.health);
    npc.vigil = this;
    npc.wait = 0;
    npc.fade(0, { from: 255, endCycles: 30 });
    this.foes.add(npc);
    Common.later(1, () => { if (!this.finished && npc.getHitpoints() > 0) npc.tint(TINTS[id]); });
    // Hunters and the big one go for the player; the rest only want the keeper, or their master.
    if (id === HUNTER || id === SLAYER) Common.later(1, () => { if (!this.finished && npc.getHitpoints() > 0) npc.getCombat().attack(this.player); });
    else npc.setScriptedMovement(true);
    return npc;
  }
  tick() {
    if (this.finished || this.isDestroyed()) return false;
    this.ticks++;
    if (this.done) return true;
    for (const npc of this.foes) if (npc.getHitpoints() > 0 && [SHADE, LEECH].includes(npc.getId())) this.creep(npc);
    if (this.foes.size || this.coming > 0) { if (this.master && this.ticks % 9 === 0) this.bolt(); return true; }
    if (--this.rest > 0) return true;
    this.rest = BREATH;
    this.next();
    return true;
  }
  next() {
    const { keeper } = this;
    if (++this.wave > WAVES.length) return void this.won();
    if (this.wave) { keeper.setHitpoints(Math.min(HEALTH, keeper.getHitpoints() + HEALTH / 2)); keeper.showHealthBar?.(); }
    if (this.wave === WAVES.length) {
      this.master = this.foe(SLAYER, FROM[3]);
      this.leeches = 0;
      this.master.forceChat("You again. I remember your blood.");
      return void keeper.forceChat("That's him! That's the one who killed me!");
    }
    this.player.sendMessage(`<col=a01010>${["The first shades climb out of the ground.", "More of them. Some have seen you.", "The whole graveyard wakes!"][this.wave]}</col>`);
    WAVES[this.wave].forEach((id, i) => (i ? Common.later(i * 3, () => { this.coming--; if (!this.finished) this.foe(id, FROM[(i + this.wave * 2) % FROM.length]); }) : this.foe(id, FROM[(this.wave * 2) % FROM.length])));
    this.coming = WAVES[this.wave].length - 1;
  }
  /** One shade on its way to the keeper, or some old blood on its way to the big one. */
  creep(npc) {
    const to = npc.getId() === LEECH ? this.master : this.keeper;
    if (!to || to.getHitpoints() <= 0) return;
    // A shade that has been hit has found somebody better to hate.
    if (npc.getId() === SHADE && npc.getCombat().getTarget()) return void npc.setScriptedMovement(false);
    if (Common.gapBetween(npc, to) > 1) { if (this.ticks % 2 === 0) Common.core.PathFinder.calculateWalkRoute(npc, to.getLocation().getX(), to.getLocation().getY(), true); return; }
    npc.getMovementQueue().reset();
    npc.setPositionToFace(to.getLocation());
    if (npc.getId() === LEECH) {
      to.setHitpoints(Math.min(to.getMaxHitpoints(), to.getHitpoints() + DRINK));
      to.performGraphic(new Common.core.Graphic(HIT));
      to.forceChat("More!");
      this.foes.delete(npc);
      return void this.dismiss(npc);
    }
    if (npc.wait-- > 0) return;
    npc.wait = KINDS[SHADE].speed - 1;
    npc.performAnimation(new Common.core.Animation(1284));
    this.harm(Common.between(...BITE));
  }
  harm(amount) {
    const { keeper, player } = this;
    if (this.done || this.finished) return;
    if (amount >= keeper.getHitpoints()) {
      this.done = true;
      keeper.forceChat("Not... again...");
      player.sendMessage("<col=a01010>The keeper sinks into the ground, as every night. Talk to him to try again.</col>");
      return void Common.later(3, () => { if (!this.finished) Area.leave(player); });
    }
    const before = keeper.getHitpoints();
    Common.hurt(keeper, amount);
    // He warns once each time another quarter of him is gone.
    if (Math.ceil((before / HEALTH) * 4) > Math.ceil(((before - amount) / HEALTH) * 4)) keeper.forceChat(Common.pick(["Get them off me!", "I can't hold them!", "Here! Help me!"]));
  }
  bolt() {
    const { master, keeper } = this;
    if (master.getHitpoints() <= 0) return;
    new Common.core.Projectile(master.getLocation(), keeper.getLocation(), keeper, FLIES, 20, 60, 60, 30, this).sendProjectile();
    Common.later(2, () => this.harm(Common.between(...BOLT)));
  }
  /** One attack of the big one. Answers the hits. */
  turn(npc, target) {
    npc.attacks = (npc.attacks ?? 0) + 1;
    const share = npc.getHitpoints() / npc.getMaxHitpoints();
    if (this.leeches < 2 && share < [0.66, 0.33][this.leeches]) {
      this.leeches++;
      npc.forceChat("Old blood, come back to me!");
      this.player.sendMessage("<col=a01010>Old blood crawls towards him. Stop it, or he drinks it!</col>");
      for (const at of [FROM[0], FROM[1], FROM[2], FROM[6]].slice(0, 2 + this.leeches)) this.foe(LEECH, at);
    }
    if (npc.attacks % 3 === 0) this.pools(npc);
    if (Common.gapBetween(npc, target) <= 1 && npc.attacks % 4) { npc.performAnimation(new Common.core.Animation(1284)); return [Common.strike(npc, target)]; }
    npc.performAnimation(new Common.core.Animation(1284));
    return [fire(npc, target, "magic", FLIES, HIT)];
  }
  /** Blood wells up under the player and beside them, and what it takes the big one drinks. */
  pools(npc) {
    const { player } = this, middle = player.getLocation().clone(), way = Common.pick([[1, 0], [0, 1]]), tiles = [-1, 0, 1].map((i) => middle.transform(way[0] * i, way[1] * i));
    const mark = (id) => { for (const tile of tiles) player.getPacketSender().sendGraphic(new Common.core.Graphic(id), tile); };
    mark(379);
    Common.later(POOL_TICKS, () => {
      if (this.finished || this.done || npc.getHitpoints() <= 0) return;
      mark(SWIRL);
      if (!tiles.some((tile) => tile.equals(player.getLocation()))) return;
      const amount = Common.between(14, 26);
      Common.hurt(player, amount);
      npc.setHitpoints(Math.min(npc.getMaxHitpoints(), npc.getHitpoints() + amount));
    });
  }
  fell(npc) {
    if (!this.foes.delete(npc) || this.finished) return;
    if (npc !== this.master) return;
    // What is left of his blood dries up with him.
    this.master = null;
    for (const one of [...this.foes]) { this.foes.delete(one); this.dismiss(one); }
    this.won();
  }
  won() {
    if (this.done) return;
    this.done = true;
    this.through = true;
    this.keeper.forceChat("It is over...");
    Common.later(4, () => { if (!this.finished) this.thank(); });
  }
  thank() {
    const { player } = this;
    Folk.talk(player, Place.BLOOD, NAME, [...THANKS, ...Folk.lesson(runeOf(KEY))], () => { if (Area.areaOf(player) === this) { Area.leave(player); story.found(player, KEY); } });
  }
  died(player) {
    player.moveTo(this.outside());
    player.sendMessage("The shades take you, and you wake beside his grave with all you had. Talk to him to try again.");
  }
};

const near = (player, far) => player.getLocation().getZ() === 0 && !player.getPrivateArea() && Folk.steps(player.getLocation(), HOME) <= far;
function leave(player) { Folk.vanish(ghosts.get(player)); ghosts.delete(player); }
function tick(player) {
  if (ghosts.has(player)) { if (!near(player, LOST)) leave(player); } else if (near(player, SEES)) ghosts.set(player, Folk.appear(player, Place.BLOOD, HOME));
}
function click(player, npc) {
  const watch = Area.areaOf(player);
  if (watch?.through && watch.keeper === npc) return void watch.thank();
  if (ghosts.get(player) !== npc) return;
  Folk.talk(player, Place.BLOOD, NAME, player.metBlood ? ["Another night. Stand by me?"] : MEETING, () => {
    player.metBlood = true;
    Common.api.sendMultiChatboxPrompt(player, "Stand by him for the night? A death here is safe.", "I'm ready.", () => {
      if (ghosts.get(player) !== npc || !near(player, LOST)) return;
      const area = new (areaClass())(player);
      leave(player);
      if (Area.enter(player, area, area.here(ARRIVAL))) area.begin();
    }, "Not yet.", () => {});
  });
}

function attach(api, given) {
  story = given;
  const { CombatMethod, CombatType, NpcDefinition } = api.core;
  api.onServerStartup(() => {
    for (const [id, { health, most, speed, skill, armour, level }] of Object.entries(KINDS)) Object.assign(NpcDefinition.forId(+id), {
      hitpoints: health, maxHit: most, attackSpeed: speed, aggressive: false, attackable: true, slayerLevel: 0, attackAnim: 1284, defenceAnim: 1283, deathAnim: 1285, deathTicks: 3,
      attackType: CombatType.MELEE, attackRange: 1, stats: [skill, skill, Math.round(skill * 0.7), skill, skill, armour, 0, armour, 0, armour, armour, armour, armour, armour, armour], combatFollowDistance: 40, respawn: -1, combatLevel: level,
    });
  });
  api.registerNpcCombatMethodProvider([SLAYER], class BloodCombat extends CombatMethod {
    type() { return CombatType.MAGIC; }
    hits(npc, target) { return npc.vigil?.turn(npc, target) ?? []; }
    attackDistance() { return 7; }
    canAttackInPlace() { return false; }
  }, { singleton: true });
  api.onNpcDeath(({ npc }) => npc?.vigil?.fell(npc));
  api.onPlayerLogout(({ player }) => leave(player));
}

module.exports = { KEY, HOME, NAME, MEETING, THANKS, WAVES, KINDS, tick, click, leave, attach, areaClass };
