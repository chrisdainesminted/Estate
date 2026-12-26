/**
 * King Roald, by the bank at home, lets a player with 99 in every skill begin again: once, twice,
 * three times. Each time brings an item, a dot beside their name, and slower XP. He also replaces
 * an item somebody has lost.
 */
const { RANKS, BLADE, startOf, refusal, replacement } = require("./Ranks.Prestige");
const Icons = require("./Icons.Prestige");
const Seal = require("./Seal.Prestige");
const Window = require("./Window.Prestige");
const { PRESTIGE, prestigeOf, timesOf } = require("../modes/Choices.Modes");

const RATE = "modes2010:rate";
const KING = 5215, KING_AT = [3096, 3505], TALK = 1, CLOSE = 10;
const FIREWORKS = 199;
/** Game ticks between the blade's hits: 1.2 seconds. A whip takes four, and the quickest the game itself has three. */
const BLADE_TICKS = 2;

let api, core, window;

const levelsOf = (player) => core.Skill.values().map((skill) => [skill.getName(), player.getSkillManager().getMaxLevel(skill)]);
const isNear = (player) => {
  const at = player.getLocation();
  return at.getZ() === 0 && !player.getPrivateArea() && Math.max(Math.abs(at.getX() - KING_AT[0]), Math.abs(at.getY() - KING_AT[1])) <= CLOSE;
};
const isWearing = (player) => player.getEquipment().getItems().some((item) => item && item.getId() > 0);
const familiarOf = (player) => require("../dungeoneering/Familiars.Dungeoneering").familiarOf(player);
const see = (player) => ({ rank: prestigeOf(player), levels: levelsOf(player), rate: player.getAttribute(RATE) });
const why = (player) => refusal({ ...see(player), worn: isWearing(player), familiar: Boolean(familiarOf(player)), near: isNear(player) });

/** The dot before somebody's name, after any the game itself put there. */
function dress(player) {
  const icons = [...player.getChatIcons().filter((icon) => !Icons.isOurs(icon)), ...(prestigeOf(player) ? [Icons.iconOf(prestigeOf(player))] : [])];
  player.setChatIcons(icons);
  player.getSession()?.sendClientPacket?.(core.encodePluginMessage("account:chat-icons", { chatIcons: icons }));
}
/** The game sends its staff's crowns, which are all the pictures a player then has: ours go along with them. */
function sendPictures(player) {
  const Assets = require("../../tools/cache-editor/Assets.CacheEditor.cjs"), root = require("path").resolve(__dirname, "../../..");
  const rows = [...(core.PlayerRanks ? Assets.customModIcons(root, core.PlayerRanks.all()) : []), ...Icons.ROWS];
  player.getPacketSender().sendContentData("server", [{ key: "customModIcons", rows }]);
}
/** Once the game has done its own part of the same event. */
const after = (player, act) => queueMicrotask(() => { if (player.isRegistered()) act(player); });

const hasOne = (player) => (item) => [player.getInventory(), player.getEquipment(), ...player.getBanks()].some((place) => place?.contains(item));
/** Hands over an item, or puts it in the bank when there's no room. Says where it went. */
function give(player, id) {
  const item = new core.Item(id, 1);
  if (player.getInventory().getFreeSlots() > 0) player.getInventory().addItem(item);
  else if (!Seal.hasNoBank(player) && player.getBank(0).getFreeSlots() > 0) {
    player.getBank(0).add(item, true);
    return ". It's in your bank";
  } else return ". You have no room for it: ask King Roald for it when you do";
  return "";
}
function replace(player) {
  const { no, lost } = replacement({ rank: prestigeOf(player), near: isNear(player), has: hasOne(player), room: player.getInventory().getFreeSlots() });
  if (no) return void player.sendMessage(no);
  for (const { item, name } of lost) {
    give(player, item);
    player.sendMessage(`King Roald gives you another ${name}.`);
  }
}

function prestige(player) {
  const no = why(player);
  if (no) return void player.sendMessage(no);
  const skills = player.getSkillManager(), rank = prestigeOf(player) + 1, { times, name } = RANKS[rank - 1];
  for (const skill of core.Skill.values()) skills.setLevel(skill, startOf(skill.getName()));
  player.setAttribute(PRESTIGE, rank);
  dress(player);
  player.performGraphic(new core.Graphic(FIREWORKS, core.GraphicHeight.HIGH));
  core.World.sendMessage(`<img=${Icons.iconOf(rank)}><col=a05a00>${player.getDisplayName()} has prestiged for the ${times.toLowerCase()} time!</col>`);
  const where = give(player, RANKS[rank - 1].item);
  player.sendMessage(`You earn the <col=a05a00>${name}</col>${where}. Your XP rate is now ${timesOf(player.getAttribute(RATE), rank)} x.`);
  api.emitCustomEvent("prestige2010:done", { player, rank });
}
function go(player) {
  const no = why(player);
  if (no) return void player.sendMessage(no);
  window.panel.close(player);
  api.sendMultiChatboxPrompt(player, "Start all your skills over from level 1? You can't undo it.", "Yes, prestige.", () => prestige(player), "No, not yet.", () => window.open(player));
}

function talk(event) {
  if (!event.npc?.homePrestige || event.clickType !== TALK) return;
  event.handled = true;
  window.open(event.player);
}

module.exports = {
  name: "Prestige",
  description: "Start every skill over at 99 for an item, a dot by the name and a slower XP rate, three times at most.",
  register(given) {
    api = given;
    core = api.core;
    window = Window.make({ see, go, replace });
    window.panel.register(api);
    Seal.register(api);
    api.registerWeaponProfile({ itemIds: [BLADE], attackSpeed: BLADE_TICKS });
    api.persistAttribute(PRESTIGE, null);
    api.onPlayerLogin(({ player }) => after(player, () => { sendPictures(player); dress(player); }));
    api.onCustomEvent("account:refresh-chat-icons", ({ player }) => after(player, dress));
    api.onServerStartup(() => {
      const npc = api.spawnNpc({ id: KING, x: KING_AT[0], y: KING_AT[1], z: 0, wanderRadius: 0, face: core.Direction.SOUTH.getId() });
      if (npc) npc.homePrestige = true;
    });
    api.onBeforeNpcInteraction(talk);
    api.registerCommand("prestige", ({ player }) => { window.open(player); return true; }, core.PlayerRights.NONE, "See your prestige and what it takes");
  },
};
