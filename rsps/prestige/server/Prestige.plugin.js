/**
 * King Roald, by the bank at home, lets a player with 99 in every skill begin again: once, twice,
 * three times. Each time brings a rank beside their name, points for his shop, and slower XP.
 */
const { RANKS, REWARDS, startOf, refusal, cantBuy } = require("./Ranks.Prestige");
const Icons = require("./Icons.Prestige");
const Window = require("./Window.Prestige");
const { PRESTIGE, prestigeOf, timesOf } = require("../modes/Choices.Modes");
const { CHARMS } = require("../summoning/Creatures.Summoning");

const POINTS = "prestige2010:points", RATE = "modes2010:rate";
const KING = 5215, KING_AT = [3096, 3505], TALK = 1, CLOSE = 10;
const FIREWORKS = 199;

let api, core, window;

const pointsOf = (player) => player.getAttribute(POINTS) ?? 0;
const levelsOf = (player) => core.Skill.values().map((skill) => [skill.getName(), player.getSkillManager().getMaxLevel(skill)]);
const isNear = (player) => {
  const at = player.getLocation();
  return at.getZ() === 0 && !player.getPrivateArea() && Math.max(Math.abs(at.getX() - KING_AT[0]), Math.abs(at.getY() - KING_AT[1])) <= CLOSE;
};
const isWearing = (player) => player.getEquipment().getItems().some((item) => item && item.getId() > 0);
const familiarOf = (player) => require("../dungeoneering/Familiars.Dungeoneering").familiarOf(player);
const see = (player) => ({ rank: prestigeOf(player), points: pointsOf(player), levels: levelsOf(player), rate: player.getAttribute(RATE) });
const why = (player) => refusal({ ...see(player), worn: isWearing(player), familiar: Boolean(familiarOf(player)), near: isNear(player) });

/** The rank's pictures before somebody's name, after any the game itself put there. */
function dress(player) {
  const icons = [...player.getChatIcons().filter((icon) => !Icons.isOurs(icon)), ...Icons.iconsOf(prestigeOf(player))];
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

function prestige(player) {
  const no = why(player);
  if (no) return void player.sendMessage(no);
  const skills = player.getSkillManager(), rank = prestigeOf(player) + 1, { name, times, points } = RANKS[rank - 1];
  for (const skill of core.Skill.values()) skills.setLevel(skill, startOf(skill.getName()));
  player.setAttribute(PRESTIGE, rank);
  player.setAttribute(POINTS, pointsOf(player) + points);
  dress(player);
  player.performGraphic(new core.Graphic(FIREWORKS, core.GraphicHeight.HIGH));
  const icons = Icons.iconsOf(rank).slice(0, 1).map((icon) => `<img=${icon}>`).join("");
  core.World.sendMessage(`${icons}<col=a05a00>${player.getDisplayName()} has prestiged for the ${times.toLowerCase()} time and now holds the rank of ${name}!</col>`);
  player.sendMessage(`You gain ${points} prestige points. Your XP rate is now ${timesOf(player.getAttribute(RATE), rank)} x.`);
  api.emitCustomEvent("prestige2010:done", { player, rank });
}
function go(player) {
  const no = why(player);
  if (no) return void player.sendMessage(no);
  window.ranks.close(player);
  api.sendMultiChatboxPrompt(player, "Start all your skills over from level 1? You can't undo it.", "Yes, prestige.", () => prestige(player), "No, not yet.", () => window.open(player));
}

const idOf = (reward) => reward.id ?? (reward.charm ? require("../dungeoneering/Things.Dungeoneering").item(CHARMS[reward.charm]) : core.ItemIdentifiers[reward.item]);
/** The rewards as they are handed out: what doesn't stack and comes by the lot is a bank note. */
function stock() {
  return REWARDS.map((reward) => {
    const shown = idOf(reward), item = core.CacheDefinitions.getItem(shown), amount = reward.amount ?? 1;
    if (!item) throw new Error(`[prestige] nothing is called ${reward.item ?? reward.name ?? reward.charm}`);
    const noted = amount > 1 && item.stackability !== 1;
    if (noted && !(item.note > 0)) throw new Error(`[prestige] ${item.name} has no bank note`);
    return { ...reward, shown, amount, gives: noted ? item.note : shown, name: reward.name ?? item.name };
  });
}
const hasRoom = (player, { gives, amount }) => player.getInventory().getFreeSlots() > 0 || (amount > 1 && player.getInventory().contains(gives));
function buy(player, reward) {
  const no = cantBuy({ ...see(player), room: hasRoom(player, reward) }, reward);
  if (no) return void player.sendMessage(no);
  player.setAttribute(POINTS, pointsOf(player) - reward.price);
  player.getInventory().addItem(new core.Item(reward.gives, reward.amount));
  player.sendMessage(`You buy ${reward.amount > 1 ? `${reward.amount} x ` : ""}${reward.name}. You have ${pointsOf(player)} prestige points left.`);
}
function ask(player, reward) {
  const no = cantBuy({ ...see(player), room: hasRoom(player, reward) }, reward);
  if (no) return void player.sendMessage(no);
  const back = () => window.openShop(player);
  window.shop.close(player);
  api.sendMultiChatboxPrompt(player, `Buy ${reward.amount > 1 ? `${reward.amount} x ` : ""}${reward.name} for ${reward.price} points?`, "Yes", () => { buy(player, reward); back(); }, "No", back);
}

function talk(event) {
  if (!event.npc?.homePrestige || event.clickType !== TALK) return;
  event.handled = true;
  window.open(event.player);
}

module.exports = {
  name: "Prestige",
  description: "Start every skill over at 99 for a rank, points and a slower XP rate, three times at most.",
  register(given) {
    api = given;
    core = api.core;
    window = Window.make({ see, go, goods: stock(), ask });
    window.ranks.register(api);
    window.shop.register(api);
    api.persistAttribute(PRESTIGE, null);
    api.persistAttribute(POINTS, null);
    api.onPlayerLogin(({ player }) => after(player, () => { sendPictures(player); dress(player); }));
    api.onCustomEvent("account:refresh-chat-icons", ({ player }) => after(player, dress));
    api.onServerStartup(() => {
      const npc = api.spawnNpc({ id: KING, x: KING_AT[0], y: KING_AT[1], z: 0, wanderRadius: 0, face: core.Direction.SOUTH.getId() });
      if (npc) npc.homePrestige = true;
    });
    api.onBeforeNpcInteraction(talk);
    api.registerCommand("prestige", ({ player }) => { window.open(player); return true; }, core.PlayerRights.NONE, "See your prestige rank and what it takes");
  },
};
