/**
 * Dungeoneering: the castle of Daemonheim and the floors below it, with their rooms, monsters, bosses
 * and everything to gather, make and win there. See rsps/dungeoneering in the repository this came from.
 */
const fs = require("fs");
const path = require("path");
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Record = require("./Record.Dungeoneering");
const Party = require("./Party.Dungeoneering");
const Supplies = require("./Supplies.Dungeoneering");
const Hunter = require("./Hunter.Dungeoneering");
const Fighting = require("./Fighting.Dungeoneering");
const Bosses = require("./Bosses.Dungeoneering");
const Equip = require("./Equip.Dungeoneering");
const Work = require("./Work.Dungeoneering");
const Gathering = require("./Gathering.Dungeoneering");
const Making = require("./Making.Dungeoneering");
const Consuming = require("./Consuming.Dungeoneering");
const Travel = require("./Travel.Dungeoneering");
const Windows = require("./Windows.Dungeoneering");
const Castle = require("./Castle.Dungeoneering");
const Shop = require("./Shop.Dungeoneering");
const Binding = require("./Binding.Dungeoneering");
const Puzzles = require("./Puzzles.Dungeoneering");
const Familiars = require("./Familiars.Dungeoneering");
const { floorOf } = require("./Floor.Dungeoneering");

const EXITS = Things.table([51156, 50604, 51704, 54675, 56149]);
const SCENERY = 10; // anything below it is part of a wall
let doorIds = null;
const doors = () => doorIds ??= new Set([
  ...Things.DOOR, ...Things.BOSS_DOOR, ...Things.GUARDIAN_DOOR, ...Things.KEY_DOOR.flatMap((base) => Array.from({ length: 64 }, (_, i) => base + i)),
  ...Array.from({ length: 64 }, (_, i) => Things.LOCK + i), ...Object.values(Things.SKILL_DOORS).flatMap(({ closed, open = [] }) => [...closed, ...open]),
].filter(Boolean));

/** What was picked from something's menu, as the menu spells it: the event itself has it in small letters. */
const objectOption = (event) => event.definition?.getInteractions?.()?.[event.clickType - 1] ?? event.option ?? null;

/** Anything clicked on a floor. */
function clickObject(event) {
  const { player, object } = event;
  const floor = floorOf(player);
  if (!floor || event.handled) return;
  const id = Things.idOf(object), option = objectOption(event);
  const done = () => { event.handled = true; };
  if (doors().has(id)) { if (floor.useDoor(player, object)) done(); return; }
  if (Things.LADDER.includes(id)) { floor.vote(player); return done(); }
  if (EXITS.includes(id)) { askToLeave(player); return done(); }
  if (Travel.PORTALS.includes(id)) { Travel.portal(player, floor, option); return done(); }
  if (floor.roomOf(player)?.click?.(player, id, object, option)) return done();
  if (Gathering.gather(player, floor, object) || Gathering.tend(player, floor, object, option)) return done();
  const name = nameOf(event.objectId);
  if (/door$/i.test(name) && object.getType() < SCENERY && option === "Open") { floor.swing(object); return done(); }
  if (/door$/i.test(name)) { if (floor.useDoor(player, object)) done(); return; }
  if (name === "Altar") { pray(player); return done(); }
  if (Making.useStation(player, floor, name, option)) return done();
}
const nameOf = (objectId) => Common.core.CacheDefinitions.getObject(objectId)?.name ?? "";
function pray(player) {
  const { PRAYER } = Common.core.Skill, skills = player.getSkillManager();
  if (skills.getCurrentLevel(PRAYER) >= skills.getMaxLevel(PRAYER)) return Common.message(player, "You already have full Prayer points.");
  Work.move(player, 645);
  skills.increaseCurrentLevel(PRAYER, skills.getMaxLevel(PRAYER), skills.getMaxLevel(PRAYER));
  Common.message(player, "You recharge your Prayer points.");
}

/** Things used on things: in the room, in the pack, and on whoever is about. */
function useOnObject(event) {
  const { player, object, itemId } = event;
  const floor = floorOf(player);
  if (!floor || event.handled) return;
  const item = Things.oldItem(itemId);
  event.handled = !!floor.roomOf(player)?.useItem?.(player, item, Things.idOf(object), object) || Making.useOnObject(player, floor, item, object, nameOf(event.objectId));
}
function useOnItem(event) {
  const floor = floorOf(event.player);
  if (!floor || event.handled) return;
  const [used, other] = [event.usedItemId, event.usedWithItemId].map(Things.oldItem);
  event.handled = !!floor.roomOf(event.player)?.useItems?.(event.player, used, other) || Making.useOnItem(event.player, floor, used, other);
}
function useOnNpc(event) {
  const floor = floorOf(event.player);
  if (floor && !event.handled) event.handled = Familiars.hand(event.player, event.target, event.itemId) || !!floor.roomOf(event.player)?.useItemOnNpc?.(event.player, Things.oldItem(event.itemId), event.target);
}

function askToLeave(player) {
  Common.api.sendMultiChatboxPrompt(player, "Leave the dungeon? You won't be able to come back to this floor.",
    "Yes, leave", () => { player.getPacketSender().sendInterfaceRemoval(); Party.walkOut(player); }, "No, stay", () => player.getPacketSender().sendInterfaceRemoval());
}

/** Keys go on the party's ring rather than into anyone's pack. */
function pickUp(event) {
  const floor = floorOf(event.player);
  if (!floor || event.casting) return;
  const index = (Things.oldItem(event.groundItemId) - Things.KEY) / 2;
  if (!Number.isInteger(index) || index < 0 || index > 63) {
    if (!Travel.mayTake(event.player, floor, Things.oldItem(event.groundItemId), event.groundItem.getPosition())) { event.handled = true; return true; }
    return;
  }
  floor.keys.add(index);
  Common.core.ItemOnGroundManager.deregister(event.groundItem);
  floor.tell(`Your party found a key: ${Things.keyName(index)}.`);
  floor.onChange?.();
  event.handled = true;
  return true;
}

function clickNpc(event) {
  const { player, npc } = event;
  const floor = floorOf(player);
  if (!floor || event.handled) return;
  const id = Things.oldNpc(event.npcId);
  if (npc.dungeonFamiliar) event.handled = Familiars.click(player, npc, Common.optionOf(event));
  else if (npc.dungeonTrap) event.handled = Hunter.takeTrap(player, floor, npc);
  else if (npc.dungeonHide !== undefined) event.handled = Hunter.skin(player, floor, npc);
  else if (id === Supplies.SMUGGLER) { Supplies.openStall(player, floor); event.handled = true; }
  else if (floor.roomOf(player)?.clickNpc?.(player, id, npc, event)) event.handled = true;
  else if (npc.dungeonFish) event.handled = Gathering.fish(player, floor, npc);
  else if (npc.dungeonFight?.boss.click?.(npc.dungeonFight, player, npc)) event.handled = true;
}

function clickItem(event) {
  const floor = floorOf(event.player);
  if (!floor || event.handled) return;
  const id = Things.oldItem(event.itemId);
  if (id >= Hunter.TRAP_ITEM && id < Hunter.TRAP_ITEM + 20 && id % 2 === 0 && event.option === "Lay") {
    Hunter.layTrap(event.player, floor, (id - Hunter.TRAP_ITEM) / 2, event.slot);
    event.handled = true;
    return;
  }
  if (floor.roomOf(event.player)?.challenge?.item?.(event.player, id, event.option)) { event.handled = true; return; }
  if (event.option === "Summon" && Familiars.summon(event.player, floor, id)) { event.handled = true; return; }
  if (event.option === "Cast" && Familiars.read(event.player, id)) { event.handled = true; return; }
  const act = { Eat: Consuming.eat, Drink: Consuming.drink, Bury: Consuming.bury, Clean: Making.cleanHerb }[event.option];
  if (act?.(event.player, id, event.slot)) event.handled = true;
}
function dropItem(event) {
  const floor = floorOf(event.player);
  if (floor && Binding.isBound(Things.oldItem(event.itemId))) { event.handled = true; return Common.message(event.player, "This is bound to you. You can only destroy it."); }
  if (floor && !event.handled && event.dropToGround) event.handled = Travel.drop(event.player, floor, event.itemId, event.slot);
}
/** No ordinary teleport works on a floor; the home one goes to its start. */
function teleport(event) {
  if (!floorOf(event.player)) return;
  event.allow = false;
  if (/home/i.test(event.spellName ?? "")) Travel.home(event.player);
  else Common.message(event.player, "You can't teleport out of a dungeon. Use the way out in the start hall.");
}

module.exports = {
  objectOption,
  name: "Dungeoneering",
  description: "The floors of Daemonheim: rooms, monsters, bosses, skills and rewards.",
  register(api) {
    const store = path.join(__dirname, "store.json");
    if (!fs.existsSync(store)) { console.warn("[dungeoneering] the game's files have no dungeons in them yet: run the installer again."); return; }
    Common.init(api);
    Things.useObjects(JSON.parse(fs.readFileSync(store, "utf8")).objects);
    for (const part of [Record, Party, Supplies, Fighting, Bosses, Work, Consuming, Castle, Windows, Shop, Binding, Puzzles, Familiars]) part.attach(api);
    api.onServerStartup(() => { Fighting.prepare(); Bosses.prepare(); Equip.prepare(); Familiars.prepare(); });

    api.onObjectInteraction(clickObject);
    api.onNpcInteraction(clickNpc);
    api.onNpcRoute((event) => { if (event.npc?.dungeonReach) Object.assign(event, { range: event.npc.dungeonReach, ignoreProjectileClip: true, handled: true }); });
    api.onItemAction(clickItem);
    api.onItemOnObject(useOnObject);
    api.onItemOnItem(useOnItem);
    api.onItemOnNpc(useOnNpc);
    api.onItemDropPolicy(dropItem);
    api.onCanTeleport(teleport);
    api.onCustomEvent("network:plugin-message", (event) => {
      if (event.channel !== "instance2010:drawn") return;
      event.handled = true;
      floorOf(event.player)?.drawn(event.player);
    });
    api.onCustomEvent("home2010:leaving", (event) => { if (floorOf(event.player)) { Travel.home(event.player); event.handled = true; } });
    api.onGroundItemPickup(pickUp);
    api.onNpcDeath(({ npc, killer }) => npc?.dungeonFloor?.died(npc, killer));
    api.onShouldDropItemsOnDeath((event) => { if (floorOf(event.player)) event.shouldDrop = false; });
    api.onPlayerDeath((event) => { const floor = floorOf(event.player); if (floor) { Travel.died(event.player, floor); floor.playerDied(event.player); event.handled = true; } });
    api.onPlayerDealtDamage(({ player, hit }) => { const deeds = floorOf(player)?.deeds.get(player); if (deeds) deeds.damage += hit?.getTotalDamage?.() ?? 0; });
    api.onPlayerHitModify(({ player, hit }) => { const deeds = floorOf(player)?.deeds.get(player); if (deeds) deeds.taken += hit?.getTotalDamage?.() ?? 0; });
  },
};
