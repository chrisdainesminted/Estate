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
const { floorOf } = require("./Floor.Dungeoneering");

const EXITS = new Set([51156, 50604, 51704, 54675, 56149]);
const doors = new Set([
  ...Things.DOOR, ...Things.BOSS_DOOR, ...Things.GUARDIAN_DOOR, ...Things.KEY_DOOR.flatMap((base) => Array.from({ length: 64 }, (_, i) => base + i)),
  ...Array.from({ length: 64 }, (_, i) => Things.LOCK + i), ...Object.values(Things.SKILL_DOORS).flatMap(({ closed, open = [] }) => [...closed, ...open]),
].filter(Boolean));
const ladders = new Set(Things.LADDER);

/** Anything clicked on a floor. */
function clickObject(event) {
  const { player, object } = event;
  const floor = floorOf(player);
  if (!floor || event.handled) return;
  const id = Things.oldObject(event.objectId);
  const done = () => { event.handled = true; };
  if (doors.has(id)) { if (floor.useDoor(player, object)) done(); return; }
  if (ladders.has(id)) { floor.vote(player); return done(); }
  if (EXITS.has(id)) { askToLeave(player); return done(); }
  if (floor.roomOf(player)?.click?.(player, id, object, event.option)) return done();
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
  if (!Number.isInteger(index) || index < 0 || index > 63) return;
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
  if (npc.dungeonTrap) event.handled = Hunter.takeTrap(player, floor, npc);
  else if (npc.dungeonHide !== undefined) event.handled = Hunter.skin(player, floor, npc);
  else if (id === Supplies.SMUGGLER) { Supplies.openStall(player, floor); event.handled = true; }
  else if (npc.dungeonFight?.boss.click?.(npc.dungeonFight, player, npc)) event.handled = true;
}

function clickItem(event) {
  const floor = floorOf(event.player);
  if (!floor || event.handled) return;
  const id = Things.oldItem(event.itemId);
  if (id >= Hunter.TRAP_ITEM && id < Hunter.TRAP_ITEM + 20 && id % 2 === 0 && event.option === "Lay") {
    Hunter.layTrap(event.player, floor, (id - Hunter.TRAP_ITEM) / 2, event.slot);
    event.handled = true;
  }
}

module.exports = {
  name: "Dungeoneering",
  description: "The floors of Daemonheim: rooms, monsters, bosses, skills and rewards.",
  register(api) {
    const store = path.join(__dirname, "store.json");
    if (!fs.existsSync(store)) { console.warn("[dungeoneering] the game's files have no dungeons in them yet: run the installer again."); return; }
    Common.init(api);
    Things.useObjects(JSON.parse(fs.readFileSync(store, "utf8")).objects);
    for (const part of [Record, Party, Supplies, Fighting, Bosses]) part.attach(api);
    api.onServerStartup(() => { Fighting.prepare(); Bosses.prepare(); Equip.prepare(); });

    api.onObjectInteraction(clickObject);
    api.onNpcInteraction(clickNpc);
    api.onItemAction(clickItem);
    api.onGroundItemPickup(pickUp);
    api.onNpcDeath(({ npc, killer }) => npc?.dungeonFloor?.died(npc, killer));
    api.onShouldDropItemsOnDeath((event) => { if (floorOf(event.player)) event.shouldDrop = false; });
    api.onPlayerDeath((event) => { const floor = floorOf(event.player); if (floor) { floor.playerDied(event.player); event.handled = true; } });
    api.onPlayerDealtDamage(({ player, hit }) => { const deeds = floorOf(player)?.deeds.get(player); if (deeds) deeds.damage += hit?.getTotalDamage?.() ?? 0; });
    api.onPlayerHitModify(({ player, hit }) => { const deeds = floorOf(player)?.deeds.get(player); if (deeds) deeds.taken += hit?.getTotalDamage?.() ?? 0; });
  },
};
