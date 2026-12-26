/**
 * King Roald, in the temple at home, lets a player with 99 in every skill begin again: once, twice,
 * three times. Each time brings an item, a dot beside their name, and slower XP. He also replaces
 * an item somebody has lost.
 */
const { RANKS, IMP, weaponOf, weaponFrom, rewardOf, startOf, refusal, replacement } = require("./Ranks.Prestige");
const Icons = require("./Icons.Prestige");
const Imp = require("./Imp.Prestige");
const Window = require("./Window.Prestige");
const Islands = require("../home/Islands.Home");
const Weapons = require("./Weapons.Prestige");
const { PRESTIGE, prestigeOf, timesOf } = require("../modes/Choices.Modes");

const RATE = "modes2010:rate", WEAPON = "prestige2010:weapon";
const KING = 5215, KING_AT = Islands.world(Islands.KING), TALK = 1, CLOSE = 10;
const FIREWORKS = 199;
let api, core, window, picker;

const levelsOf = (player) => core.Skill.values().map((skill) => [skill.getName(), player.getSkillManager().getMaxLevel(skill)]);
const isNear = (player) => {
  const at = player.getLocation();
  return at.getZ() === 0 && !player.getPrivateArea() && Math.max(Math.abs(at.getX() - KING_AT[0]), Math.abs(at.getY() - KING_AT[1])) <= CLOSE;
};
const isWearing = (player) => player.getEquipment().getItems().some((item) => item && item.getId() > 0);
const familiarOf = (player) => require("../dungeoneering/Familiars.Dungeoneering").familiarOf(player);
const see = (player) => ({ rank: prestigeOf(player), levels: levelsOf(player), rate: player.getAttribute(RATE), weapon: player.getAttribute(WEAPON) });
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

const hasOne = (player) => (item) => (item === IMP ? Imp.holds(player) : [player.getInventory(), player.getEquipment(), ...player.getBanks()].some((place) => place?.contains(item)));
/** Hands over an item, or puts it in the bank when there's no room. Says where it went. */
function give(player, id) {
  const item = new core.Item(id, 1);
  if (player.getInventory().getFreeSlots() > 0) player.getInventory().addItem(item);
  else if (!Imp.hasNoBank(player) && player.getBank(0).getFreeSlots() > 0) {
    player.getBank(0).add(item, true);
    return ". It's in your bank";
  } else return ". You have no room for it: ask King Roald for it when you do";
  return "";
}
function replace(player) {
  const { no, lost } = replacement({ ...see(player), near: isNear(player), has: hasOne(player), room: player.getInventory().getFreeSlots() });
  if (no) return void player.sendMessage(no);
  for (const { item, name } of lost) {
    give(player, item);
    player.sendMessage(`King Roald gives you another ${name}.`);
  }
}

/** Gives the weapon the colour of the rate its owner plays, wherever they keep it. Only an easier rate can be changed to, so a gold one was never anything less. */
function match(player) {
  for (const place of [player.getInventory(), player.getEquipment(), ...player.getBanks()]) {
    let changed = false;
    for (const item of place?.getItems() ?? []) {
      const right = item && weaponFrom(item.getId())?.items[player.getAttribute(RATE)];
      if (!right || right === item.getId()) continue;
      item.setId(right);
      changed = true;
    }
    if (!changed) continue;
    if (place === player.getInventory() || place === player.getEquipment()) place.refreshItems();
    if (place === player.getEquipment()) player.getUpdateFlag().flag(core.Flag.APPEARANCE);
  }
}

/** Whether somebody has earned a weapon and not yet said which. */
const canPick = (player) => prestigeOf(player) >= RANKS.length && !weaponOf(player.getAttribute(WEAPON));
function pick(player, { id }) {
  picker.panel.close(player);
  if (!canPick(player)) return;
  const { item, name } = rewardOf(RANKS[RANKS.length - 1], { ...see(player), weapon: id });
  api.sendMultiChatboxPrompt(player, `Take the ${name}? You can't swap it later.`, `Yes, the ${id}.`, () => {
    if (!canPick(player)) return;
    player.setAttribute(WEAPON, id);
    player.sendMessage(`You take the <col=a05a00>${name}</col>${give(player, item)}.`);
  }, "No, let me look again.", () => picker.open(player));
}
/** The prestige window, or the choice of weapon for somebody who still has it to make. */
const open = (player) => (canPick(player) ? picker : window).open(player);

function prestige(player) {
  const no = why(player);
  if (no) return void player.sendMessage(no);
  const skills = player.getSkillManager(), rank = prestigeOf(player) + 1, { times, name } = RANKS[rank - 1];
  for (const skill of core.Skill.values()) skills.setLevel(skill, startOf(skill.getName()));
  player.setAttribute(PRESTIGE, rank);
  dress(player);
  player.performGraphic(new core.Graphic(FIREWORKS, core.GraphicHeight.HIGH));
  core.World.sendMessage(`<img=${Icons.iconOf(rank)}><col=a05a00>${player.getDisplayName()} has prestiged for the ${times.toLowerCase()} time!</col>`);
  const { item } = rewardOf(RANKS[rank - 1], see(player));
  const earned = RANKS[rank - 1].shows ? "Your imp grows stronger: now and then it finds you one more of what you gather" : `You earn ${rank === 1 ? "an" : "a"} <col=a05a00>${name}</col>${item ? give(player, item) : ""}`;
  player.sendMessage(`${earned}. Your XP rate is now ${timesOf(player.getAttribute(RATE), rank)} x.`);
  api.emitCustomEvent("prestige2010:done", { player, rank });
  if (canPick(player)) picker.open(player);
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
  open(event.player);
}

module.exports = {
  name: "Prestige",
  description: "Start every skill over at 99 for an item, a dot by the name and a slower XP rate, three times at most.",
  register(given) {
    api = given;
    core = api.core;
    window = Window.make({ see, go, replace });
    window.panel.register(api);
    Imp.register(api, { rank: prestigeOf });
    Imp.appear();
    picker = Weapons.makePicker({ pick, rateOf: (player) => player.getAttribute(RATE) });
    picker.panel.register(api);
    Weapons.registerWeapons(api);
    api.persistAttribute(PRESTIGE, null);
    api.persistAttribute(WEAPON, null);
    api.onPlayerLogin(({ player }) => after(player, () => { sendPictures(player); dress(player); match(player); }));
    api.onCustomEvent("modes2010:chosen", ({ player }) => match(player));
    api.onCustomEvent("account:refresh-chat-icons", ({ player }) => after(player, dress));
    api.onServerStartup(() => {
      const npc = api.spawnNpc({ id: KING, x: KING_AT[0], y: KING_AT[1], z: 0, wanderRadius: 0, face: core.Direction.SOUTH.getId() });
      if (npc) npc.homePrestige = true;
    });
    api.onBeforeNpcInteraction(talk);
    api.registerCommand("prestige", ({ player }) => { open(player); return true; }, core.PlayerRights.NONE, "See your prestige and what it takes");
  },
};
