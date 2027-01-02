/**
 * The Ashen Outposts: three burnt ruins in the Wilderness with gold, mithril and adamantite ore, yews and sharks, which
 * all come as bank notes out here, a chest each, and ash skeletons. Gathering is the game's own. Their land is made
 * while installing (ashen/land.mjs); all numbers are in Rules.Ashen.js.
 */
const fs = require("fs");
const path = require("path");
const Rules = require("./Rules.Ashen");

const fileOf = () => process.env.ASHEN2010_FILE || path.join(process.cwd(), "data/saves/ashen-outposts.json");
const GOLD = "a87800";
/** The skeletons' own numbers, the game's skeleton each is made from, and its level. */
const SKELETONS = [[40_030, 82, 45], [40_031, 6447, 63], [40_032, 6468, 87]];
/** How long until a skeleton stands up again, in ticks. */
const RESPAWN = 50;

let api, core, now, roll;
/** key of an outpost -> when its chest was last opened. */
let opened = {};
const isReal = (player) => Boolean(player?.isRegistered?.()) && !player.isPlayerBot?.();

function keep() {
  fs.mkdirSync(path.dirname(fileOf()), { recursive: true });
  fs.writeFileSync(`${fileOf()}.new`, JSON.stringify(opened));
  fs.renameSync(`${fileOf()}.new`, fileOf());
}

// ---- what one gathers ----

const siteOf = (at) => at && Rules.siteAt(at.getX(), at.getY(), at.getZ());
/** The bank note of something gathered out here, or 0 for anything else, or anywhere else. */
function noteFor(player, itemId) {
  if (!Rules.GATHERED.includes(itemId) || player.getPrivateArea?.() || !siteOf(player.getLocation())) return 0;
  const { note } = core.CacheDefinitions.getItem(itemId);
  return note > 0 ? note : 0;
}
/** The gatherer asks who takes what they got: as notes it goes into the pack here, and they add only what is left. */
function gather(request) {
  const { player, itemId, amount } = request, note = noteFor(player, itemId), left = amount - (request.stored || 0);
  if (!note || left <= 0) return;
  const pack = player.getInventory(), fits = Math.min(left, pack.getAddableAmount(new core.Item(note, left)));
  if (fits <= 0) return;
  pack.add(new core.Item(note, fits), true);
  request.stored = (request.stored || 0) + fits;
}
/** With a full pack one can go on, as the note has its pile already. */
function room(request) {
  const note = noteFor(request.player, request.itemId);
  if (note && request.player.getInventory().getAmount(note) > 0) request.room = true;
}
/** What a relic or Golden Rush doubles comes as a note too (relics/server/Perks.Relics.js). */
function double(request) {
  request.itemId = noteFor(request.player, request.itemId) || request.itemId;
}

// ---- the chests ----

function open(player, site) {
  if (!isReal(player)) return;
  const wait = Rules.wait(opened[site.key], now());
  if (wait) return void player.sendMessage(`The chest is empty. It fills again in ${Math.ceil(wait / 60_000)} minute${wait > 60_000 ? "s" : ""}.`);
  const pack = player.getInventory();
  if (pack.getFreeSlots() < 2) return void player.sendMessage("Make room for 2 things in your pack first.");
  const { coins, supply: [item, count], shard } = Rules.loot(roll), { note, name } = core.CacheDefinitions.getItem(item);
  // Written down first, so that a chest is never emptied twice.
  opened[site.key] = now();
  keep();
  pack.add(new core.Item(Rules.COINS, coins), true);
  pack.add(new core.Item(note, count), true);
  player.performAnimation(new core.Animation(832));
  player.sendMessage(`<col=${GOLD}>In the chest: ${coins.toLocaleString("en-US")} coins and ${count} x ${name}.</col>`);
  if (shard) api.emitCustomEvent("upgrade2010:find-shards", { player, count: 1 });
  api.emitCustomEvent("persistence:save", { player, reason: "ashen outposts" });
}
function clicked(event) {
  const { player, object } = event, at = object.getLocation(), site = siteOf(at);
  if (!site || event.handled) return;
  const id = object.getId();
  if (id === Rules.THINGS.chest) {
    event.handled = true;
    open(player, site);
  } else if (id === Rules.THINGS.yew) {
    // The burnt yew is a dead one to look at. Its wood is still good, and it is cut as any yew.
    event.handled = true;
    if (event.clickType > 1) return void player.sendMessage("A burnt yew. There is still good wood under the black.");
    api.emitCustomEvent("woodcutting:chop", { player, object, logId: 1515, handled: false });
  }
}

// ---- what walks there ----

function wake() {
  const { NpcDefinition, GameObject, ObjectManager, Location } = core;
  for (const [id, old, level] of SKELETONS) {
    // The game's skeleton of that level, all it can do, under our number.
    const ours = NpcDefinition.forId(id);
    Object.assign(ours, NpcDefinition.forId(old), { id, name: "Ash skeleton", examine: "It is still warm.", aggressive: true, combatLevel: level, respawn: RESPAWN });
  }
  const { SPOT_TOOLS_BY_NPC, TOOLS } = require("../../skills/Fishing.plugin.js");
  SPOT_TOOLS_BY_NPC.set(Rules.FISHING_SPOT, { Harpoon: TOOLS.SHARK_HARPOON });
  for (const site of Rules.SITES) {
    // The yews look dead, and a dead yew says "Clear". Ours say what one does with them.
    for (const at of site.things.yew) {
      const [x, y] = Rules.world(site, at), yew = new GameObject(Rules.THINGS.yew, new Location(x, y, 0), 10, 0);
      yew.getOps = () => ({ 0: "Chop down" });
      ObjectManager.register(yew, true);
    }
    for (const at of site.skeletons) {
      const [x, y] = Rules.world(site, at);
      api.spawnNpc({ id: site.npc, x, y, z: 0, wanderRadius: 2 });
    }
    for (const at of site.spots) {
      const [x, y] = Rules.world(site, at);
      api.spawnNpc({ id: Rules.FISHING_SPOT, x, y, z: 0, wanderRadius: 0 });
    }
  }
}
/** An ash skeleton drops what the skeleton it is made from drops. */
function drops(event) {
  const made = SKELETONS.find(([id]) => id === event.npcId);
  if (made) api.emitCustomEvent("npc-drops:roll-table", { player: event.player, npcId: made[1], drops: event.drops });
}

module.exports = {
  name: "AshenOutposts",
  description: "Three burnt ruins in the Wilderness: ore, yews and sharks as bank notes, a chest each and ash skeletons.",
  register(given, { clock = Date.now, chance = Math.random } = {}) {
    api = given;
    core = api.core;
    now = clock;
    roll = chance;
    opened = fs.existsSync(fileOf()) ? JSON.parse(fs.readFileSync(fileOf(), "utf8")) : {};
    api.onCustomEvent("storage:gather", gather);
    api.onCustomEvent("storage:room", room);
    api.onCustomEvent("relics2010:double-item", double);
    api.onBeforeObjectInteraction(clicked);
    api.onCustomEvent("npc-drops:add", drops);
    api.onServerStartup(wake);
  },
};
