/**
 * How the third prestige's weapons fight. All three hit every
 * 1.2 seconds. The bow makes its own arrows and the staff casts a spell of its own, without runes.
 */
const path = require("path");
const { WEAPONS } = require("./Ranks.Prestige");

/** Game ticks between hits. A whip takes four. On Rapid the game itself takes one off a bow. */
const TICKS = 2, RAPID = 1;
const BOW_RANGE = 7, STAFF_RANGE = 7;
/** Blue, red and gold, as the weapons are: the graphics the game has for an arrow's flight and start… */
const ARROWS = { easy: [1934, 1935], normal: [1922, 1923], hard: [1932, 1933] };
/** …and our own for the staff's cast, bolt and impact: `prestige/shots.mjs` makes them. */
const BOLTS = { easy: [51001, 51002, 51003], normal: [51004, 51005, 51006], hard: [51007, 51008, 51009] };
const CAST = { animation: 1167, sound: 178, impactSound: 1460, height: 92, hitHeight: 50 };
const FLIGHT = { start: 51, base: 46, perTile: 10, from: 23, to: 9 };

const itemsOf = (id) => WEAPONS.find((weapon) => weapon.id === id).items;
/** The staff's hardest hit by Magic level, before the staff's own bonus: about what the longsword does by Strength. */
const staffHit = (magic) => Math.floor(0.5 + (magic + 8) / 5);

function registerBow(api) {
  const { Ammunition, RangedWeapon, RangedWeaponType, Graphic, GraphicHeight } = api.core;
  const bows = Object.entries(itemsOf("bow")).map(([rate, item]) => {
    const [flight, start] = ARROWS[rate];
    return new RangedWeapon([item], [new Ammunition(item, new Graphic(start, 0, GraphicHeight.HIGH), flight, 0)], RangedWeaponType.SHORTBOW);
  });
  const isOurs = (player) => bows.includes(player.getCombat().getRangedWeapon());
  // Nothing in the quiver is needed, and nothing is used.
  api.registerRangedAmmoHandler({ checkAmmo: (player) => (isOurs(player) ? true : null), decrementAmmo: isOurs });
  api.registerWeaponProfile({ itemIds: Object.values(itemsOf("bow")), attackSpeed: TICKS + RAPID, attackDistance: BOW_RANGE });
}

function registerStaff(api) {
  const { core } = api;
  const { definePoweredStaff, distance } = require(path.join(__dirname, "../../items/PoweredStaff"));
  for (const [rate, item] of Object.entries(itemsOf("staff"))) {
    const [cast, bolt, impact] = BOLTS[rate];
    const end = (from, to) => FLIGHT.base + Math.max(1, distance(from, to, core.CombatPosition)) * FLIGHT.perTile;
    const staff = definePoweredStaff(api, {
      name: "Dominion staff", called: "the Dominion staff", chargeless: true, pairs: [[item, item]],
      attackSpeed: TICKS, range: STAFF_RANGE,
      maxHit: (player) => staffHit(player.getSkillManager().getCurrentLevel(core.Skill.MAGIC)),
      spell: ({ Animation, Graphic, Projectile }) => ({
        castAnimation: () => new Animation(CAST.animation),
        startGraphic: () => new Graphic(cast, 0, CAST.height),
        castProjectile: (from, to) => Projectile.createProjectile(from, to, bolt, FLIGHT.start, end(from, to), FLIGHT.from, FLIGHT.to),
        endGraphic: () => new Graphic(impact, 0, CAST.hitHeight),
        castSound: () => CAST.sound,
        impactSound: () => CAST.impactSound,
      }),
    });
    api.registerCombatMethodResolver(staff.resolver);
    api.onCustomEvent("powered-staff:spell", staff.answerSpell);
  }
}

function registerWeapons(api) {
  api.registerWeaponProfile({ itemIds: Object.values(itemsOf("longsword")), attackSpeed: TICKS });
  registerBow(api);
  registerStaff(api);
}

module.exports = { registerWeapons, staffHit, ARROWS, BOLTS };
