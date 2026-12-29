/** Skarn's bow: it needs no arrows, and shoots a little faster on rapid, as any short bow. */
const { SKARN } = require("./Rules.WorldBoss");

const BOW = SKARN.gear.find(({ name }) => name === "Skarn's bow").item;
/** Ticks for a shot, how far, and the game's own red arrow: on the bow, and in the air. */
const TICKS = 5, REACH = 10, ARROW = { start: 1923, flight: 1922 };

function attach(api) {
  const { Ammunition, RangedWeapon, RangedWeaponType, Graphic, GraphicHeight } = api.core;
  const bow = new RangedWeapon([BOW], [new Ammunition(BOW, new Graphic(ARROW.start, 0, GraphicHeight.HIGH), ARROW.flight, 0)], RangedWeaponType.SHORTBOW);
  const isOurs = (player) => player.getCombat().getRangedWeapon() === bow;
  api.registerRangedAmmoHandler({ checkAmmo: (player) => (isOurs(player) ? true : null), decrementAmmo: isOurs });
  api.registerWeaponProfile({ itemIds: [BOW], attackSpeed: TICKS, attackDistance: REACH });
}

module.exports = { attach, BOW };
