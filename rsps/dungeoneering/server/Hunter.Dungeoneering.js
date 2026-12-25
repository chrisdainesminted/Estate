/** Mastyxes: shy beasts that are caught in traps, never fought, and skinned for their hides. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Goods = require("./Goods.Dungeoneering");
const { MASTYX } = require("./Monsters.Dungeoneering");

const TRAP_ITEM = 17756;
const MOST_TRAPS = 5;
/** How many ticks a trap takes to have a chance at a beast, and how close it has to come. */
const TRY_EVERY = 3, NEAR = 3;

function spawn(floor, room) {
  const best = Math.min(9, Goods.materialTier(floor.most("HUNTER")));
  const tier = Math.max(0, best - Common.below(2));
  const beast = floor.spawn(room, MASTYX[tier].id, floor.randomTile(room, 3), { calm: true });
  if (beast) beast.dungeonBeast = tier;
}

function layTrap(player, floor, tier, slot) {
  const traps = floor.traps ??= new Set();
  const needed = Math.max(1, tier * 10);
  if (Common.levelNow(player, "HUNTER") < needed) return Common.message(player, `You need a Hunter level of ${needed} to lay this trap.`);
  if (traps.size >= MOST_TRAPS) return Common.message(player, "Your party has as many traps down as it can watch.");
  const room = floor.roomOf(player), at = player.getLocation().clone();
  if ([...traps].some((trap) => trap.npc.getLocation().equals(at))) return Common.message(player, "There's already a trap here.");
  player.performAnimation(new Common.core.Animation(827));
  player.getInventory().deleteAtSlot(slot, 1);
  const npc = floor.spawn(room, MASTYX[tier].trap, at, { calm: true, still: true });
  const trap = { npc, tier, owner: player, ticks: 0 };
  npc.dungeonTrap = trap;
  traps.add(trap);
  Common.message(player, "You lay the trap and wait for something to walk into it.");
  Common.everyTick(() => watch(floor, room, trap));
}

function watch(floor, room, trap) {
  if (floor.ended || !floor.traps.has(trap)) return false;
  if (++trap.ticks % TRY_EVERY) return true;
  const beast = floor.npcsIn(room).find((npc) => npc.dungeonBeast !== undefined && !npc.dungeonCaught && Common.gapBetween(npc, trap.npc) <= NEAR);
  if (!beast) return true;
  // A better trap than the beast needs hardly ever fails.
  if (!Common.chance(Math.max(0.05, 0.25 + (trap.tier - beast.dungeonBeast) * 0.15))) return true;
  beast.dungeonCaught = true;
  floor.traps.delete(trap);
  const at = beast.getLocation().clone();
  Common.animate(beast, 13260);
  beast.getMovementQueue().setBlockMovement(true).reset();
  Common.later(3, () => {
    if (floor.ended) return;
    floor.dismiss(trap.npc);
    floor.dismiss(beast);
    const body = floor.spawn(room, MASTYX[beast.dungeonBeast].body, at, { calm: true, still: true });
    body.dungeonHide = beast.dungeonBeast;
    if (floor.players.includes(trap.owner)) {
      Common.xp(trap.owner, "HUNTER", 40 + beast.dungeonBeast * 45);
      Common.message(trap.owner, "The trap has caught something.");
    }
  });
  return false;
}

function takeTrap(player, floor, npc) {
  const trap = npc.dungeonTrap;
  if (!trap) return false;
  if (trap.owner !== player && floor.players.includes(trap.owner)) { Common.message(player, "This isn't your trap."); return true; }
  if (!player.getInventory().getFreeSlots()) { Common.message(player, "You don't have room for it."); return true; }
  floor.traps.delete(trap);
  floor.dismiss(npc);
  player.performAnimation(new Common.core.Animation(827));
  player.getInventory().addItem(Common.newItem(TRAP_ITEM + 2 * trap.tier));
  return true;
}
function skin(player, floor, npc) {
  if (npc.dungeonHide === undefined) return false;
  const hide = Goods.hide(npc.dungeonHide), at = npc.getLocation();
  npc.dungeonHide = undefined;
  player.performAnimation(new Common.core.Animation(827));
  floor.dismiss(npc);
  for (let i = Common.between(2, 5); i > 0; i--) {
    if (player.getInventory().getFreeSlots()) player.getInventory().addItem(Common.newItem(hide));
    else floor.drop(hide, 1, at);
  }
  return true;
}

module.exports = { spawn, layTrap, takeTrap, skin, TRAP_ITEM };
