/** Makes dungeon weapons and armour work: the levels they need, how each is held, and which arrows a bow takes. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const { gear, METALS } = require("./Gear.Dungeoneering");

/** Which of the world's own arrows each dungeon arrow flies like: [drawn on the bow, in the air]. */
const ARROWS = [[19, 10], [18, 9], [20, 11], [21, 12], [22, 13], [24, 15], [22, 13], [19, 10], [18, 9], [1385, 1384], [1116, 1120]];
/** A borrowed weapon of each kind, for how a blow and a block look. */
const LIKE = {
  battleaxe: 1375, longsword: 1303, rapier: 1289, dagger: 1215, warhammer: 1347, maul: 4153, "2h sword": 1319, spear: 1247, hatchet: 1359, pickaxe: 1275, staff: 1381, shortbow: 853, longbow: 851,
};
const KIND_OF_WEAPON = {
  BATTLEAXE: 1375, LONGSWORD: 1303, SWORD: 1289, DAGGER: 1215, WARHAMMER: 1347, MAUL: 4153, TWO_HANDED_SWORD: 1319, SPEAR: 1247, PICKAXE: 1275, STAFF: 1381, SHORTBOW: 853, LONGBOW: 851, CROSSBOW: 9185,
};
/** From the first dungeon item to the last, and the rewards for use anywhere. */
const RANGES = [[15700, 18420], [18508, 18510], [18819, 18830], [19669, 19669], [19846, 19896]];

function prepare() {
  const { ItemDefinition, WeaponInterfaces, Skill, CacheDefinitions } = Common.core;
  const bows = { shortbow: [], longbow: [] }, quivers = [];
  for (const [from, to] of RANGES) for (let old = from; old <= to; old++) {
    const id = Things.item(old);
    if (!CacheDefinitions.hasItem(id)) continue;
    const cached = CacheDefinitions.getItem(id);
    if (!cached?.name || cached.noteTemplate >= 0 || cached.wearPos === undefined || cached.wearPos < 0) continue;
    const found = gear(cached.name);
    if (!found) continue;
    const definition = ItemDefinition.forId(id);
    const requirements = new Array(Math.max(26, definition.getRequirements?.()?.length ?? 0)).fill(0);
    for (const [skill, level] of Object.entries(found.needs)) requirements[Skill[skill].getIndex()] = level;
    definition.requirements = requirements;
    if (found.weapon) {
      const like = ItemDefinition.forId(LIKE[found.kind] ?? KIND_OF_WEAPON[found.weapon]);
      Object.assign(definition, { weaponInterface: WeaponInterfaces[found.weapon] });
      for (const key of ["attackAnim", "blockAnim", "standAnim", "walkAnim", "runAnim", "standTurnAnim", "turn180Anim", "turn90CWAnim", "turn90CCWAnim", "equipSound"]) if (like[key] !== undefined) definition[key] = like[key];
    }
    if (found.kind === "arrows") (quivers[found.tier] ??= []).push(id);
    if (bows[found.kind] && found.tier !== null) (bows[found.kind][found.tier] ??= []).push(id);
  }
  arm(bows, quivers);
}

function arm(bows, quivers) {
  const { Ammunition, RangedWeapon, RangedWeaponType, Graphic } = Common.core;
  const ammunition = quivers.map((ids, tier) => ids.map((id) => new Ammunition(id, Graphic.delayed(ARROWS[tier][0], 0, 100), ARROWS[tier][1], 0)));
  for (const kind of ["shortbow", "longbow"]) bows[kind].forEach((ids, tier) => new RangedWeapon(ids, ammunition.slice(0, tier + 1).flat(), RangedWeaponType[kind.toUpperCase()]));
}

module.exports = { prepare, METALS };
