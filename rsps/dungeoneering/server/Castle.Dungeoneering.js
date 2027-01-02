/** Daemonheim, above the dungeons: its people, the ways up and down, and inviting others to a party. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Goods = require("./Goods.Dungeoneering");
const Party = require("./Party.Dungeoneering");
const { floorOf } = require("./Floor.Dungeoneering");

const SHIPMASTER = 9707, ABROAD = 9708, BANKER = 9710, TRADER = 9711, TUTOR = 9712, THOK = 9713;
/** Who stands where. The shipmaster has colleagues on the mainland. */
const PEOPLE = [
  [SHIPMASTER, 3513, 3694], [BANKER, 3448, 3720], [TRADER, 3451, 3727], [TUTOR, 3452, 3720], [THOK, 3439, 3698], [9714, 3433, 3680], [9715, 3430, 3696], [9716, 3428, 3698],
  [11256, 3429, 3678, 3], [11257, 3426, 3687, 3], [11257, 3474, 3678, 3], [9719, 3474, 3691, 5], [9717, 3506, 3679, 5],
  [ABROAD, 3254, 3171], [ABROAD, 2875, 3415],
];
const PORTS = [["Al Kharid", 3254, 3172], ["Taverley", 2876, 3414]], HARBOUR = [3511, 3692];

const ENTRANCES = Things.table([48496]), RESOURCES = 52861, JUMP = 50552;
/** Stairs: where each leads. */
const STAIRS = { 48611: [3452, 3740, 1], 48612: [3447, 3740, 1], 50567: [3448, 3732, 0], 50568: [3451, 3732, 0] };
/** Barriers up at the castle's hall open for whoever is good enough for the floors behind them, and for everybody on the way out. */
const BARRIERS = { 52842: 1, 52843: 12, 52844: 18, 52845: 30, 52846: 36, 52847: 48 };
Things.alsoUses(ENTRANCES, RESOURCES, JUMP, Object.keys(STAIRS).map(Number), Object.keys(BARRIERS).map(Number));

const INVITE_SLOT = 7;
const CASTLE = { x: [3392, 3519], y: [3648, 3775] };
const atCastle = (player) => { const at = player.getLocation(); return at.getX() >= CASTLE.x[0] && at.getX() <= CASTLE.x[1] && at.getY() >= CASTLE.y[0] && at.getY() <= CASTLE.y[1] && !player.getPrivateArea?.(); };

const tile = ([x, y, z = 0]) => new Common.core.Location(x, y, z);
const shut = (player) => player.getPacketSender().sendInterfaceRemoval();
/** Somebody says a few things, one after another. */
function speak(player, npc, lines, then = null) {
  const { DialogueChainBuilder, NpcDialogue, OptionDialogue, EndDialogue } = Common.core;
  const chain = new DialogueChainBuilder();
  lines.forEach((line, i) => chain.add(new NpcDialogue(i, Things.npc(npc), line)));
  if (then) chain.add(new OptionDialogue(lines.length, { executeOption(option) { shut(player); [then.yes, then.no][typeof option === "number" ? option : option?.ordinal?.() ?? 1]?.(); } }, ...then.options));
  chain.add(new EndDialogue(lines.length + 1));
  player.getDialogueManager().startDialogues(chain);
}

function giveRing(player) {
  const id = Things.item(Goods.KINSHIP);
  if (player.getInventory().contains(id) || player.getEquipment().contains?.(id)) return false;
  if (!player.getInventory().getFreeSlots()) { Common.message(player, "You need a free space in your pack for the ring."); return false; }
  player.getInventory().addItem(Common.newItem(Goods.KINSHIP));
  Common.message(player, "The tutor hands you a ring of kinship.");
  return true;
}

function sail(player) {
  const away = atCastle(player);
  const go = (to, name) => { shut(player); player.moveTo(tile(to)); Common.message(player, `You sail to ${name}.`); };
  if (!away) return go(HARBOUR, "Daemonheim");
  Common.api.sendMultiChatboxPrompt(player, "Where would you like to sail?", ...PORTS.flatMap(([name, x, y]) => [name, () => go([x, y], name)]), "Nowhere", () => shut(player));
}

const TALK = {
  [SHIPMASTER]: (player) => { sail(player); }, [ABROAD]: (player) => { sail(player); },
  [BANKER]: (player) => { bank(player); },
  [TRADER]: (player) => { require("./Shop.Dungeoneering").open(player); },
  [TUTOR]: (player) => {
    giveRing(player);
    speak(player, TUTOR, [
      "Welcome to Daemonheim! Under this castle lie sixty floors, and every one is different each time you go down.",
      "Your own things stay up here. You find, make or buy what you need below, and can bind a few pieces to keep for next time.",
      "Find the boss and beat it, then climb down its ladder. You earn experience and tokens, which the rewards trader takes.",
      "Use the ring to form a party, or just climb down either entrance behind you.",
    ]);
  },
  [THOK]: (player) => { speak(player, THOK, [Common.level(player, "DUNGEONEERING") >= 99 ? "Ha! Thok sees a master of Dungeoneering! Trader has cape for you." : "Thok master of Dungeoneering! You come back when you master too, get cape!"]); },
  9715: (player) => { speak(player, 9715, ["Careful down there. The deeper you go, the stranger it gets."]); },
  9716: (player) => { speak(player, 9716, ["I'd go down myself, but somebody has to look after the chickens."]); },
};
const bank = (player) => player.getBank(player.getCurrentBankTab()).open();

function clickNpc(event) {
  if (event.handled) return;
  const { player } = event, id = Things.oldNpc(event.npcId);
  if (!TALK[id] || floorOf(player)) return;
  const option = Common.optionOf(event);
  event.handled = true;
  if (option === "Recharge") return Common.message(player, "\"Our weapons don't wear out here. Nothing to recharge!\"");
  if (option === "Collect" || option === "Bank") return bank(player);
  TALK[id](player);
}

function clickObject(event) {
  const { player, object } = event;
  if (event.handled || floorOf(player)) return;
  const id = Things.idOf(object);
  if (ENTRANCES.includes(id)) require("./Windows.Dungeoneering").openParty(player);
  else if (STAIRS[id]) player.moveTo(tile(STAIRS[id]));
  else if (id === JUMP) player.moveTo(tile([3454, 3725, 0]));
  else if (id === RESOURCES) Common.message(player, "The way in has caved in. Nobody has dug it out yet.");
  else if (BARRIERS[id]) {
    const needed = BARRIERS[id] * 2 - 1;
    if (!behind(player, object) && Common.level(player, "DUNGEONEERING") < needed) Common.message(player, `You need a Dungeoneering level of ${needed} to pass this barrier.`);
    else pass(player, object);
  } else return;
  event.handled = true;
}
/** Which way the room behind a barrier lies: the barriers stand on the hall's own tiles. */
const roomward = (object) => [[-1, 0], [0, 1], [1, 0], [0, -1]][object.getFace() & 3];
function behind(player, object) {
  const at = object.getLocation(), here = player.getLocation(), [dx, dy] = roomward(object);
  return (here.getX() - at.getX()) * dx + (here.getY() - at.getY()) * dy > 0;
}
/** Through a barrier, to whichever side somebody isn't on. */
function pass(player, object) {
  const at = object.getLocation();
  player.moveTo(behind(player, object) ? at.clone() : at.transform(...roomward(object)));
}

/** The ring of kinship, wherever its owner is. */
function useRing(event) {
  if (event.handled || Things.oldItem(event.itemId) !== Goods.KINSHIP) return;
  const { player, option } = event;
  if (option === "Open party interface") require("./Windows.Dungeoneering").openParty(player);
  else if (option === "Teleport to Daemonheim") travel(player);
  else if (option === "Customise") Common.message(player, "The ring has nothing to change yet.");
  else return;
  event.handled = true;
}
function travel(player) {
  if (floorOf(player)) return Common.message(player, "You're already as close to Daemonheim as it gets.");
  const { TeleportHandler, TeleportType } = Common.core;
  if (!TeleportHandler.checkReqs || TeleportHandler.checkReqs(player, Party.outside())) TeleportHandler.teleport(player, Party.outside(), TeleportType.NORMAL, false);
}

const offered = new WeakSet();
function offerInvite({ player }) {
  const here = atCastle(player);
  if (here === offered.has(player)) return;
  if (here) offered.add(player); else offered.delete(player);
  player.getPacketSender().sendPlayerOption(INVITE_SLOT, here ? "Invite" : "", false);
}

function attach(api) {
  api.onNpcInteraction(clickNpc);
  api.onObjectInteraction(clickObject);
  api.onItemAction(useRing);
  api.onPlayerLocationChange(offerInvite);
  api.onPlayerLogin(offerInvite);
  api.onPlayerOption((event) => { if (event.option === INVITE_SLOT && event.target && atCastle(event.player)) { event.handled = true; Party.invite(event.player, event.target); } });
  api.onCustomEvent("dungeoneering:travel", ({ player }) => travel(player));
  api.registerCommand("daemonheim", ({ player }) => { travel(player); return true; }, api.core.PlayerRights.NONE, "Teleport to Daemonheim");
  api.onServerStartup(() => { for (const [id, x, y, wander = 0] of PEOPLE) api.spawnNpc({ id: Things.npc(id), x, y, z: 0, wanderRadius: wander }); });
}

module.exports = { attach, travel, atCastle, behind, BARRIERS };
