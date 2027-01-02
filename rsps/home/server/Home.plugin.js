/** Home, on islands in the sky: where everybody starts, comes back to life and teleports to, with what a player needs. */
const { SHOPS, USUAL } = require("./Shops.Home");
const Eternal = require("./Eternal.Home");
const Islands = require("./Islands.Home");

const { FACING, turned, world } = Islands;
/** Who stands where: [who they are to the game, tile, which way they look, their shop]. Those without a shop do what they always do. */
const PEOPLE = [
  ...Islands.SHOPS.map(({ keeper, keeperAt, facing, shop }) => [keeper, keeperAt, facing, shop]),
  ...Islands.STANDS.flatMap(({ at, facing, clerk, banker }) => [[clerk, Islands.CLERK], [banker, Islands.BANKER]].map(([id, place]) => {
    const [dx, dy] = turned(place, facing);
    return [id, [at[0] + dx, at[1] + dy], facing];
  })),
  [13618, Islands.TURAEL, "S"], [13622, Islands.DURADEL, "S"],
];
const POOL = Islands.POOL.id;
/** From how many tiles away the people of home are seen. Elsewhere it is 15, and the square is wider than that. */
const SEEN = 45;
/** Whose sky somebody is under. The next place may put up its own before this one takes its down (worldboss/server/WorldBoss.plugin.js). */
const SKY = "sky2010:over";
const STARTED = "home2010:started";
const COINS = 995;
/** By name, or by number where several things share a name: [what, how many]. */
const STARTER = [[COINS, 50000], ["Iron scimitar"], ["Iron full helm"], ["Iron platebody"], ["Iron platelegs"], ["Iron kiteshield"], ["Shortbow"], ["Bronze arrow", 500], ["Staff of air"], ["Mind rune", 500], ["Bronze pickaxe"], ["Bronze axe"], ["Tinderbox"], ["Small fishing net"], ["Hammer"], ["Trout", 8]];
const HOME_SPELL = "Home Teleport";
/** Ours for the "Did you know?" line at login. */
const TIPS = [
  "The symbols in your magic book take you to bosses, skilling, training and the Wilderness.",
  "Adventurer Jon, by the fountain at home, can change your game mode or XP rate to something easier.",
  "With 99 in every skill, King Roald, in the temple at home, lets you start over and earn something nobody can buy.",
  "Monsters all over the world drop charms, which turn into familiars at a Summoning obelisk.",
  "The circle of light on the square at home is a portal. It opens the teleport window.",
  "Daemonheim is under the skilling teleports. Every one of its floors is different each time.",
  "The shops at home are in the temple on the southern island.",
  "The Eternal spots around the pool at home train a skill until you stop, at half the experience.",
  "The rune ring at home makes your best gear stronger. Bosses have the shards for it, and the Dark mage beside it has the tokens.",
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
  for (const [id, at, facing, shop] of PEOPLE) {
    const [x, y] = world(at), npc = api.spawnNpc({ id, x, y, z: 0, wanderRadius: 0, direction: FACING[facing].person });
    if (npc && shop) npc.homeShop = shop;
  }
}

/** The sky of home is only over home. An event may put another one up (events/server). */
function sky(player) {
  const over = { sky: Islands.SKY };
  api.emitCustomEvent("home2010:sky", over);
  player.getPacketSender().sendCameraSkybox(over.sky);
}
function arrive({ player }) {
  player.setAttribute(SKY, "home");
  sky(player);
  player.setNpcViewDistance(SEEN);
}
function depart({ player }) {
  if (player.getAttribute(SKY) === "home") {
    player.getPacketSender().sendCameraSkybox(-1);
    player.setNpcViewDistance(null);
  }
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
  if (object.getId() === Islands.PORTAL) {
    event.handled = true;
    api.emitCustomEvent("teleports2010:open", { player: event.player });
    return;
  }
  if (object.getId() === Islands.STATION.id) {
    event.handled = true;
    api.emitCustomEvent("upgrade2010:open", { player: event.player });
    return;
  }
  if (Eternal.click(event)) { event.handled = true; return; }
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
  player.sendMessage("The symbols in your magic book take you around: <col=a00000>bosses</col>, <col=006000>skilling</col>, <col=0000a0>training</col> and the <col=600080>Wilderness</col>.");
}

function goHome(player) {
  // On a dungeon floor, home is where the floor starts.
  const leaving = { player, handled: false };
  api.emitCustomEvent("home2010:leaving", leaving);
  if (leaving.handled) return;
  const [x, y] = world(Islands.ARRIVAL);
  const to = new core.Location(x + Math.floor(Math.random() * 3) - 1, y + Math.floor(Math.random() * 2), 0);
  if (core.TeleportHandler.checkReqs(player, to)) core.TeleportHandler.teleport(player, to, core.TeleportType.NORMAL, false);
}

module.exports = {
  name: "Home",
  description: "Home on islands in the sky: exchange stands, shops, altars, a healing pool, a portal and a temple, and a starter kit.",
  tell,
  register(given) {
    api = given;
    core = api.core;
    tell(require("../../interface/data/login-tips.json").tips);
    api.persistAttribute(STARTED, 0);
    Eternal.attach(api, itemCalled);
    api.onServerStartup(() => { openShops(); furnish(); });
    api.onBeforeNpcInteraction(clickPerson);
    api.onBeforeObjectInteraction(clickThing);
    api.onPlayerLogin(welcome);
    api.onZoneEnter(Islands.ZONE, arrive);
    api.onZoneExit(Islands.ZONE, depart);
    api.onSpellCast((event) => { if (event.spellName === HOME_SPELL) { event.handled = true; goHome(event.player); } });
    api.onCustomEvent("home2010:sky-changed", ({ player }) => { if (player.getAttribute(SKY) === "home") sky(player); });
    api.onCustomEvent("home2010:teleport", ({ player }) => goHome(player));
    api.registerCommand("home", ({ player }) => { goHome(player); return true; }, core.PlayerRights.NONE, "Teleport home");
  },
};
