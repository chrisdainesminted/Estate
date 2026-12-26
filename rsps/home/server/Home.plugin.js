/** Home, in Edgeville: where everybody starts, comes back to life and teleports to, with what a player needs around the bank. */
const { SHOPS, USUAL } = require("./Shops.Home");

const HOME = [3094, 3502, 0];
/** Who stands where: [who they are to the game, x, y, their shop]. Those without a shop do what they always do. */
const PEOPLE = [
  [2882, 3098, 3505, 9001], [2871, 3100, 3505, 9002], [2883, 3102, 3505, 9003], [11434, 3104, 3505, 9004], [1791, 3106, 3505, 9005], [1789, 3108, 3505, 9006], [8682, 3110, 3505, 9007],
  [13618, 3086, 3505], [13622, 3088, 3505], // Turael and Duradel
];
const TUTOR = [3094, 3505];
/** What stands where: [the game's object, x, y, which way it looks]. */
const THINGS = [
  [409, 3085, 3493, 0], // altar
  [31858, 3085, 3497, 0], // the Altar of the Occult, to change spellbooks
  [29241, 3085, 3488, 0], // pool
  [11730, 3101, 3488, 1], [11729, 3101, 3491, 1], [11734, 3101, 3494, 1], [11731, 3101, 3497, 1], // stalls: baker's, silk, silver, gem
];
const POOL = 29241;
const STARTED = "home2010:started";
const COINS = 995;
/** By name, or by number where several things share a name: [what, how many]. */
const STARTER = [[COINS, 50000], ["Iron scimitar"], ["Iron full helm"], ["Iron platebody"], ["Iron platelegs"], ["Iron kiteshield"], ["Shortbow"], ["Bronze arrow", 500], ["Staff of air"], ["Mind rune", 500], ["Bronze pickaxe"], ["Bronze axe"], ["Tinderbox"], ["Small fishing net"], ["Hammer"], ["Trout", 8]];
const HOME_SPELL = "Home Teleport";
/** Ours for the "Did you know?" line at login. */
const TIPS = [
  "The letters in your magic book take you to bosses, skilling, training and the Wilderness.",
  "Adventurer Jon, by the bank at home, can change your game mode or XP rate to something easier.",
  "With 99 in every skill, King Roald at home lets you start over for a diamond by your name and points for his shop.",
  "Monsters all over the world drop charms, which turn into familiars at a Summoning obelisk.",
  "The Dungeoneering tutor at home takes you to Daemonheim, where every floor is different.",
  "The pool at home restores everything, as often as you like.",
  "Deaths inside Daemonheim are safe, even for a Hardcore Ironman.",
  "Your familiar can come into the dungeons of Daemonheim with you.",
];

let core, api;
const names = new Map();

/** The first plain item of a name: not a note, and one that players may trade if there is such a one. */
function itemCalled(name) {
  if (!names.size) {
    const cache = core.CacheDefinitions;
    for (let id = 0; id < 27000; id++) {
      const item = cache.getItem(id);
      if (!item?.name || item.name === "null" || (item.noteTemplate ?? -1) >= 0 || (item.placeholderTemplate ?? -1) >= 0) continue;
      const known = names.get(item.name);
      if (!known || (!known.trade && item.isTradable)) names.set(item.name, { id, trade: Boolean(item.isTradable) });
    }
  }
  return names.get(name)?.id;
}

/** Puts our tips in the game's own list, and takes out those about boats. */
function tell(tips) {
  const others = tips.filter((tip) => !/\bboats?\b/i.test(tip) && !TIPS.some((ours) => tip.includes(ours)));
  tips.splice(0, tips.length, ...others, ...TIPS.map((tip) => `Did you know? ${tip}</col>`));
}

function openShops() {
  const missing = [];
  for (const { id, name, stock } of SHOPS) {
    const seen = new Set();
    const goods = stock.map((entry) => (Array.isArray(entry) ? entry : [entry, USUAL])).flatMap(([item, amount]) => {
      const itemId = itemCalled(item);
      if (itemId === undefined) missing.push(item);
      if (itemId === undefined || seen.has(itemId)) return [];
      seen.add(itemId);
      return [{ id: itemId, amount, restockTicks: 1, price: null }];
    });
    core.ShopManager.registerShop(new core.ShopDefinition(id, name, "COINS", goods, 1, 100, 100, "home", { sellsAt: 1000, buysAt: 600, changePer: 0 }));
  }
  if (missing.length) console.warn(`[home] nothing is called: ${missing.join(", ")}`);
  return missing;
}

function furnish() {
  const { GameObject, Location, ObjectManager } = core;
  for (const [id, x, y, face] of THINGS) ObjectManager.register(new GameObject(id, new Location(x, y, 0), 10, face, null), true);
  for (const [id, x, y, shop] of PEOPLE) {
    const npc = api.spawnNpc({ id, x, y, z: 0, wanderRadius: 0, face: core.Direction.SOUTH.getId() });
    if (npc && shop) npc.homeShop = shop;
  }
  api.emitCustomEvent("dungeoneering:tutor", { x: TUTOR[0], y: TUTOR[1] });
}

function clickPerson(event) {
  const shop = event.npc?.homeShop;
  if (!shop) return;
  event.handled = true;
  core.ShopManager.open(event.player, shop);
}

/** Heals somebody and gives back everything that runs out. */
function drink(player) {
  const skills = player.getSkillManager();
  player.performAnimation(new core.Animation(7305));
  for (const skill of core.Skill.values()) if (skills.getCurrentLevel(skill) < skills.getMaxLevel(skill)) skills.setCurrentLevel(skill, skills.getMaxLevel(skill), true);
  player.setRunEnergy?.(100);
  player.setSpecialPercentage?.(100);
  core.CombatSpecial?.updateBar?.(player);
  player.getPacketSender().sendRunEnergy?.();
  api.emitCustomEvent("home2010:drunk", { player });
  player.sendMessage("The water makes you feel as good as new.");
}

function clickThing(event) {
  const { object } = event;
  if (object.getId() !== POOL || object.getPrivateArea?.()) return;
  event.handled = true;
  if (event.clickType === 1) drink(event.player);
}

function welcome({ player, isNewAccount }) {
  if (!isNewAccount || player.getAttribute(STARTED)) return;
  player.setAttribute(STARTED, 1);
  for (const [name, amount = 1] of STARTER) {
    const id = Number.isInteger(name) ? name : itemCalled(name);
    const stacks = core.CacheDefinitions.getItem(id)?.stackability === 1;
    for (let i = 0; id !== undefined && i < (stacks ? 1 : amount); i++) player.getInventory().add(new core.Item(id, stacks ? amount : 1));
  }
  player.sendMessage("The letters in your magic book take you around: <col=a00000>B</col>osses, <col=006000>S</col>killing, <col=0000a0>T</col>raining and <col=600080>W</col>ilderness.");
}

function goHome(player) {
  // On a dungeon floor, home is where the floor starts.
  const leaving = { player, handled: false };
  api.emitCustomEvent("home2010:leaving", leaving);
  if (leaving.handled) return;
  const [x, y, z] = HOME;
  const to = new core.Location(x + Math.floor(Math.random() * 3) - 1, y + Math.floor(Math.random() * 2), z);
  if (core.TeleportHandler.checkReqs(player, to)) core.TeleportHandler.teleport(player, to, core.TeleportType.NORMAL, false);
}

module.exports = {
  name: "Home",
  description: "Home in Edgeville: shops, altars, a healing pool, stalls and Slayer masters around the bank, and a starter kit.",
  tell,
  register(given) {
    api = given;
    core = api.core;
    tell(require("../../interface/data/login-tips.json").tips);
    api.persistAttribute(STARTED, 0);
    api.onServerStartup(() => { openShops(); furnish(); });
    api.onBeforeNpcInteraction(clickPerson);
    api.onBeforeObjectInteraction(clickThing);
    api.onPlayerLogin(welcome);
    api.onSpellCast((event) => { if (event.spellName === HOME_SPELL) { event.handled = true; goHome(event.player); } });
    api.onCustomEvent("home2010:teleport", ({ player }) => goHome(player));
    api.registerCommand("home", ({ player }) => { goHome(player); return true; }, core.PlayerRights.NONE, "Teleport home");
  },
};
