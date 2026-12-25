/** Getting about a floor: home to the start, and the two kinds of gatestone. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Goods = require("./Goods.Dungeoneering");
const Work = require("./Work.Dungeoneering");
const { floorOf } = require("./Floor.Dungeoneering");

const { GATESTONE, GROUP_GATESTONE, RUNES } = Goods;
const PORTALS = Things.table([53124, 53125, 53126, 7528, 56146, 55606]);
const CREATE = { level: 32, runes: ["cosmic", 3], xp: 43.5 }, OWN = { level: 32 }, GROUP = { level: 64, runes: ["law", 3], xp: 70 }, HOME_TAKES = 5;

/** Whether a player has the Magic level and the runes for one of these spells. */
function able(player, { level, runes }, what) {
  if (!Work.skilled(player, "MAGIC", level, what)) return false;
  if (runes && !Work.has(player, RUNES[runes[0]], runes[1])) { Common.message(player, `You need ${runes[1]} ${runes[0]} runes to ${what}.`); return false; }
  return true;
}
const spend = (player, { runes, xp }) => { if (runes) Work.take(player, RUNES[runes[0]], runes[1]); if (xp) Work.earn(player, "MAGIC", xp); };

const travelling = new WeakSet();
/** Whisks a player away: `out` and `into` are the look of leaving and arriving. */
function whisk(player, floor, tile, { ticks = 3, out = [13288, 2516], into = [13285, 2517] } = {}) {
  if (travelling.has(player)) return;
  travelling.add(player);
  Work.stop(player);
  player.getCombat().reset?.();
  player.getMovementQueue().setBlockMovement(true).reset();
  Common.animate(player, out[0]);
  Common.show(player, out[1]);
  Common.later(ticks, () => {
    travelling.delete(player);
    player.getMovementQueue().setBlockMovement(false);
    if (floor.ended || floorOf(player) !== floor || player.getHitpoints() <= 0) return;
    player.moveTo(tile);
    Common.animate(player, into[0]);
    Common.show(player, into[1]);
  });
}

/** Bosses keep whoever fights them where they are. */
function held(player, floor) {
  const room = floor.roomOf(player);
  if (!room?.boss || floor.won) return false;
  Common.message(player, "Something in this room keeps you from leaving that way.");
  return true;
}

/** Back to the start hall, with a fight on or not. */
function home(player) {
  const floor = floorOf(player);
  if (floor && !held(player, floor)) whisk(player, floor, floor.homeTile(), { ticks: HOME_TAKES });
}

function create(player) {
  const floor = floorOf(player);
  if (!floor) return;
  if (Work.has(player, GATESTONE)) return Common.message(player, "You already have a gatestone in your pack.");
  if (floor.gatestones?.has(player)) return Common.message(player, "You already have a gatestone down on this floor.");
  if (!able(player, CREATE, "make a gatestone")) return;
  if (!player.getInventory().getFreeSlots()) return Common.message(player, "Your pack is too full to hold a gatestone.");
  Work.move(player, 713);
  spend(player, CREATE);
  Work.give(player, GATESTONE);
  Common.message(player, "You make a gatestone. Drop it where you want to come back to.");
}

const lying = (floor, id, tile) => Common.core.World.getItems().find((one) => one.getPrivateArea?.() === floor.area && one.getItem().getId() === Things.item(id) && (!tile || one.getPosition().equals(tile)));

/** Teleports to a player's own gatestone and picks it up. */
function toOwn(player) {
  const floor = floorOf(player);
  if (!floor || held(player, floor)) return;
  const tile = floor.gatestones?.get(player);
  if (!tile) return Common.message(player, "You don't have a gatestone down on this floor.");
  if (!able(player, OWN, "go to your gatestone")) return;
  const stone = lying(floor, GATESTONE, tile);
  if (stone) Common.core.ItemOnGroundManager.deregister(stone);
  floor.gatestones.delete(player);
  whisk(player, floor, tile);
}

/** Where the group's gatestone is: on the floor, or with whoever carries it. */
function groupTile(floor) {
  if (floor.groupStone) return floor.groupStone;
  return floor.players.find((player) => Work.has(player, GROUP_GATESTONE))?.getLocation().clone() ?? null;
}
function toGroup(player, byPortal = false) {
  const floor = floorOf(player);
  if (!floor || held(player, floor)) return;
  const tile = groupTile(floor);
  if (!tile) return Common.message(player, "Nobody knows where the group's gatestone is.");
  if (!byPortal) { if (!able(player, GROUP, "go to the group's gatestone")) return; spend(player, GROUP); }
  whisk(player, floor, tile, byPortal ? { ticks: 1, out: [14279, 2518] } : {});
}

/** The portal in the start hall: into it to go to the group's gatestone, or replace a lost one. */
function portal(player, floor, option) {
  if (option !== "Replace") return toGroup(player, true);
  const { members } = floor.party;
  if (members[0] !== player) return Common.message(player, "Only the party's leader can call the gatestone back.");
  const stone = lying(floor, GROUP_GATESTONE);
  if (stone) Common.core.ItemOnGroundManager.deregister(stone);
  for (const one of floor.players) Work.take(one, GROUP_GATESTONE, 1);
  floor.groupStone = null;
  Work.give(player, GROUP_GATESTONE);
  Common.message(player, "The group's gatestone comes back to you.");
}

/** Everything dropped on a floor is there for the whole party; gatestones also mark their place. */
function drop(player, floor, itemId, slot) {
  const id = Things.oldItem(itemId), tile = player.getLocation().clone();
  if (id === Goods.KINSHIP) { Common.message(player, "You can't drop that here."); return true; }
  const item = player.getInventory().getItems()[slot];
  if (!item || item.getId() !== itemId) return true;
  const amount = item.getAmount();
  player.getInventory().deleteAtSlot(slot, amount);
  floor.drop(id, amount, tile);
  if (id === GATESTONE) { (floor.gatestones ??= new Map()).set(player, tile); Common.message(player, "You place the gatestone. You can teleport back to it."); }
  if (id === GROUP_GATESTONE) floor.groupStone = tile;
  return true;
}
/** Answers false when something isn't theirs to pick up. */
function mayTake(player, floor, id, tile) {
  if (id === GROUP_GATESTONE) { floor.groupStone = null; return true; }
  if (id !== GATESTONE) return true;
  if (!floor.gatestones?.get(player)?.equals(tile)) { Common.message(player, "This isn't your gatestone."); return false; }
  floor.gatestones.delete(player);
  return true;
}
/** The dead leave their gatestones where they fell. */
function died(player, floor) {
  for (const id of [GATESTONE, GROUP_GATESTONE]) {
    const slot = player.getInventory().getItems().findIndex((item) => item?.getId() === Things.item(id));
    if (slot >= 0) drop(player, floor, Things.item(id), slot);
  }
}

module.exports = { PORTALS, home, create, toOwn, toGroup, portal, drop, mayTake, died, spells: { CREATE, OWN, GROUP } };
