/** Rocks, trees, plants, chests and fishing spots: which of them a room gets, how good, and where. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Goods = require("./Goods.Dungeoneering");

const CHANCE = 1 / 3;
/** Along each wall: where it starts, which way it runs, and the way things on it face. */
const WALLS = [
  { x: 14, y: 1, along: [0, 1], face: 0 }, { x: 1, y: 1, along: [1, 0], face: 1 },
  { x: 1, y: 1, along: [0, 1], face: 2 }, { x: 1, y: 14, along: [1, 0], face: 3 },
];
const KINDS = [
  { from: 5, skill: "THIEVING", ids: (theme) => () => Things.CHEST[theme], name: "chest", turned: 3 },
  { from: 4, skill: "FARMING", ids: (theme) => (tier) => Things.PLANT[theme] + 2 * tier, name: "plant" },
  { from: 3, skill: "MINING", ids: (theme) => (tier) => Things.ORE[theme] + 2 * tier, name: "ore" },
  { from: 2, skill: "WOODCUTTING", ids: (theme) => (tier) => Things.TREE[theme] + 2 * tier, name: "tree" },
];

function place(floor, room) {
  for (const { from, skill, ids, name, turned = 0 } of KINDS) {
    if (floor.complexity < from || !Common.chance(CHANCE)) continue;
    const best = Goods.materialTier(floor.most(skill));
    const tier = room.critical ? Math.max(0, best - Common.below(2)) : Common.below(10);
    for (let attempt = 0; attempt < 200; attempt++) {
      const wall = Common.pick(WALLS), step = Common.below(14);
      const x = wall.x + wall.along[0] * step, y = wall.y + wall.along[1] * step;
      const across = wall.along[0] ? x : y;
      if (across >= 6 && across <= 9) continue; // the way through the doors
      const at = floor.area.tile(room.x * 16 + x, room.y * 16 + y, 0);
      if (!floor.free(at)) continue;
      const object = floor.placeAt(ids(floor.theme)(tier), at, (wall.face + turned) & 3);
      (floor.resources ??= new Map()).set(object, { name, tier, left: name === "chest" ? 1 : Common.between(3, 8) });
      break;
    }
  }
  if (floor.complexity >= 2) {
    const { FISHING_SPOT, FISHING_SPOT_TILE } = require("./Floor.Dungeoneering");
    const marked = Things.object(FISHING_SPOT_TILE), spots = [];
    for (const x of [0, 1]) for (const y of [0, 1]) spots.push(...floor.area.getChunkObjects(0, room.x * 2 + x, room.y * 2 + y).filter((object) => object.getId() === marked));
    if (spots.length) {
      const spot = floor.spawn(room, FISHING_SPOT, Common.pick(spots).getLocation(), { calm: true, still: true, reach: 3 });
      if (spot) spot.dungeonFish = { tier: Math.max(0, Goods.materialTier(floor.most("FISHING")) - Common.below(3)), left: Common.between(10, 20) };
    }
  }
}

module.exports = { place };
