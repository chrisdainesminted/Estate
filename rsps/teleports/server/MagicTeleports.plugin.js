/** Four teleports of the magic book are ours: B for bosses, S for skilling, T for training, W for the Wilderness. */
const path = require("path");
const { LISTS, CHANGES } = require("./Places.Teleports");
const { beastOf } = require("./Beasts.Teleports");
const Window = require("./Window.Teleports");
const Crevices = require("./Crevices.Teleports");

const KNOWN = "../../interface/data/teleports.json";
/** Only what the server's own list says about a place counts, wherever we show it. */
const NO_ANSWER = "You can't go there right now.";
const REFUSED = { "entrana:check-items": "You cannot take weapons, armour or other forbidden items to Entrana." };

let core, api, window;

const locationOf = (tile) => new core.Location(...tile);
const wildernessAt = (tile) => (tile && core.Wilderness.isInLocation(locationOf(tile)) ? core.Wilderness.levelAt(tile[0], tile[1]) : 0);

/** A place as the window wants it. Places this version of the server doesn't know are left out. */
function workOut(place, known) {
  if (typeof place === "string") {
    if (place.startsWith("# ")) return place.slice(2);
    if (!known.has(place)) { console.warn(`[teleports] the server has no place called ${place}`); return null; }
    place = { ...known.get(place), ...CHANGES[place] };
  }
  const wild = place.event ? 0 : wildernessAt(place.tile);
  const item = typeof place.icon === "number" ? place.icon : core.CacheDefinitions.getObjId(place.icon) ?? -1;
  const group = place.group && !/^(Bosses|Minigames)$/i.test(place.group) ? place.group : "";
  const { npc, itself } = beastOf(place) ?? {}, beast = npc === undefined ? null : core.CacheDefinitions.getNpc(npc);
  if (npc !== undefined && !beast) console.warn(`[teleports] the game has no monster ${npc} for ${place.name}`);
  const note = wild ? `Wilderness, level ${wild}` : place.note || (itself && beast?.combatLevel > 0 ? `Level ${beast.combatLevel}` : group);
  return { ...place, item, wild, note, ...(beast && { npc, animation: beast.idleSeqId ?? -1 }) };
}

/** The achievements count how many different places somebody used. */
const been = (player, place) => api.emitCustomEvent("relics2010:did", { player, kind: "places", id: place.name });
/** Somebody clicked a place. */
function go(player, place) {
  player.getPacketSender().sendInterfaceRemoval();
  if (place.event) { been(player, place); api.emitCustomEvent(place.event, { player }); return; }
  let tile = place.tile;
  if (place.live) {
    const request = { player };
    api.emitCustomEvent(place.live, request);
    if (request.tile !== undefined) tile = request.tile;
  }
  if (!tile) { player.sendMessage(place.unavailable ?? NO_ANSWER); return; }
  const level = wildernessAt(tile);
  if (!level) { leave(player, place, tile); return; }
  api.sendMultiChatboxPrompt(player, `Teleport into level ${level} Wilderness? Players can attack you there.`,
    "Yes", () => { player.getPacketSender().sendInterfaceRemoval(); leave(player, place, tile); },
    "No", () => player.getPacketSender().sendInterfaceRemoval());
}

/** The free tile nearest to where a place is: some of the game's own spots are on a chair or a fence. */
function standing([x, y, z]) {
  const { Location, RegionManager } = core;
  RegionManager.loadMapFiles(x, y);
  for (let away = 0; away <= 4; away++) {
    for (let dx = -away; dx <= away; dx++) for (let dy = -away; dy <= away; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== away) continue;
      const at = new Location(x + dx, y + dy, z);
      if (!RegionManager.blocked(at, null)) return at;
    }
  }
  return locationOf([x, y, z]);
}

function leave(player, place, tile) {
  const to = standing(tile);
  if (!core.TeleportHandler.checkReqs(player, to)) return;
  if (place.admission) {
    const request = { player, allowed: false, handled: false };
    api.emitCustomEvent(place.admission, request);
    if (!request.handled || request.allowed === false) { player.sendMessage(request.handled ? REFUSED[place.admission] ?? NO_ANSWER : NO_ANSWER); return; }
  }
  been(player, place);
  if (place.arrival) api.emitCustomEvent(place.arrival, { player });
  core.TeleportHandler.teleport(player, to, core.TeleportType.NORMAL, false);
}

module.exports = {
  name: "MagicTeleports",
  description: "Boss, skilling, training and Wilderness teleports in the magic book, in a window of their own.",
  register(given) {
    api = given;
    core = api.core;
    const known = new Map(require(path.join(__dirname, KNOWN)).destinations.map((place) => [place.key, place]));
    const lists = LISTS.map((list) => ({ ...list, places: list.places.map((place) => workOut(place, known)).filter(Boolean) }));
    window = Window.make(lists, go);
    window.panel.register(api);
    Crevices.attach(api, core);
    api.onSpellCast((event) => {
      const list = LISTS.findIndex(({ spell }) => spell && spell === event.spellName);
      if (list < 0) return;
      event.handled = true;
      window.open(event.player, list);
    });
    const open = ({ player, parts = [] }) => { const list = LISTS.findIndex(({ letter, name }) => [letter, name].some((word) => word.toLowerCase() === parts[1]?.toLowerCase())); window.open(player, list < 0 ? undefined : list); return true; };
    api.registerCommand("teleports", open, core.PlayerRights.NONE, "Open the teleport window");
    api.onCustomEvent("teleports2010:open", ({ player, list }) => window.open(player, list));
    module.exports.lists = lists;
    module.exports.go = go;
  },
};
