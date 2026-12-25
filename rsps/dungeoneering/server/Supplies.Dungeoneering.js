/** What a party is given, finds and can buy: the start table, monster drops and the smuggler's stall. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Goods = require("./Goods.Dungeoneering");

const { GEAR, TOOLS, RUNES } = Goods;
const { below, between, oneIn, pick } = Common;
/** Free gear stops at katagon; anything better has to be made. */
const BEST_FREE = 7;
const freeTier = (level) => Math.min(BEST_FREE, Goods.tierOf(level));
const SMUGGLER = 11226;

// ---- the start hall ----

function setTable(floor, base) {
  const { complexity } = floor;
  const lay = (id, amount = 1) => {
    const spot = below(10);
    const [x, y] = spot < 6 ? [between(9, 11), between(10, 11)] : spot < 8 ? [between(10, 11), 14] : [14, between(10, 11)];
    floor.drop(id, amount, floor.tile(base, x, y));
  };
  lay(TOOLS.pickaxe);
  lay(TOOLS.shield);
  if (complexity >= 2) { lay(TOOLS.coins, between(5000, 15000)); for (const tool of ["tinderbox", "hatchet", "rod", "shield"]) lay(TOOLS[tool]); }
  if (complexity >= 3) {
    lay(Goods.arrows(below(freeTier(floor.most("RANGED")) + 1)), between(90, 120));
    lay(RUNES.air, between(90, 120));
    lay(TOOLS.essence, between(90, 120));
    lay(TOOLS.knife);
    lay(TOOLS.hammer);
  }
  if (complexity >= 4) lay(TOOLS.needle);
  for (const _ of floor.party.members) {
    for (let i = between(7, 10); i > 0; i--) lay(Goods.cookedFish(below(8)));
    if (complexity >= 3) for (let i = between(1, 3); i > 0; i--) lay(pick(Object.values(GEAR))(below(BEST_FREE + 1)));
  }
  if (complexity >= 2) floor.spawn(base, SMUGGLER, floor.tile(base, 8, 8), { calm: true, still: true });
}

const COMPLEXITIES = [
  "Combat only. Armour and weapons are given.",
  "Fishing, Woodcutting, Firemaking and Cooking. Armour and weapons are given.",
  "Mining, weapon Smithing, Fletching and Runecrafting too. Armour is given.",
  "Armour Smithing, Hunter, textile Farming and Crafting too.",
  "Every skill, skill doors and a full smuggler's stall.",
  "Every skill, skill doors and challenge rooms.",
];

/** What a player starts with: their bound things, and gear on the simpler floors. */
function giveStart(player, floor, bound) {
  const { complexity } = floor;
  const inventory = player.getInventory();
  const give = (id, amount = 1) => inventory.addItem(Common.newItem(id, amount));
  give(Goods.KINSHIP);
  if (complexity >= 5 && floor.party.members[0] === player) give(Goods.GROUP_GATESTONE);
  for (const { id, amount } of bound) give(id, amount);
  const tier = (skill) => freeTier(Common.level(player, skill));
  if (complexity <= 3) {
    const defence = tier("DEFENCE"), magic = tier("MAGIC"), ranged = tier("RANGED");
    give(GEAR.platebody(defence));
    give(GEAR.platelegs(defence));
    give(GEAR.robeTop(Math.min(defence, magic)));
    give(GEAR.robeBottom(Math.min(defence, magic)));
    give(GEAR.leatherBody(Math.min(defence, ranged)));
    give(GEAR.chaps(Math.min(defence, ranged)));
    if (complexity <= 2) {
      const attack = tier("ATTACK");
      give(GEAR.rapier(attack));
      give(GEAR.battleaxe(attack));
      give(RUNES.air, between(90, 120));
      give(magic >= 6 ? RUNES.blood : magic >= 4 ? RUNES.death : magic >= 2 ? RUNES.chaos : RUNES.mind, between(90, 120));
      give(Common.level(player, "MAGIC") >= 10 ? Goods.EMPOWERED.fire : Goods.STAFFS.fire);
      give(GEAR.shortbow(ranged));
      give(Goods.arrows(ranged), between(90, 120));
    }
  }
  Common.message(player, `Floor ${floor.plan.floor}, complexity ${complexity}: ${COMPLEXITIES[complexity - 1]}`);
}

// ---- monster drops ----

const { speciesOf } = require("./Monsters.Dungeoneering");
/** Extra finds: [from which complexity, one in how many, what]. `tier` is the monster's own. */
const FINDS = [
  [1, 10, (tier) => [GEAR.dagger(below(Math.min(tier, 4) + 1)), 1]],
  [1, 5, () => [pick(Object.values(RUNES)), between(90, 120)]],
  [1, 10, () => [TOOLS.shield, 1]],
  [2, 5, (tier) => [Goods.branch(below(Math.min(tier, 4) + 1)), between(1, 10)]],
  [2, 5, () => [TOOLS.feather, between(10, 310)]],
  [2, 10, () => [TOOLS.rod, 1]],
  [2, 1, () => [TOOLS.coins, between(1000, 11000)]],
  [3, 5, (tier) => [Goods.ore(below(Math.min(tier, 4) + 1)), between(1, 10)]],
  [3, 5, () => [TOOLS.essence, between(10, 310)]],
  [4, 5, (tier) => [Goods.textile(below(Math.min(tier, 4) + 1)), between(1, 10)]],
  [4, 10, () => [TOOLS.bowstring, 1]],
  [4, 5, () => [TOOLS.thread, between(10, 310)]],
  [5, 5, (tier) => [Goods.tornBag(below(tier + 1)), 1]],
  [5, 5, (tier) => [Goods.grimy(below(Math.min(tier, 2) + 1)), between(1, 10)]],
  [5, 5, (tier) => [Goods.seed(below(Math.min(tier, 2) + 1)), between(1, 10)]],
  [5, 10, () => [TOOLS.vial, 1]],
];

function loot(floor, npc) {
  const id = Things.oldNpc(npc.getId());
  const species = speciesOf.get(id);
  if (!species) return;
  const size = npc.getSize?.() ?? 1;
  const tier = Goods.materialTier(npc.getDefinition().getCombatLevel());
  const at = npc.getLocation();
  const leave = (what, amount) => floor.drop(what, amount, at);
  if (species.bones !== false) leave(Goods.BONES[species.bones] ?? (size > 1 ? Goods.BONES.big : Goods.BONES.normal), 1);
  for (let i = between(0, 2); i > 0; i--) leave(Goods.cookedFish(below(Math.min(tier, 7) + 1)), 1);
  for (const [from, chance, what] of FINDS) if (floor.complexity >= from && oneIn(chance)) leave(...what(tier));
  if (floor.complexity >= 5 && oneIn(3)) leave(pick(Goods.CHARMS), size);
  for (const [item, chance] of species.drops ?? []) if (oneIn(chance)) leave(item, 1);
}

// ---- the smuggler ----

const PRICE = { tool: 800, vial: 50, feather: 10, thread: 20, essence: 60, rune: 30, trap: 1200 };
/** Raw materials get dearer by the tier; the smuggler keeps none of the best. */
const material = (tier) => 250 * (tier + 1) * (tier + 2);
function stock(complexity) {
  const out = [];
  const add = (id, amount, price) => out.push({ id: Things.item(id), amount, restockTicks: 1, price: Math.round(price) });
  if (complexity >= 2) {
    add(TOOLS.tinderbox, 5, PRICE.tool); add(TOOLS.hatchet, 5, PRICE.tool); add(TOOLS.rod, 5, PRICE.tool); add(TOOLS.feather, 1000, PRICE.feather);
    for (let tier = 0; tier < 5; tier++) add(Goods.rawFish(tier), 28, 60 * (tier + 1) ** 2);
    for (let tier = 0; tier < 5; tier++) add(Goods.branch(tier), 28, material(tier) / 3);
  }
  if (complexity >= 3) {
    add(TOOLS.pickaxe, 5, PRICE.tool); add(TOOLS.hammer, 5, PRICE.tool); add(TOOLS.knife, 5, PRICE.tool); add(TOOLS.essence, 1000, PRICE.essence);
    for (let tier = 0; tier < 5; tier++) add(Goods.ore(tier), 28, material(tier));
    for (const rune of ["air", "water", "earth", "fire", "mind"]) add(RUNES[rune], 1000, PRICE.rune);
  }
  if (complexity >= 4) {
    add(TOOLS.needle, 5, PRICE.tool); add(TOOLS.thread, 1000, PRICE.thread); add(TOOLS.bowstring, 50, 400);
    for (let tier = 0; tier < 5; tier++) add(Goods.textile(tier), 28, material(tier) / 2);
    for (let tier = 0; tier < 10; tier++) add(17756 + 2 * tier, 5, PRICE.trap * (tier + 1));
  }
  if (complexity >= 5) {
    add(TOOLS.vial, 100, PRICE.vial); add(TOOLS.pouch, 100, PRICE.vial); add(TOOLS.shard, 5000, 5);
    for (const extra of [17530, 17532, 17534, 17536]) add(extra, 28, 600);
    for (let tier = 0; tier < 3; tier++) add(Goods.seed(tier), 28, 300 * (tier + 1));
  }
  return out;
}
/** Shop numbers the world itself doesn't use. */
const SHOPS = 7_310;
const CURRENCY = "rusty coins";

function openStall(player, floor) {
  if (floor.complexity < 2) return Common.message(player, "The smuggler has nothing to sell on a floor this simple.");
  Common.core.ShopManager.open(player, SHOPS + floor.complexity, true);
}

function attach(api) {
  const { ShopManager, ShopDefinition } = api.core;
  api.registerItemShopCurrency(Things.item(TOOLS.coins), { name: CURRENCY, unit: "coins" });
  for (let complexity = 2; complexity <= 6; complexity++) {
    ShopManager.registerShop(new ShopDefinition(SHOPS + complexity, "Smuggler's stall", CURRENCY, stock(complexity), 1, 1, 1, "dungeoneering", { generalStore: true, buysAt: 300 }));
  }
}

module.exports = { setTable, giveStart, loot, openStall, attach, SMUGGLER, COMPLEXITIES };
