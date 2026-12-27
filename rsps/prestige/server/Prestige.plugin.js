/**
 * King Roald, in the temple at home, lets a player with 99 in every skill begin again: once, twice,
 * three times. Each time brings an item, a dot beside their name, and slower XP. He also replaces
 * an item somebody has lost, and swaps the second one for a Royal seal.
 */
const { RANKS, PETS, SEAL, pickedOf, thingFrom, rewardOf, startOf, refusal, replacement } = require("./Ranks.Prestige");
const Icons = require("./Icons.Prestige");
const Bank = require("./Bank.Prestige");
const Boons = require("./Boons.Prestige");
const Gem = require("./Gem.Prestige");
const Pet = require("./Pet.Prestige");
const { makePicker } = require("./Picker.Prestige");
const Window = require("./Window.Prestige");
const Islands = require("../home/Islands.Home");
const Seal = require("./Seal.Prestige");
const Weapons = require("./Weapons.Prestige");
const Souls = require("./Souls.Prestige");
const { PRESTIGE, prestigeOf, timesOf } = require("../modes/Choices.Modes");

const RATE = "modes2010:rate";
/** Which thing each time brought them, by its place in RANKS. */
const PICKED = [null, "prestige2010:boon", "prestige2010:weapon"];
const BOON = 1, WEAPON = 2, NOT_LATER = "You can't swap it later.";
const KING = 5215, KING_AT = Islands.world(Islands.KING), TALK = 1, CLOSE = 10;
const FIREWORKS = 199;
let api, core, window, pickers;

const levelsOf = (player) => core.Skill.values().map((skill) => [skill.getName(), player.getSkillManager().getMaxLevel(skill)]);
const isNear = (player) => {
  const at = player.getLocation();
  return at.getZ() === 0 && !player.getPrivateArea() && Math.max(Math.abs(at.getX() - KING_AT[0]), Math.abs(at.getY() - KING_AT[1])) <= CLOSE;
};
const isWearing = (player) => player.getEquipment().getItems().some((item) => item && item.getId() > 0);
const familiarOf = (player) => require("../dungeoneering/Familiars.Dungeoneering").familiarOf(player);
const see = (player) => ({ rank: prestigeOf(player), levels: levelsOf(player), rate: player.getAttribute(RATE), picks: PICKED.map((key) => key && player.getAttribute(key)) });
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

const hasOne = (player) => (item) => (Object.values(PETS).some((pet) => pet.item === item) ? Pet.holds(player) : [player.getInventory(), player.getEquipment(), ...player.getBanks()].some((place) => place?.contains(item)));
/** Hands over an item, or puts it in the bank when there's no room. Says where it went. */
function give(player, id) {
  const item = new core.Item(id, 1);
  if (player.getInventory().getFreeSlots() > 0) player.getInventory().addItem(item);
  else if (!Bank.hasNoBank(api, player) && player.getBank(0).getFreeSlots() > 0) {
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

/** Gives what they earned the kind and colour of the rate they play, wherever they keep it. */
function match(player) {
  Pet.match(player);
  for (const place of [player.getInventory(), player.getEquipment(), ...player.getBanks()]) {
    let changed = false;
    for (const item of place?.getItems() ?? []) {
      const right = item && thingFrom(item.getId())?.items[player.getAttribute(RATE)];
      if (!right || right === item.getId()) continue;
      item.setId(right);
      changed = true;
    }
    if (!changed) continue;
    if (place === player.getInventory() || place === player.getEquipment()) place.refreshItems();
    if (place === player.getEquipment()) player.getUpdateFlag().flag(core.Flag.APPEARANCE);
  }
}

/** Which time's things somebody has earned and not yet picked from, or 0. */
const toPick = (player) => [BOON, WEAPON].find((rank) => prestigeOf(player) > rank && !pickedOf(rank, see(player).picks)) ?? 0;
/** What somebody picked the second time, for a seal to swap, or null. */
const boonOf = (player) => (prestigeOf(player) > BOON ? pickedOf(BOON, see(player).picks) : null);
const holdsSeal = (player) => player.getInventory().contains(SEAL.item);
const canSwap = (player) => Boolean(boonOf(player)) && holdsSeal(player) && isNear(player);

function pick(player, rank, thing) {
  pickers[rank].panel.close(player);
  const swaps = rank === BOON && toPick(player) !== BOON;
  if (swaps ? !canSwap(player) : toPick(player) !== rank) return;
  if (swaps && boonOf(player) === thing) return void player.sendMessage(`You already have the ${thing.id}.`);
  const picks = [];
  picks[rank] = thing.id;
  const { item, name } = rewardOf(rank, { ...see(player), picks });
  const words = swaps ? `Swap your ${boonOf(player).id} and the ${SEAL.name} for the ${name}?` : `Take the ${name}? ${rank === BOON ? `Only a ${SEAL.name} swaps it later.` : NOT_LATER}`;
  api.sendMultiChatboxPrompt(player, words, `Yes, the ${thing.id}.`, () => {
    if (swaps ? !canSwap(player) : toPick(player) !== rank) return;
    if (swaps) {
      player.getInventory().deleteNumber(SEAL.item, 1);
      takeAway(player, boonOf(player));
    }
    player.setAttribute(PICKED[rank], thing.id);
    player.sendMessage(`You take the <col=a05a00>${name}</col>${give(player, item)}.`);
  }, "No, let me look again.", () => pickers[rank].open(player));
}
/** Every one of a thing they have, wherever they keep it. */
function takeAway(player, { items }) {
  for (const place of [player.getInventory(), player.getEquipment(), ...player.getBanks()]) {
    let gone = false;
    for (const item of Object.values(items)) while (place?.contains(item)) { place.deleteNumber(item, 1); gone = true; }
    if (gone && place === player.getEquipment()) player.getUpdateFlag().flag(core.Flag.APPEARANCE);
  }
}
/** The prestige window, or the choice for somebody who still has one to make. */
const open = (player) => (toPick(player) ? pickers[toPick(player)] : window).open(player);

function prestige(player) {
  const no = why(player);
  if (no) return void player.sendMessage(no);
  const skills = player.getSkillManager(), rank = prestigeOf(player) + 1, { times } = RANKS[rank - 1];
  for (const skill of core.Skill.values()) skills.setLevel(skill, startOf(skill.getName()));
  player.setAttribute(PRESTIGE, rank);
  dress(player);
  player.performGraphic(new core.Graphic(FIREWORKS, core.GraphicHeight.HIGH));
  core.World.sendMessage(`<img=${Icons.iconOf(rank)}><col=a05a00>${player.getDisplayName()} has prestiged for the ${times.toLowerCase()} time!</col>`);
  const { item, name } = rewardOf(rank - 1, see(player));
  const earned = item ? `You earn ${/^[AEIOU]/.test(name) ? "an" : "a"} <col=a05a00>${name}</col>${give(player, item)}` : `You earn a pick of three: the ${RANKS[rank - 1].choice.map(({ id }) => id).join(", the ")}`;
  player.sendMessage(`${earned}. Your XP rate is now ${timesOf(player.getAttribute(RATE), rank)} x.`);
  api.emitCustomEvent("prestige2010:done", { player, rank });
  if (toPick(player)) open(player);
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
  const { player } = event;
  if (toPick(player) || !canSwap(player)) return void open(player);
  api.sendMultiChatboxPrompt(player, `King Roald sees your ${SEAL.name}.`, `Swap my ${boonOf(player).id} for another.`, () => pickers[BOON].open(player), "Show me my prestige.", () => window.open(player));
}
/** The seal, held out to the king. */
function hold(event) {
  if (!event.target?.homePrestige || event.itemId !== SEAL.item) return;
  event.handled = true;
  const { player } = event;
  if (toPick(player)) return void open(player);
  if (!boonOf(player)) return void player.sendMessage("King Roald swaps what the second prestige brings for this. You haven't earned that yet.");
  pickers[BOON].open(player);
}

module.exports = {
  name: "Prestige",
  description: "Start every skill over at 99 for an item, a dot by the name and a slower XP rate, three times at most.",
  register(given) {
    api = given;
    core = api.core;
    window = Window.make({ see, go, replace });
    window.panel.register(api);
    const rateOf = (player) => player.getAttribute(RATE);
    Pet.register(api, { rateOf });
    Pet.appear();
    Boons.register(api, { picked: (player) => boonOf(player)?.id, rate: rateOf });
    Gem.register(api);
    Seal.register(api);
    const souls = Souls.register(api), { everyTick } = require("../dungeoneering/Common.Dungeoneering");
    everyTick(Seal.look);
    everyTick(souls.beat);
    const picker = (rank, more) => makePicker({ ...more, things: RANKS[rank].choice, rateOf, pick: (player, thing) => pick(player, rank, thing) });
    pickers = {
      [BOON]: picker(BOON, { group: 30122, title: "Choose your reward", note: (player) => (toPick(player) === BOON ? `You can pick one. Only a ${SEAL.name} swaps it for another.` : `You have the ${boonOf(player)?.id}. Pick what to swap it for.`) }),
      [WEAPON]: picker(WEAPON, { group: 30119, title: "Choose your weapon", note: () => "You can pick one. Its colour and strength go with your XP rate." }),
    };
    for (const { panel } of Object.values(pickers)) panel.register(api);
    Weapons.registerWeapons(api);
    api.persistAttribute(PRESTIGE, null);
    for (const key of PICKED.slice(BOON)) api.persistAttribute(key, null);
    api.onPlayerLogin(({ player }) => after(player, () => { sendPictures(player); dress(player); match(player); }));
    api.onCustomEvent("modes2010:chosen", ({ player }) => match(player));
    api.onCustomEvent("account:refresh-chat-icons", ({ player }) => after(player, dress));
    api.onServerStartup(() => {
      const npc = api.spawnNpc({ id: KING, x: KING_AT[0], y: KING_AT[1], z: 0, wanderRadius: 0, face: core.Direction.SOUTH.getId() });
      if (npc) npc.homePrestige = true;
    });
    api.onBeforeNpcInteraction(talk);
    api.onItemOnNpc(hold);
    api.registerCommand("prestige", ({ player }) => { open(player); return true; }, core.PlayerRights.NONE, "See your prestige and what it takes");
  },
};
