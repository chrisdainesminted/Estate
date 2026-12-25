/** Getting things out of a floor: ore, wood, plants, fish, chests, and crops in the patches. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Goods = require("./Goods.Dungeoneering");
const Work = require("./Work.Dungeoneering");
const { GATHER, CHEST_XP, CROPS, at } = require("./Recipes.Dungeoneering");

const { TOOLS } = Goods;
const EMPTY = { ore: "There's no ore left in these rocks.", tree: "There's nothing left of this tree.", plant: "There's nothing left to pick.", fish: "The fish have swum off." };
const range = (from, amount) => Array.from({ length: amount }, (_, i) => from + i);

/** Better tools and higher levels take less time over it. */
const odds = (player, skill, level, tool) => Math.min(0.9, 0.3 + (Common.levelNow(player, skill) - level) * 0.006 + tool * 0.025);

/** The resource that stands where an object does. */
const resourceAt = (floor, location) => [...(floor.resources ?? [])].find(([object]) => object.getLocation().equals(location));

function gather(player, floor, object) {
  const found = resourceAt(floor, object.getLocation());
  if (!found) return false;
  const [placed, resource] = found;
  if (resource.name === "chest") { openChest(player, floor, placed, resource); return true; }
  const { skill, id, xp } = GATHER[resource.name], level = at(resource.tier);
  if (!resource.left) { Common.message(player, EMPTY[resource.name]); return true; }
  const doing = { ore: "mine this rock", tree: "chop this tree", plant: "pick this" }[resource.name];
  if (!Work.skilled(player, skill, level, doing)) return true;
  const kind = { ore: "pickaxe", tree: "hatchet" }[resource.name];
  const tool = kind ? Work.bestTool(player, kind) : null;
  if (kind && !tool) { Common.message(player, `You need a ${kind} that you can use.`); return true; }
  if (!player.getInventory().getFreeSlots()) { Common.message(player, "Your pack is too full to hold any more."); return true; }
  Common.message(player, { ore: "You swing your pickaxe at the rock.", tree: "You swing your hatchet at the tree.", plant: "You start picking." }[resource.name]);
  Work.work(player, {
    every: 3, still: true, swing: () => (kind ? Common.animate(player, tool.anim) : Work.move(player, 2282)),
    step: () => {
      if (!resource.left) return false;
      if (!Common.chance(kind ? odds(player, skill, level, tool.tier) : 0.75)) return true;
      resource.left--;
      Work.give(player, id(resource.tier));
      Work.earn(player, skill, xp[resource.tier]);
      if (!resource.left) {
        // Every resource has its emptied self as the next number.
        const spot = placed.getLocation(), face = placed.getFace();
        floor.placeAt(Things.idOf(placed) + 1, spot, face);
        return false;
      }
      return player.getInventory().getFreeSlots() > 0;
    },
  });
  return true;
}

function fish(player, floor, npc) {
  const spot = npc.dungeonFish;
  if (!spot) return false;
  const { skill, id, xp } = GATHER.fish, level = at(spot.tier);
  if (!Work.skilled(player, skill, level, "fish here")) return true;
  if (!Work.has(player, TOOLS.rod)) { Common.message(player, "You need a fly fishing rod to fish here."); return true; }
  if (!Work.has(player, TOOLS.feather)) { Common.message(player, "You need feathers to fish here."); return true; }
  if (!player.getInventory().getFreeSlots()) { Common.message(player, "Your pack is too full to hold any more."); return true; }
  Common.message(player, "You cast out your line.");
  Work.work(player, {
    every: 4, still: true, swing: () => Work.move(player, 623),
    step: () => {
      if (!spot.left || !Work.has(player, TOOLS.feather)) return false;
      if (!Common.chance(odds(player, skill, level, 0))) return true;
      spot.left--;
      Work.take(player, TOOLS.feather);
      Work.give(player, id(spot.tier));
      Work.earn(player, skill, xp[spot.tier]);
      if (!spot.left) { floor.dismiss(npc); Common.message(player, EMPTY.fish); return false; }
      return player.getInventory().getFreeSlots() > 0;
    },
  });
  return true;
}

/** What a chest of a tier holds. */
function lootChest(player, floor, tier) {
  Work.give(player, TOOLS.coins, 1 + Common.below((tier + 1) * 10000));
  if (Common.oneIn(2)) Work.give(player, Common.pick(Goods.CHARMS), Common.between(1, 5));
  if (Common.oneIn(3)) Work.give(player, Goods.grimy(Math.min(8, tier)));
  if (Common.oneIn(4)) Work.give(player, Goods.arrows(tier), Common.between(1, 100));
  if (Common.oneIn(5)) Work.give(player, Common.pick(Object.values(Goods.GEAR))(tier));
}

function openChest(player, floor, object, chest) {
  if (!chest.left) return Common.message(player, "There's nothing left in this chest.");
  const { tier } = chest;
  if (!Work.skilled(player, "THIEVING", at(tier), "open this chest")) return;
  Work.move(player, 536);
  Work.work(player, {
    every: 2, step: () => {
      if (!chest.left) return false;
      if (Common.chance(Math.max(0.05, 0.35 - (Common.levelNow(player, "THIEVING") - at(tier)) * 0.02))) {
        Common.message(player, "You set off a trap in the lock.");
        Common.hurt(player, Math.min(player.getHitpoints() - 1, 1 + tier * 2));
        return false;
      }
      chest.left = 0;
      floor.placeAt(Things.OPEN_CHEST[floor.theme], object.getLocation(), object.getFace());
      Common.message(player, "You pick the lock and look through the chest.");
      lootChest(player, floor, tier);
      Work.earn(player, "THIEVING", CHEST_XP[tier]);
      return false;
    },
  });
}

// ---- crops ----

/** The first number of each set of patches: the empty one, one more, then three stages for each crop. */
const PATCHES = [50076, 53845, 55567], PATCH_LOOKS = 38, GROWS = 50, STAGES = 3;
Things.alsoUses(PATCHES.map((first) => range(first, PATCH_LOOKS)));

const keyOf = (location) => `${location.getX()},${location.getY()}`;
/** A patch as clicked: { first, at, face } and what grows on it. */
function patchAt(floor, object) {
  const id = Things.idOf(object);
  const first = PATCHES.find((one) => id >= one && id < one + PATCH_LOOKS);
  if (first === undefined) return null;
  const location = object.getLocation();
  return { first, location, face: object.getFace(), crop: floor.crops?.get(keyOf(location)) ?? null };
}
const show = (floor, { first, location, face }, look) => floor.placeAt(first + look, location, face);
const clearPatch = (floor, patch) => { floor.crops.delete(keyOf(patch.location)); show(floor, patch, 0); };

function plant(player, floor, object, itemId) {
  const patch = patchAt(floor, object), index = CROPS.findIndex((crop) => crop.seed === itemId);
  if (!patch) return false;
  if (index < 0) { Common.message(player, "That won't grow here."); return true; }
  if (patch.crop) { Common.message(player, "Something is already growing here."); return true; }
  const crop = CROPS[index];
  if (!Work.skilled(player, "FARMING", crop.level, `grow ${crop.name}`)) return true;
  Work.move(player, 2291);
  Work.work(player, {
    every: 3, step: () => {
      if (!Work.has(player, itemId) || floor.crops?.has(keyOf(patch.location))) return false;
      Work.take(player, itemId);
      const growing = { index, stage: 0, left: Common.between(3, 6) };
      (floor.crops ??= new Map()).set(keyOf(patch.location), growing);
      const look = () => show(floor, patch, 2 + index * STAGES + growing.stage);
      const grow = () => {
        if (floor.ended || floor.crops.get(keyOf(patch.location)) !== growing) return;
        growing.stage++;
        look();
        if (growing.stage < STAGES - 1) Common.later(GROWS, grow);
      };
      look();
      Common.later(GROWS, grow);
      Work.earn(player, "FARMING", crop.xp);
      Common.message(player, `You plant the ${Work.nameOf(crop.seed).toLowerCase()}.`);
      return false;
    },
  });
  return true;
}

function tend(player, floor, object, option) {
  const patch = patchAt(floor, object);
  if (!patch) return false;
  const { crop } = patch;
  if (!crop) { Common.message(player, "The patch is empty. Use a seed on it to plant something."); return true; }
  const { name, xp, gives, level } = CROPS[crop.index];
  if (option === "Clear") { Work.move(player, 830); clearPatch(floor, patch); return true; }
  if (crop.stage < STAGES - 1) { Common.message(player, `The ${name} is still growing.`); return true; }
  if (!Work.skilled(player, "FARMING", level, "harvest this")) return true;
  Work.work(player, {
    every: 3, swing: () => Work.move(player, 2282),
    step: () => {
      if (floor.crops.get(keyOf(patch.location)) !== crop || !crop.left || !player.getInventory().getFreeSlots()) return false;
      crop.left--;
      Work.give(player, gives);
      Work.earn(player, "FARMING", xp);
      if (!crop.left) { clearPatch(floor, patch); return false; }
    },
  });
  return true;
}

module.exports = { lootChest, gather, fish, plant, tend };
