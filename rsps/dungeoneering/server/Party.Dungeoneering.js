/** Parties, and the way in and out: a player's own things wait outside while they are on a floor. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Record = require("./Record.Dungeoneering");
const { themeOf } = require("./Rooms.Dungeoneering");
const { Floor, floorOf } = require("./Floor.Dungeoneering");

const MOST = 5;
const SIZES = ["small", "medium", "large"];
const INVITE_LASTS = 100;
/** The middle of the round stone in the castle's hall: the four tiles from here on. */
const OUTSIDE = [3449, 3728], WIDE = 2;

const partyBy = new WeakMap();
const invites = new WeakMap();
/** What each player on a floor had with them, until they leave it. */
const kept = new WeakMap();

const partyOf = (player) => partyBy.get(player) ?? null;
const leads = (player) => partyOf(player)?.members[0] === player;
const tell = (party, text) => party.members.forEach((player) => Common.message(player, text));
const changed = (party) => require("./Windows.Dungeoneering").partyChanged(party);

function create(player) {
  if (partyOf(player)) return partyOf(player);
  const party = { members: [player], floor: 1, complexity: Record.recordOf(player).complexity, size: "small", difficulty: null, inside: null, lastBoss: null };
  partyBy.set(player, party);
  party.floor = nextFloor(party);
  Common.message(player, "You form a party.");
  changed(party);
  return party;
}

/** How many players the floor will be made for: all of them, unless the leader picks fewer. */
const difficultyOf = (party) => Math.min(party.difficulty ?? party.members.length, party.members.length);
const deepest = (party) => Math.min(...party.members.map(Record.deepest));
/** The first floor nobody in the party has done yet, or the deepest one. */
function nextFloor(party) {
  const most = deepest(party);
  for (let floor = 1; floor <= most; floor++) if (party.members.some((player) => !Record.recordOf(player).done.includes(floor))) return floor;
  return most;
}

function invite(player, other) {
  const party = partyOf(player) ?? create(player);
  if (!leads(player)) return Common.message(player, "Only the party's leader can invite someone.");
  if (party.inside) return Common.message(player, "You can't invite anyone while your party is in a dungeon.");
  if (party.members.length >= MOST) return Common.message(player, "Your party is full.");
  if (partyOf(other)) return Common.message(player, `${other.getUsername()} is already in a party.`);
  invites.set(other, { party, until: Date.now() + INVITE_LASTS * 600 });
  Common.message(player, `You invite ${other.getUsername()} to your party.`);
  Common.api.sendMultiChatboxPrompt(other, `${player.getUsername()} invites you to a dungeon party.`,
    "Join", () => accept(other, party), "No, thank you", () => { invites.delete(other); other.getPacketSender().sendInterfaceRemoval(); });
}
function accept(player, party) {
  const asked = invites.get(player);
  invites.delete(player);
  player.getPacketSender().sendInterfaceRemoval();
  if (asked?.party !== party || Date.now() > asked.until || party.inside || party.members.length >= MOST || !party.members.length || partyOf(player)) return Common.message(player, "That invitation is no longer open.");
  party.members.push(player);
  partyBy.set(player, party);
  party.floor = Math.min(party.floor, deepest(party));
  tell(party, `${player.getUsername()} joins the party.`);
  changed(party);
}
function leave(player) {
  const party = partyOf(player);
  if (!party) return;
  partyBy.delete(player);
  party.members = party.members.filter((one) => one !== player);
  Common.message(player, "You leave the party.");
  tell(party, `${player.getUsername()} has left the party.`);
  changed(party);
  require("./Windows.Dungeoneering").closeFor(player);
}

function choose(player, { floor, complexity, size, difficulty }) {
  const party = partyOf(player);
  if (!party) return;
  if (!leads(player)) return Common.message(player, "Only the party's leader can change that.");
  if (party.inside) return;
  if (floor !== undefined) {
    if (floor > deepest(party)) return Common.message(player, `Floor ${floor} needs a Dungeoneering level of ${floor * 2 - 1} from everyone in the party.`);
    party.floor = Math.max(1, floor);
  }
  if (complexity !== undefined) {
    const known = Math.min(...party.members.map((one) => Record.recordOf(one).complexity));
    if (complexity > known) return Common.message(player, `Finish a floor at complexity ${known} first.`);
    party.complexity = Math.max(1, complexity);
  }
  if (size !== undefined) party.size = size;
  if (difficulty !== undefined) party.difficulty = difficulty >= party.members.length ? null : Math.max(1, difficulty);
  changed(party);
}

// ---- in and out ----

const snapshot = (container) => container.getItems().map((item) => (item && item.getId() >= 0 ? { id: item.getId(), amount: item.getAmount(), meta: Common.core.Item.cloneMeta(item.getMeta?.()) } : null));
const unpack = (rows) => rows.map((row) => (row ? new Common.core.Item(row.id, row.amount, row.meta) : new Common.core.Item(-1, 0)));
const refresh = (player) => player.resetAttributes();

function stow(player) {
  player.closeInterruptibleInterfaces?.();
  player.getPacketSender().sendInterfaceRemoval();
  kept.set(player, { inventory: snapshot(player.getInventory()), equipment: snapshot(player.getEquipment()) });
  empty(player);
}
function empty(player) {
  for (const container of [player.getInventory(), player.getEquipment()]) container.setItems(container.getItems().map(() => new Common.core.Item(-1, 0))).refreshItems();
}
function giveBack(player) {
  const own = kept.get(player);
  if (!own) return;
  kept.delete(player);
  player.getInventory().setItems(unpack(own.inventory)).refreshItems();
  player.getEquipment().setItems(unpack(own.equipment)).refreshItems();
  refresh(player);
}
/** Whatever saves the game while somebody is inside saves them as they stood outside, with their own things. */
function snapshotSave({ player, save }) {
  const own = kept.get(player);
  if (!own) return;
  save.setInventory(unpack(own.inventory));
  save.setEquipment(unpack(own.equipment));
  save.setPosition(outside());
}
const outside = () => new Common.core.Location(OUTSIDE[0] + Common.below(WIDE), OUTSIDE[1] + Common.below(WIDE), 0);

/** Why somebody can't go down right now, or nothing. */
function refusal(player) {
  const { PlayerStatus, CombatFactory } = Common.core;
  if (floorOf(player)) return "is already in a dungeon.";
  if ([PlayerStatus.TRADING, PlayerStatus.DUELING].includes(player.getStatus?.())) return "is busy.";
  if (CombatFactory.inCombat(player)) return "is in combat.";
  if (player.getPrivateArea?.()) return "is somewhere they can't leave.";
  return null;
}

function start(player) {
  const party = partyOf(player) ?? create(player);
  if (!leads(player)) return Common.message(player, "Only the party's leader can choose when to go down.");
  if (party.inside) return;
  for (const member of party.members) {
    const why = refusal(member);
    if (why) return Common.message(player, `${member === player ? "You can't go down yet: you" : member.getUsername()} ${why.replace(/^is/, member === player ? "are" : "is").replace("they", member === player ? "you" : "they")}`);
  }
  party.floor = Math.min(party.floor, deepest(party));
  const floor = new Floor(party, { lastBoss: party.lastBoss });
  party.inside = floor;
  for (const member of party.members) Common.api?.emitCustomEvent?.("dungeoneering:entering", { player: member });
  for (const member of party.members) {
    stow(member);
    require("./Supplies.Dungeoneering").giveStart(member, floor, [...Record.recordOf(member).bound, ...(Record.recordOf(member).ammo ? [Record.recordOf(member).ammo] : [])]);
    refresh(member);
  }
  floor.start();
  require("./Windows.Dungeoneering").floorStarted(floor);
  return floor;
}

/** Somebody is off the floor, whichever way they went. */
function leftFloor(floor, player, logout) {
  require("./Familiars.Dungeoneering").leave(player);
  const party = partyOf(player);
  require("./Windows.Dungeoneering").leftFloor(player);
  giveBack(player);
  if (logout) player.setLocation?.(outside());
  if (party?.inside === floor && !floor.ended && (logout || party.members.length > 1)) leave(player);
  if (party && (floor.ended || !floor.players.length)) party.inside = null;
}
/** Walking out before the end: nothing is gained, and the floor is lost once nobody is on it. */
function walkOut(player) {
  if (floorOf(player)) player.moveTo(outside());
}

const themeName = (floor) => ["Frozen", "Abandoned", "Furnished", "Occult", "Warped"][themeOf(floor)];

function attach(api) {
  api.onCustomEvent("persistence:snapshot", snapshotSave);
  api.onPlayerLogout(({ player }) => { invites.delete(player); if (!floorOf(player)) leave(player); });
}

module.exports = { MOST, SIZES, OUTSIDE, partyOf, leads, create, invite, accept, leave, choose, difficultyOf, start, leftFloor, walkOut, outside, deepest, nextFloor, themeName, attach, kept };
