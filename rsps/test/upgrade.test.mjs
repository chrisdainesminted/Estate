import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const Rules = require("../upgrade/server/Rules.Upgrade.js"), Levels = require("../upgrade/server/Levels.Upgrade.js"), Islands = require("../home/server/Islands.Home.js");
const WEAPON = 3, BODY = 4;
const swing = (attack, strength) => [0, attack, 0, 0, 0, 0, 0, 0, 0, 0, strength, 0, 0, 0];
const classify = (name, more) => Rules.classify({ name, slot: WEAPON, level: 70, bonuses: swing(80, 80), stacks: false, ...more });

test("the better something is, the more an upgrade takes, and the less often it works", () => {
  const whip = classify("Abyssal whip"), bow = classify("Twisted bow", { bonuses: [0, 0, 0, 0, 70, 0, 0, 0, 0, 0, 0, 20, 0, 0] });
  assert.deepEqual(whip, { family: "abyssal whip", group: 1, kind: "melee" });
  const needs = (kind) => [0, 1, 2, 3, 4].map((level) => { const { chance, costs } = Rules.tryFor(kind, level); return [chance, ...costs.map(({ need }) => need)]; });
  assert.deepEqual(needs(whip), [[90, 20, 1, 5], [75, 40, 2, 10], [60, 60, 3, 15], [45, 80, 5, 20], [30, 120, 8, 30]]);
  assert.deepEqual(needs(bow)[4], [30, 2400, 32, 120]);
  assert.equal(bow.kind, "ranged");
  assert.equal(Rules.tryFor(whip, Rules.MOST), null);
  // One group after the other pays more.
  assert.deepEqual(["Abyssal whip", "Bandos godsword", "Osmumten's fang", "Torva platebody", "Scythe of vitur"].map((name) => Rules.GROUPS[classify(name).group].pays), [10, 25, 60, 120, 200]);
});

test("the ring leaves out what is lent, broken or too weak", () => {
  for (const name of ["Primal longsword", "Dharok's greataxe 0/100 (broken)", "Bandos chaps", "Armadyl coif", "Crystal bow (basic)", "Fire cape", "Dominion longsword (T3)"]) assert.equal(classify(name), null, name);
  assert.equal(classify("Rune scimitar", { level: 40 }), null);
  assert.equal(classify("Dragon arrow", { stacks: true }), null);
  assert.equal(classify("Dharok's platebody 25", { slot: BODY }).family, "dharok's platebody");
  // Cheap robes of the gods aren't Armadyl's armour.
  assert.deepEqual([classify("Armadyl robe top").group, classify("Armadyl chestplate").group], [1, 2]);
  // The mage takes nothing that anybody could buy by the dozen.
  assert.deepEqual([Rules.paysFor(classify("Black salamander"), 200), Rules.paysFor(classify("Abyssal whip"), 1_500_000), Rules.paysFor(null, 9e9)], [0, 10, 0]);
});

test("harder bosses have more shards", () => {
  assert.deepEqual([Rules.shardsFrom("Nex", () => 0.9), Rules.shardsFrom("Vorkath", () => 0.9), Rules.shardsFrom("Giant Mole", () => 0.9), Rules.shardsFrom("Giant Mole", () => 0.1), Rules.shardsFrom(null, () => 0.039), Rules.shardsFrom(null, () => 0.04)], [3, 1, 0, 1, 1, 0]);
});

const GREATAXE = 21, PICKAXE = 22, INFERNAL = 23, SCIMITAR = 24, LENT_AXE = 25, AXE = 26, RAPIER = 27, HOLY = 28, BAG = 29, CORE = Rules.CORES.melee.item, STONE = Rules.STONE.item, CHARM = 12160;
const WHIP = 1, WHIP_NOTE = 2, MIX = 3, FURY = 4, TORTURE = 5, RANCOUR = 6, BREAD = 7, TOKEN = Rules.TOKEN.item, SHARD = Rules.SHARD.item, RUNITE = Rules.KINDS.melee.item;
const NECK = [15, 15, 15, 0, 0, 0, 0, 0, 0, 0, 10, 0, 0, 2];
const THINGS = {
  [WHIP]: { name: "Abyssal whip", slot: WEAPON, bonuses: swing(82, 82), price: 1_500_000 }, [WHIP_NOTE]: { name: "Abyssal whip", plain: WHIP }, [MIX]: { name: "Volcanic abyssal whip", slot: WEAPON, bonuses: swing(82, 82), price: 1_500_000 },
  [TORTURE]: { name: "Amulet of torture", slot: 2, bonuses: NECK, price: 9e6 }, [RANCOUR]: { name: "Amulet of rancour", slot: 2, bonuses: NECK, price: 9e7 }, [FURY]: { name: "Amulet of fury", slot: 2, bonuses: NECK, price: 2e6 },
  [GREATAXE]: { name: "Dharok's greataxe", slot: WEAPON, bonuses: swing(103, 105), price: 1_243_120 }, [SCIMITAR]: { name: "Dragon scimitar", slot: WEAPON, bonuses: swing(67, 66), price: 59_576 },
  [PICKAXE]: { name: "Dragon pickaxe", slot: WEAPON, bonuses: swing(38, 42), price: 558_473 }, [INFERNAL]: { name: "Infernal pickaxe (uncharged)", slot: WEAPON, bonuses: swing(38, 42), price: 99_800 },
  [AXE]: { name: "Crystal axe", slot: WEAPON, bonuses: swing(38, 42), price: 520_000 }, [LENT_AXE]: { name: "Crystal axe", slot: WEAPON, bonuses: swing(38, 42), price: 1 },
  [RAPIER]: { name: "Ghrazi rapier", slot: WEAPON, bonuses: [94, 55, 0, 0, 0, 0, 0, 0, 0, 0, 89, 0, 0, 0], price: 9e7 }, [HOLY]: { name: "Holy ghrazi rapier", slot: WEAPON, bonuses: [94, 55, 0, 0, 0, 0, 0, 0, 0, 0, 89, 0, 0, 0], price: 9e7 },
  [BAG]: { name: "Looting bag" }, ...Object.fromEntries(Object.values(Rules.CORES).map(({ item, name }) => [item, { name, stacks: true }])),
  [BREAD]: { name: "Bread" }, [STONE]: { name: "Perk Stone", stacks: true }, [CHARM]: { name: "Crimson charm", stacks: true }, [TOKEN]: { name: "Upgrade token", stacks: true }, [SHARD]: { name: "Rune shard", stacks: true }, [RUNITE]: { name: "Runite bar", stacks: true },
};
class Item {
  constructor(id, amount = 1, meta = null) { Object.assign(this, { id, amount, meta: { ...meta } }); }
  getId() { return this.id; }
  setId(id) { this.id = id; return this; }
  getAmount() { return this.amount; }
  getMeta() { return this.meta; }
  getMetaValue(key) { return this.meta[key]; }
  setMetaValue(key, value) { if (value === undefined) delete this.meta[key]; else this.meta[key] = value; return this; }
  getDefinition() { return definition(this.id); }
}
const definition = (id) => {
  const { name = "", slot = -1, bonuses = Array(14).fill(0), stacks = false, price = 0, plain } = THINGS[id] ?? {};
  return { getName: () => name, getEquipmentType: () => ({ getSlot: () => slot }), getRequirements: () => (slot < 0 ? undefined : [70]), getBonuses: () => bonuses, isStackable: () => stacks || Boolean(plain), getGuidePrice: () => price, isPlayerTradeable: () => true, getNoteId: () => (id === WHIP ? WHIP_NOTE : -1) };
};
function container(room, ...items) {
  const slots = Array.from({ length: room }, (_, i) => items[i] ?? new Item(-1, 0));
  const amount = (id) => slots.reduce((sum, item) => sum + (item.id === id ? item.amount : 0), 0);
  return {
    slots, getItems: () => slots, getAmount: amount, contains: (id) => amount(id) > 0, refreshItems() {}, getFreeSlots: () => slots.filter(({ id }) => id < 0).length,
    deleteNumber(id, count) { for (const item of slots) { const some = item.id === id ? Math.min(count, item.amount) : 0; count -= some; item.amount -= some; if (some && !item.amount) item.id = -1; } },
    deleteAtSlot(slot, count) { slots[slot].amount -= count; if (!slots[slot].amount) slots[slot] = new Item(-1, 0); },
    add(item) { const same = slots.find(({ id }) => id === item.id && THINGS[id].stacks); if (same) same.amount += item.amount; else slots[slots.findIndex(({ id }) => id < 0)] = item; },
  };
}
/** A game with one player, or more, and everything the plugin asks of it. */
function game({ pack = [], worn = [] } = {}) {
  const players = [], on = {}, ground = [], ticks = [], asked = [], spawned = [];
  const join = ({ pack = [], worn = [], at = Islands.world(Islands.STATION.at) } = {}) => {
    const inventory = container(28, ...pack), equipment = container(14, ...worn), bank = container(10), offer = container(28), said = [], sent = [], kept = new Map();
    const player = {
      said, sent, at, offer, inventory, equipment, bank, isRegistered: () => true, getInventory: () => inventory, getEquipment: () => equipment, getBanks: () => [bank], getBank: () => bank, sendMessage: (words) => said.push(words), getInterfaceId: () => -1,
      getTrading: () => ({ getState: () => 0, getContainer: () => offer, getInteract: () => null }), attributes: kept, getAttribute: (key) => kept.get(key), setAttribute: (key, value) => kept.set(key, value), performGraphic() {}, getDialogueManager: () => ({ startDialogues: ({ lines }) => said.push(...lines) }), getPrivateArea: () => null,
      getLocation: () => ({ getX: () => player.at[0], getY: () => player.at[1], getZ: () => 0 }), getSession: () => ({ sendClientPacket: (packet) => sent.push(packet) }), getDisplayName: () => "Hero",
      getPacketSender: () => new Proxy({}, { get: (_, name) => (name === "getVarp" ? () => 0 : () => player.getPacketSender()) }),
    };
    players.push(player);
    return player;
  };
  const core = {
    PlayerRights: {}, World: { getPlayers: () => [undefined, ...players], getItems: () => ground, sendMessage() {} }, Item, Graphic: class {}, GraphicHeight: {}, TradeState: { TRADE_SCREEN: 2 }, BonusManager: { update() {} },
    ItemDefinition: { forId: definition, unnotedId: (id) => THINGS[id]?.plain ?? id }, Skill: { WOODCUTTING: "chop", FISHING: "fish", MINING: "mine" }, CacheDefinitions: { getItem: () => ({ note: -1, noteTemplate: -1, stackability: 1 }) }, Bank: { getTabForItem: () => 0, layout: () => [] }, encodePluginMessage: (channel, data) => ({ channel, data }),
    NpcDialogue: class { constructor(_, __, text) { this.text = text; } }, EndDialogue: class {},
    DialogueChainBuilder: class { lines = []; add({ text }) { if (text) this.lines.push(text); return this; } }, Task: class {}, TaskManager: { submit() {} },
  };
  const api = new Proxy({ core, persistAttribute() {}, emitCustomEvent() {}, onCustomEvent: (name, act) => { on[name] = act; }, sendMultiChatboxPrompt: (_, ...words) => asked.push(words), spawnNpc: (npc) => { spawned.push(npc); return npc; } }, { get: (known, name) => known[name] ?? ((act) => { on[name] = act; }) });
  return { api, core, on, ground, ticks, asked, spawned, join, player: join({ pack, worn }) };
}

test("an upgraded item keeps its level when it turns into something else, and nobody gets one for free", () => {
  const { core, ground, join, player } = game({ pack: [new Item(WHIP), new Item(BREAD)] }), pack = player.inventory.slots, tick = () => Levels.look(player);
  Levels.init(core);
  const levels = () => pack.map(Levels.levelOf).filter(Boolean);
  tick();
  Levels.setLevel(pack[0], 3);
  tick();
  // Made anew by the game, as recolouring does.
  pack[0] = new Item(MIX); tick();
  assert.deepEqual([pack[0].id, levels()], [MIX, [3]]);
  // Swapped with somebody for another kind of whip.
  const other = join(); other.inventory.add(pack[0]);
  pack[0] = new Item(WHIP); tick();
  assert.deepEqual(levels(), []);
  // Put in the bank while another comes out of it; dropped while another is picked up.
  for (const away of [(item) => player.bank.add(item), (item) => ground.push({ getItem: () => item }), (item) => player.offer.add(item)]) {
    pack[0] = new Item(WHIP); Levels.setLevel(pack[0], 2); tick();
    away(pack[0]); pack[0] = new Item(MIX); tick();
    assert.deepEqual(levels(), []);
  }
  // One they had all along gets nothing when the upgraded one is gone for good.
  pack[2] = new Item(WHIP); Levels.setLevel(pack[2], 2); tick();
  pack[2] = new Item(-1, 0); tick();
  assert.deepEqual(levels(), []);
  // What it grew into takes more tokens, so some of the level goes.
  pack[3] = new Item(TORTURE); Levels.setLevel(pack[3], 5); tick();
  pack[3] = new Item(RANCOUR); tick();
  const kept = Levels.levelOf(pack[3]);
  assert.ok(kept > 0 && kept < 5);
  // Bread has no level to take, nor has something of another kind.
  pack[4] = new Item(FURY); pack[3] = new Item(BREAD); tick();
  assert.deepEqual(levels(), []);
});

test("worn items count for 4% more with every level", () => {
  const { core, player } = game({ worn: [new Item(WHIP), new Item(TORTURE)] });
  Levels.init(core);
  const bonuses = () => { const all = swing(97, 92); Levels.strengthen({ player, bonuses: all }); return [all[1], all[10], all[13]]; };
  assert.deepEqual(bonuses(), [97, 92, 0]);
  Levels.setLevel(player.equipment.slots[0], 5);
  // 20% of 82 is 16.4.
  assert.deepEqual(bonuses(), [113, 108, 0]);
});

/** What the perks ask other folders for, which only stand next to this one once installed. */
const Modules = require("node:module"), plainLoad = Modules._load;
Modules._load = function load(name, ...rest) {
  const beside = name.match(/^\.\.\/(dungeoneering|summoning)\/(Record|Things|Creatures)\./);
  if (!beside) return plainLoad.call(this, name, ...rest);
  return beside[2] === "Record" ? Record : beside[2] === "Things" ? { item: (id) => id } : { CHARMS: { crimson: CHARM } };
};
const Record = require("../dungeoneering/server/Record.Dungeoneering.js");

/** The plugin itself, with the dungeons' own things that it uses stood in for. */
function start(options, roll) {
  const world = Object.assign(game(options), { open: true, time: 0 }), looks = [], Module = require("node:module"), usual = Module._load;
  Module._load = function load(name, ...rest) {
    if (name === "../home/Islands.Home") return Islands;
    if (name === "../prestige/Owed.Prestige") return require("../prestige/server/Owed.Prestige.js");
    if (name === "../dungeoneering/Common.Dungeoneering") return { everyTick: (act) => looks.push(act) };
    if (name === "../prestige/Boons.Prestige") return require("../prestige/server/Boons.Prestige.js");
    if (name === "./PerkWindow.Upgrade") return { make: (press) => { world.perkPress = press; return { panel: { register() {}, close() { world.perksOpen = false; }, isOpen: () => Boolean(world.perksOpen) }, show: (_, view) => { world.perksOpen = true; world.perks = view; } }; } };
    if (name === "./Window.Upgrade") return { make: (press) => { world.press = press; return { panel: { register() {}, close() {}, isOpen: () => world.open }, wheel: {}, show: (_, view) => { world.view = view; } }; } };
    return usual.call(this, name, ...rest);
  };
  try {
    const file = require.resolve("../upgrade/server/Upgrade.plugin.js");
    for (const one of [file, require.resolve("../upgrade/server/Perks.Upgrade.js")]) delete require.cache[one];
    require(file).register(world.api, { roll: () => roll.now, locked: () => false, clock: () => world.time });
  } finally { Module._load = usual; }
  world.on.onServerStartup();
  // One try: the second click stops the wheel.
  return Object.assign(world, { tick: () => looks.forEach((act) => act()), once: (player) => { world.press.go(player); world.press.go(player); } });
}
const supplies = () => [new Item(TOKEN, 100), new Item(SHARD, 10), new Item(RUNITE, 50)];

test("a try takes what it costs, and one that fails leaves the item as it was", () => {
  const roll = { now: 0.95 }, world = start({ pack: [new Item(WHIP), ...supplies()] }, roll), { player, press, on, once } = world, [whip] = player.inventory.slots;
  const left = () => [TOKEN, SHARD, RUNITE].map(player.inventory.getAmount);
  on["upgrade2010:open"]({ player });
  assert.deepEqual([world.view.name, world.view.level, world.view.chance, world.view.costs.map(({ need, have }) => [need, have])], ["Abyssal whip", 0, 90, [[20, 100], [1, 10], [5, 50]]]);
  assert.deepEqual(world.view.lines, [["Slash attack", "82", "85.3"], ["Strength", "82", "85.3"]]);
  once(player);
  assert.deepEqual([Levels.levelOf(whip), left()], [0, [80, 9, 45]]);
  roll.now = 0.89; once(player);
  assert.deepEqual([Levels.levelOf(whip), left()], [1, [60, 8, 40]]);
  once(player);
  assert.deepEqual([Levels.levelOf(whip), left()], [1, [20, 6, 30]]);
  // Too few tokens: nothing happens.
  press.go(player);
  assert.deepEqual(left(), [20, 6, 30]);
  assert.match(player.said.at(-1), /20 x Upgrade token/);
  // Nor from the other end of the world.
  player.inventory.add(new Item(TOKEN, 5000)); player.at = [3200, 3200]; press.go(player);
  assert.equal(left()[0], 5020);
  // The player's own game hears of the level.
  world.tick(); world.tick();
  assert.deepEqual(player.sent.filter(({ channel }) => channel === "upgrade2010:levels").map(({ data }) => data.pack), [[], [[0, WHIP, 1]]]);
});

test("the Dark mage takes what is good enough, once the player says yes", () => {
  const { player, on, asked, spawned } = start({ pack: [new Item(WHIP), new Item(WHIP_NOTE, 3), new Item(BREAD)] }, { now: 0 }), tokens = () => player.inventory.getAmount(TOKEN);
  const [mage] = spawned, hold = (slot) => on.onItemOnNpc({ player, target: mage, slot, itemId: player.inventory.slots[slot].id });
  hold(2);
  assert.deepEqual([asked.length, player.said.length], [0, 1]);
  hold(0);
  assert.equal(tokens(), 0);
  asked.at(-1)[2](); asked.at(-1)[2]();
  assert.deepEqual([tokens(), player.inventory.getAmount(WHIP)], [10, 0]);
  hold(1); asked.at(-1)[4]();
  assert.deepEqual([tokens(), player.inventory.getAmount(WHIP_NOTE)], [40, 0]);
  on.onBeforeNpcInteraction({ player, npc: mage, clickType: 1 });
  assert.match(player.said.at(-3), /Bring me/);
});

test("the Dark mage makes an upgraded item plain again for three quarters of its tokens", () => {
  // Every level from I to V, for the first group and the last.
  assert.deepEqual([1, 2, 3, 4, 5].map((level) => [Rules.givesBack({ group: 1 }, level), Rules.givesBack({ group: 5 }, level)]), [[15, 300], [45, 900], [90, 1_800], [150, 3_000], [240, 4_800]]);
  const best = new Item(WHIP), { player, on, asked, spawned, tick } = start({ pack: [best, new Item(WHIP)] }, { now: 0 }), tokens = () => player.inventory.getAmount(TOKEN);
  const [mage] = spawned, hold = () => on.onItemOnNpc({ player, target: mage, slot: 0, itemId: WHIP });
  Levels.setLevel(best, 5); tick();
  on.onBeforeNpcInteraction({ player, npc: mage, clickType: 1 });
  assert.deepEqual([asked.at(-1)[1], asked.at(-1)[3]], ["Downgrade Abyssal whip (V) (240 tokens)", "Sacrifice Abyssal whip (10 tokens)"]);
  hold();
  const [, , yes] = asked.at(-1);
  // Not from the other end of the world, and only once.
  const { at } = player; player.at = [3200, 3200]; yes();
  assert.deepEqual([tokens(), Levels.levelOf(best)], [0, 5]);
  player.at = at; yes(); yes();
  assert.deepEqual([tokens(), Levels.levelOf(best), player.inventory.getAmount(WHIP)], [240, 0, 2]);
  // Its level is gone for good, also when it turns into something else at once.
  player.inventory.slots[0] = new Item(MIX); tick();
  assert.equal(Levels.levelOf(player.inventory.slots[0]), 0);
});

test("shards from bosses reach the pack, and those from below Daemonheim the bank", () => {
  const luck = { now: 0.1 }, { player, on, tick } = start({}, luck), killed = (boss) => on["prestige2010:killed"]({ player, boss });
  killed("Zulrah"); killed("Nex");
  tick(); tick();
  assert.equal(player.inventory.getAmount(SHARD), 4);
  assert.equal(player.said.length, 1);
  killed(null); tick();
  assert.equal(player.bank.getAmount(SHARD), 0);
  luck.now = 0.01; killed(null); tick();
  assert.deepEqual([player.bank.getAmount(SHARD), player.inventory.getAmount(SHARD)], [1, 4]);
  assert.match(player.said.at(-1), /in your bank/);
});

test("an upgraded item never goes to somebody else", async () => {
  const world = start({ pack: [new Item(WHIP), new Item(WHIP)] }, { now: 0 }), { player, on } = world, [first, second] = player.inventory.slots;
  Levels.setLevel(first, 5); Levels.setLevel(second, 2);
  // Told only as it goes to the killer: one that's kept or waits in a grave never gets here.
  assert.equal(on.onPlayerDeathItemDrop, undefined);
  on["upgrade2010:taken"]({ player, item: first });
  assert.equal(Levels.levelOf(first), 0);
  assert.match(player.said.at(-1), /left your Abyssal whip \(V\)/);
  assert.equal(Levels.levelOf(second), 2);
  // Trades, stakes and the ground each ask for the level.
  const { UPGRADE_EDITS } = await import("../upgrade/edits.mjs");
  for (const file of ["Trading.ts", "DuelArena.plugin.js", "ItemOnGround.ts", "ShopManager.ts", "GrandExchange.plugin.js"]) assert.ok(UPGRADE_EDITS.some(([path, edits]) => path.endsWith(file) && edits.some(([, to]) => to.includes(Levels.LEVEL))), file);
});

test("a Shard Finder loses a quarter less when a try fails, and finds half as many shards again", () => {
  const roll = { now: 0.95 }, world = start({ pack: [new Item(WHIP), ...supplies()] }, roll), { player, on, once } = world, told = [];
  const emit = world.api.emitCustomEvent;
  world.api.emitCustomEvent = (name, what) => { if (name === "relics2010:has") what.has = what.relic === "shard-finder"; else if (name === "relics2010:did") told.push([what.kind, what.amount]); else emit?.(name, what); };
  on["upgrade2010:open"]({ player });
  once(player);
  // 20 tokens, 1 shard and 5 bars: three quarters of each, and by chance one more for the rest of it.
  assert.deepEqual([TOKEN, SHARD, RUNITE].map(player.inventory.getAmount), [85, 10, 47]);
  assert.deepEqual(told, []);
  roll.now = 0;
  once(player);
  assert.deepEqual([TOKEN, SHARD, RUNITE].map(player.inventory.getAmount), [65, 9, 42]);
  assert.deepEqual(told, [["upgrade", 1]]);
});

test("the wheel stops where the chance fell, and nobody hears of it before", () => {
  const roll = { now: 0.2 }, world = start({ pack: [new Item(WHIP), ...supplies()] }, roll), { player, press, on, tick } = world, [whip] = player.inventory.slots;
  const wheel = () => player.sent.filter(({ channel }) => channel === "upgrade2010:wheel").at(-1).data;
  on["upgrade2010:open"]({ player });
  assert.equal(wheel().turn, "back");
  press.go(player);
  // It is settled at once, but only the wheel knows.
  assert.deepEqual([Levels.levelOf(whip), wheel(), world.view.state, world.view.level, player.said.length], [1, { turn: "round", at: 0.2, time: 4000 }, "turning", 0, 0]);
  world.time = 3900; tick();
  assert.equal(player.said.length, 0);
  world.time = 4000; tick();
  assert.deepEqual([wheel(), world.view.state, world.view.level], [{ turn: "still", won: true }, "won", 1]);
  assert.match(player.said.at(-1), /Abyssal whip \(I\) now/);
  // Then the next try is there.
  world.time = 6000; tick();
  assert.deepEqual([wheel().turn, world.view.state, world.view.chance], ["back", undefined, 75]);
  // One that fails, with the window shut halfway.
  roll.now = 0.8; press.go(player);
  world.open = false; tick();
  assert.match(player.said.at(-1), /Abyssal whip \(I\) is unharmed/);
  assert.equal(world.view.state, "turning");
});

test("the station's window has a drawing for everything on it", async () => {
  const { readdirSync } = await import("node:fs"), { CHANCES } = await import("../windows/wheel-sizes.mjs");
  const drawn = new Set(readdirSync(new URL("../windows/sprites/", import.meta.url)).map((file) => Number.parseInt(file, 10)));
  const whip = classify("Abyssal whip");
  assert.deepEqual([0, 1, 2, 3, 4].map((level) => Rules.tryFor(whip, level).chance), CHANCES);
  for (let id = 31193; id <= 31241; id++) assert.ok(drawn.has(id), `${id}`);
  for (let id = 31276; id <= 31281; id++) assert.ok(drawn.has(id), `${id}`);
});

const numbers = (thing) => [0, 1, 2, 3, 4].map((level) => { const next = Rules.tryFor(thing, level); return next && [next.chance, ...next.costs.map(({ need }) => need)]; });

test("dragon gear, Barrows and tools go to III for half the price, and what went to V still does", () => {
  const some = (name, level = 60) => classify(name, { level, price: 50_000 });
  const low = [
    "Dragon scimitar", "Dragon scimitar (or)", "Dragon dagger(p++)", "Dragon spear(kp)", "Dragon 2h sword (cr)", "Dragon longsword", "Dragon mace", "Dragon battleaxe", "Dragon halberd", "Dragon hasta", "Dragon shortsword", "Dragon crossbow",
    "Dragon med helm", "Dragon full helm (g)", "Dragon chainbody", "Dragon platebody", "Dragon platelegs", "Dragon plateskirt", "Dragon sq shield", "Dragon kiteshield", "Dragon boots", "Dragon defender (t)",
    "Ahrim's hood", "Dharok's greataxe 25", "Guthan's warspear", "Karil's crossbow", "Torag's hammers 100", "Verac's brassard", "Echo ahrim's staff",
  ];
  const tools = ["Dragon pickaxe", "Dragon pickaxe (or)", "Dragon axe", "Dragon felling axe", "Dragon harpoon (or)", "Infernal pickaxe (uncharged)", "Infernal axe", "Infernal harpoon (or)", "Crystal pickaxe (inactive)", "Crystal axe", "Crystal felling axe", "Crystal harpoon"];
  for (const name of [...low, ...tools]) assert.deepEqual([some(name)?.group, Rules.mostFor(some(name)), Rules.isTool(some(name))], [0, 3, tools.includes(name)], name);
  for (const name of ["Dragon claws (cr)", "Dragon warhammer", "Dragon hunter lance", "Dragon hunter crossbow (t)", "Dragonfire shield", "Dragonfire ward"]) assert.equal(Rules.mostFor(some(name)), 5, name);
  for (const name of ["Dragonstone platebody", "Dragon hunter wand", "Dragonic katana", "3rd Age pickaxe", "Echo pickaxe", "Trailblazer axe", "Rune pickaxe", "Corrupted dragon claws", "Primal pickaxe", "Zombie axe"]) assert.equal(some(name), null, name);
  // The gloves of a quest ask for less, thrown things stack, and what a minigame lends is worth nothing.
  assert.deepEqual([some("Dragon gloves", 40), classify("Dragon knife", { stacks: true }), classify("Dragon bolts", { slot: 13 }), classify("Dragon scimitar", { price: 30 }), classify("Crystal pickaxe", { price: 1 })], [null, null, null, null, null]);
  // One kind of tool, whatever it's called.
  assert.deepEqual([...new Set(["Infernal axe", "Infernal axe (or)", "Infernal axe (uncharged)"].map((name) => some(name).family))], ["infernal axe"]);
  assert.deepEqual(numbers(some("Dragon pickaxe")), [[90, 10, 1, 3], [75, 20, 1, 5], [60, 30, 2, 8], null, null]);
  assert.deepEqual(numbers(classify("Ahrim's robetop", { bonuses: [0, 0, 0, 30, 0, 0, 0, 0, 30, 0, 0, 0, 0, 0] })).slice(0, 3), [[90, 10, 1, 25], [75, 20, 1, 50], [60, 30, 2, 75]]);
  // No tokens for what a shop sells, or for a tool.
  assert.deepEqual(["Dragon scimitar", "Dragon platebody", "Dragon pickaxe", "Crystal axe", "Dharok's greataxe", "Dragon claws"].map((name) => Rules.paysFor(some(name), 1e6)), [0, 0, 0, 0, 10, 25]);
  // What was paid, and never more: above III it cost twice as much.
  assert.deepEqual([1, 2, 3, 4, 5].map((level) => Rules.givesBack({ group: 0 }, level)), [7, 22, 45, 150, 240]);
});

test("Barrows gear above III keeps what it has, and goes no further", () => {
  const world = start({ pack: [new Item(GREATAXE), ...supplies()] }, { now: 0 }), { player, press, on } = world, [axe] = player.inventory.slots;
  for (const level of [3, 4, 5]) {
    Levels.setLevel(axe, level);
    on["upgrade2010:open"]({ player });
    assert.deepEqual([world.view.full, world.view.most, world.view.lines[0].length], [true, level, 2]);
    press.go(player);
    assert.deepEqual([Levels.levelOf(axe), player.inventory.getAmount(TOKEN)], [level, 100]);
    assert.match(player.said.at(-1), /is at max level/);
  }
  // V still counts in full: 105 and 20% more.
  assert.equal(world.view.lines[1][1], "126");
});

test("the Dark mage has no use for dragon gear and tools, but makes them plain again", () => {
  const { player, on, asked, spawned, tick } = start({ pack: [new Item(SCIMITAR), new Item(PICKAXE)] }, { now: 0 }), [mage] = spawned;
  const hold = (slot) => on.onItemOnNpc({ player, target: mage, slot, itemId: player.inventory.slots[slot].id });
  hold(0); hold(1);
  assert.equal(asked.length, 0);
  assert.match(player.said.at(-1), /no use for that/);
  Levels.setLevel(player.inventory.slots[0], 3); tick();
  hold(0); asked.at(-1)[2]();
  assert.deepEqual([player.inventory.getAmount(TOKEN), Levels.levelOf(player.inventory.slots[0])], [45, 0]);
});

test("a tool gets faster and nothing else, and keeps its level when it turns into another", () => {
  const roll = { now: 0.5 }, world = start({ pack: [new Item(PICKAXE), new Item(LENT_AXE)] }, roll), { player, on, core, tick } = world, pack = player.inventory.slots;
  const row = (id = PICKAXE) => { const request = { player, pickaxe: { id, attemptIntervalTicks: 3, fastRollChance: 1 / 6 } }; on["mining:pickaxe-row"](request); return request.pickaxe; };
  const plain = row(), pace = ({ attemptIntervalTicks, fastRollChance }) => attemptIntervalTicks - fastRollChance;
  assert.equal(plain.fastRollChance, 1 / 6);
  for (const level of [1, 2, 3]) {
    Levels.setLevel(pack[0], level);
    // In the pack or in the hand.
    assert.ok(Math.abs(pace(plain) / pace(row()) - Rules.speedOf(level)) < 1e-9 && row().fastRollChance < 1);
    on["upgrade2010:open"]({ player });
    assert.deepEqual(world.view.lines, [["Speed", ...[["5%", "10%"], ["10%", "15%"], ["15%"]][level - 1]]]);
  }
  assert.equal(world.view.most, 3);
  // Another kind of pickaxe isn't any faster for it.
  assert.equal(row(INFERNAL).fastRollChance, 1 / 6);
  player.equipment.slots[0] = pack[0];
  const all = swing(38, 42); Levels.strengthen({ player, bonuses: all });
  assert.deepEqual(all, swing(38, 42));
  player.equipment.slots[0] = new Item(-1, 0);
  tick(); pack[0] = new Item(INFERNAL); tick();
  assert.equal(Levels.levelOf(pack[0]), 3);
  assert.ok(row(INFERNAL).fastRollChance > 1 / 2);
  // An axe: 4 ticks a try, over many of them.
  const emit = world.api.emitCustomEvent;
  world.api.emitCustomEvent = (name, query) => { if (name === "woodcutting:axe") query.axe = { id: AXE }; else emit?.(name, query); };
  const chop = () => { let sum = 0; for (let i = 0; i < 1000; i++) { roll.now = i / 1000; const request = { player, skill: core.Skill.WOODCUTTING, kind: "chop", ticks: 4 }; on["skills:action-interval"](request); sum += request.ticks; } return sum / 1000; };
  assert.equal(chop(), 4);
  // A plain one of the same kind beside it changes nothing.
  pack[2] = new Item(AXE); pack[3] = new Item(AXE); Levels.setLevel(pack[3], 2);
  assert.ok(Math.abs(chop() - 4 / 1.1) < 0.002);
});

test("tools turn into each other, and dragon boots never come out above III", () => {
  for (const [before, now] of [["Dragon axe", "Infernal axe"], ["Dragon pickaxe", "Crystal pickaxe"], ["Crystal harpoon (inactive)", "Dragon harpoon"], ["Dragon felling axe", "Crystal felling axe"], ["Infernal axe", "Infernal axe (uncharged)"], ["Dragon boots", "Primordial boots"]]) assert.ok(Rules.related(before, now), `${before} ${now}`);
  assert.ok(!Rules.related("Dragon axe", "Infernal pickaxe"));
  assert.deepEqual([Rules.carried(3, 0, 0), Rules.carried(5, 0, 0), Rules.carried(3, 0, 2), Rules.carried(5, 2, 0), Rules.carried(1, 2, 0)], [3, 5, 1, 3, 1]);
});

test("only weapons of raids and top bosses ascend, each with its own kind of core", () => {
  const ranged = [0, 0, 0, 0, 70, 0, 0, 0, 0, 0, 0, 20, 0, 0], magic = [0, 0, 0, 35, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0];
  for (const [name, core, bonuses] of [["Osmumten's fang (or)", "melee"], ["Holy ghrazi rapier", "melee"], ["Zaryte crossbow", "ranged", ranged], ["Kodai wand", "magic", magic], ["Twinflame staff", "magic"], ["Purging staff", "magic"], ["Scorching bow", "ranged", ranged], ["Twisted bow", "twisted", ranged], ["Sanguine scythe of vitur", "vitur"], ["Scythe of vitur (uncharged)", "vitur"], ["Tumeken's shadow (uncharged)", "tumeken", magic], ["Solgrim's spear", "melee"]]) assert.equal(classify(name, bonuses && { bonuses }).core, core, name);
  for (const name of ["Abyssal whip", "Armadyl godsword", "Dragon claws", "Dharok's greataxe", "Dragon scimitar", "Dragon pickaxe", "Chaotic rapier", "Arclight"]) assert.equal(classify(name).core, undefined, name);
  assert.equal(classify("Torva platebody", { slot: BODY }).core, undefined);
  // Only at V, for a core and what the try for V took.
  const fang = classify("Osmumten's fang");
  assert.deepEqual([0, 1, 2, 3, 4, 6].map((level) => Rules.ascensionOf(fang, level)), [null, null, null, null, null, null]);
  assert.deepEqual(Rules.ascensionOf(fang, 5).map(({ id, need }) => [id, need]), [[CORE, 1], [TOKEN, 720], [SHARD, 16], [RUNITE, 60]]);
  assert.equal(Rules.ascensionOf(classify("Abyssal whip"), 5), null);
  assert.deepEqual(["Zaryte crossbow", "Scythe of vitur (uncharged)", "Osmumten's fang (or)", "Ascension crossbows"].map((name) => Rules.named(name, Rules.ASCENDED)), ["Ascended Zaryte Crossbow", "Ascended Scythe of Vitur (uncharged)", "Ascended Osmumten's Fang (or)", "Ascended Crossbows"]);
  assert.deepEqual(Rules.extra([100, -5], Rules.ASCENDED).map(Math.round), [28, 0]);
  assert.deepEqual([Rules.carried(6, 3, 3), Rules.carried(6, 4, 2) <= 5], [6, true]);
});

test("raids have a core in 1 of 50 and their own in 1 of 100, top bosses one in 150", () => {
  const share = (boss) => { const found = {}; for (let i = 0; i < 30_000; i++) { const core = Rules.coreFrom(boss, () => (i + 0.5) / 30_000); if (core) found[core] = (found[core] ?? 0) + 1; } return found; };
  const shared = { melee: 200, ranged: 200, magic: 200 };
  for (const [boss, own] of [["Chambers of Xeric", "twisted"], ["Theatre of Blood: Hard Mode", "vitur"], ["Tombs of Amascut: Expert Mode", "tumeken"]]) assert.deepEqual(share(boss), { ...shared, [own]: 300 });
  assert.deepEqual(share("Fractured Archive"), shared);
  for (const boss of ["Nex", "The Nightmare", "Yama", "Sol Heredit"]) assert.deepEqual(Object.values(share(boss)).reduce((sum, n) => sum + n), 200);
  for (const boss of ["Zulrah", "Tombs of Amascut: Entry Mode", "Theatre of Blood: Entry Mode", "constructor", null]) assert.deepEqual(share(boss), {});
});

const readyToRise = (...more) => [new Item(RAPIER), new Item(CORE, 2), new Item(TOKEN, 1000), new Item(SHARD, 20), new Item(RUNITE, 100), ...more];
test("ascending asks first, always works, takes its cost once and can't be undone", () => {
  const world = start({ pack: readyToRise() }, { now: 0.999 }), { player, press, on, asked, spawned } = world, [rapier] = player.inventory.slots, saved = [];
  const emit = world.api.emitCustomEvent;
  world.api.emitCustomEvent = (name, what) => { if (name === "persistence:save") saved.push(what.player); else emit?.(name, what); };
  const left = () => [CORE, TOKEN, SHARD, RUNITE].map(player.inventory.getAmount);
  Levels.setLevel(rapier, 5);
  on["upgrade2010:open"]({ player });
  assert.deepEqual([world.view.rises, world.view.full, world.view.name, world.view.chance, world.view.costs.length], [true, false, "Ghrazi rapier (V)", undefined, 4]);
  assert.deepEqual(world.view.lines[0], ["Stab attack", "112.8", "120.3"]);
  press.go(player);
  const [, , yes, , no] = asked.at(-1);
  assert.deepEqual([left(), Levels.levelOf(rapier)], [[2, 1000, 20, 100], 5]);
  no();
  assert.equal(Levels.levelOf(rapier), 5);
  // Not from far away, and not once it's in the bank.
  const { at } = player; player.at = [3200, 3200]; yes(); player.at = at;
  player.inventory.slots[0] = new Item(-1, 0); yes(); player.inventory.slots[0] = rapier;
  assert.deepEqual([left(), Levels.levelOf(rapier), saved.length], [[2, 1000, 20, 100], 5, 0]);
  yes(); yes();
  assert.deepEqual([left(), Levels.levelOf(rapier), saved], [[1, 280, 4, 40], 6, [player]]);
  assert.match(player.said.at(-1), /an Ascended Ghrazi Rapier now/);
  assert.deepEqual([world.view.state, world.view.full, world.view.most, world.view.lines[0]], ["risen", true, 5, ["Stab attack", "120.3"]]);
  // At the ring it opens its perks now.
  assert.equal(world.view.room, true);
  press.go(player);
  assert.deepEqual([world.perks.name, world.perks.have], ["Ascended Ghrazi Rapier", []]);
  // The mage can do nothing with it, nor can what takes some weapons apart.
  const count = asked.length;
  on.onItemOnNpc({ player, target: spawned[0], slot: 0, itemId: RAPIER });
  assert.match(player.said.at(-1), /Nobody can undo that/);
  on.onBeforeNpcInteraction({ player, npc: spawned[0], clickType: 1 });
  assert.deepEqual([asked.length, Levels.levelOf(rapier)], [count, 6]);
  const revert = { player, item: rapier, option: "Revert" }, wield = { player, item: rapier, option: "Dismantle" };
  on.onItemAction(revert); on.onItemAction(wield);
  assert.deepEqual([revert.handled, wield.handled], [true, undefined]);
  const all = [94, 55, 0, 0, 0, 0, 0, 0, 0, 0, 89, 0, 0, 0]; player.equipment.slots[0] = rapier; Levels.strengthen({ player, bonuses: all });
  assert.deepEqual([all[0], all[10]], [120, 114]);
});

test("without the core nothing happens, and an abyssal whip has no more than V", () => {
  const { player, press, on, asked } = start({ pack: [new Item(RAPIER), ...supplies(), new Item(WHIP)] }, { now: 0 }), [rapier] = player.inventory.slots;
  Levels.setLevel(rapier, 5);
  press.go(player);
  assert.match(player.said.at(-1), /1 x Melee Core, 620 x Upgrade token/);
  assert.equal(asked.length, 0);
  Levels.setLevel(player.inventory.slots[4], 5); player.inventory.slots[0] = new Item(-1, 0);
  press.go(player);
  assert.match(player.said.at(-1), /Abyssal whip \(V\) is at max level/);
});

test("an ascended weapon stays one when it is made anew, and never becomes two", () => {
  const { core, player } = game({ pack: [new Item(RAPIER), new Item(BAG)] }), pack = player.inventory.slots, tick = () => Levels.look(player);
  Levels.init(core);
  Levels.setLevel(pack[0], 6); tick();
  const first = pack[0];
  pack[0] = new Item(HOLY); tick();
  assert.equal(Levels.levelOf(pack[0]), 6);
  // In a bag in the pack, or in one that only the player's own attributes know of, it is still there.
  for (const keep of [(one) => { pack[1].setMetaValue("looting-bag:items", [{ id: one.id, amount: 1, meta: { ...one.meta } }]); }, (one) => player.setAttribute("pet-bag", [{ id: one.id, amount: 1, meta: { ...one.meta } }])]) {
    pack[0] = new Item(RAPIER, 1, first.meta); pack[1] = new Item(BAG); player.attributes.clear(); tick();
    keep(pack[0]); pack[0] = new Item(HOLY); tick();
    assert.equal(Levels.levelOf(pack[0]), 0);
  }
});

test("a core from a boss reaches the pack or waits, and everybody hears of it once", () => {
  const luck = { now: 0.001 }, world = start({ pack: Array.from({ length: 28 }, () => new Item(BREAD)) }, luck), { player, on, tick } = world, told = [];
  world.core.ChatType = { BROADCAST: 1 };
  player.getPacketSender = () => new Proxy({}, { get: (_, name) => (name === "sendTypedMessage" ? (_, text) => told.push(text) : () => 0) });
  player.bank.slots.forEach((_, i) => { player.bank.slots[i] = new Item(BREAD); });
  on["prestige2010:killed"]({ player, boss: "Theatre of Blood" });
  luck.now = 0.025; on["prestige2010:killed"]({ player, boss: "Theatre of Blood" });
  luck.now = 0.5; on["prestige2010:killed"]({ player, boss: "Theatre of Blood" });
  assert.deepEqual(told, ["Hero found a Melee Core at Theatre of Blood!", "Hero found a Perk Stone at Theatre of Blood!", "Hero found a Vitur Core at Theatre of Blood!"]);
  tick(); tick();
  assert.equal(player.inventory.getAmount(CORE) + player.inventory.getAmount(STONE), 0);
  for (let i = 0; i < 4; i++) player.inventory.slots[i] = new Item(-1, 0);
  tick(); tick();
  assert.deepEqual([player.inventory.getAmount(CORE), player.inventory.getAmount(Rules.CORES.vitur.item), player.inventory.getAmount(STONE)], [1, 1, 1]);
});

test("the game's menus have the same name as the station", async () => {
  const { ascend } = await import("../upgrade/levels.ts");
  assert.equal(ascend("<col=ff9040>Zaryte crossbow</col>"), "<col=ff9040>Ascended Zaryte Crossbow</col>");
  assert.equal(ascend(ascend("<col=ff9040>Scythe of vitur (uncharged)")), "<col=ff9040>Ascended Scythe of Vitur (uncharged)");
  assert.equal(ascend("<col=ff9040>Coins</col><col=ffffff> -> <col=ff9040>Osmumten's fang</col>"), "<col=ff9040>Coins</col><col=ffffff> -> <col=ff9040>Ascended Osmumten's Fang</col>");
  for (const name of ["Ascension crossbows", "Tonalztics of ralos", "Bow of faerdhinen (c)"]) assert.equal(ascend(name), Rules.named(name, Rules.ASCENDED));
});

test("raids have a perk stone in 1 of 40, top bosses in 1 of 120, and nobody else", () => {
  const share = (boss) => { let found = 0; for (let i = 0; i < 12_000; i++) if (Rules.stoneFrom(boss, () => (i + 0.5) / 12_000)) found++; return found; };
  for (const boss of ["Chambers of Xeric", "Theatre of Blood: Hard Mode", "Tombs of Amascut", "Fractured Archive"]) assert.equal(share(boss), 300, boss);
  for (const boss of ["Nex", "The Nightmare", "Phosani's Nightmare", "Yama", "Sol Heredit"]) assert.equal(share(boss), 100, boss);
  for (const boss of ["Zulrah", "Tombs of Amascut: Entry Mode", "Theatre of Blood: Entry Mode", "constructor", null]) assert.equal(share(boss), 0, `${boss}`);
});

test("every kind of weapon has four perks, numbers only", () => {
  const all = (style) => Object.fromEntries(Rules.PERKS[style].map((one) => [one.name, Rules.flat([one]).flatMap((by, at) => (by ? [[at, by]] : []))]));
  const same = { Defence: [[5, 15], [6, 15], [7, 15], [8, 15], [9, 15]], Prayer: [[13, 3]] };
  assert.deepEqual(all("melee"), { Accuracy: [[0, 10], [1, 10], [2, 10]], Strength: [[10, 6]], ...same });
  assert.deepEqual(all("ranged"), { Accuracy: [[4, 10]], "Ranged Strength": [[11, 4]], ...same });
  assert.deepEqual(all("magic"), { Accuracy: [[3, 10]], "Magic Damage": [[12, 2]], ...same });
  assert.deepEqual(["Ghrazi rapier", "Twisted bow", "Scythe of vitur", "Tumeken's shadow", "Twinflame staff", "Abyssal whip"].map((name) => Rules.styleOf(classify(name))), ["melee", "ranged", "melee", "magic", "magic", null]);
  const keys = (words, style = "melee") => Rules.perksIn(words, style).map(({ key }) => key);
  assert.deepEqual([keys("accuracy,accuracy"), keys("prayer,power,defence"), keys("nonsense"), keys(undefined), keys("accuracy", null)], [["accuracy"], ["prayer", "power"], [], [], []]);
});

/** Somebody with an ascended rapier and enough for two perks. */
function withPerks(stones = 2, more = []) {
  const world = start({ pack: [new Item(RAPIER), new Item(STONE, stones), new Item(SHARD, 50), new Item(CHARM, 250), ...more] }, { now: 0.5 }), { player } = world, [rapier] = player.inventory.slots, saved = [], emit = world.api.emitCustomEvent;
  player.busy = () => false;
  world.api.emitCustomEvent = (name, what) => { if (name === "persistence:save") saved.push(Levels.perksOf(rapier).length); else emit?.(name, what); };
  Levels.setLevel(rapier, 6);
  const record = Record.recordOf(player); record.tokens = 50_000;
  const left = () => [...[STONE, SHARD, CHARM].map(player.inventory.getAmount), record.tokens], keys = () => Levels.perksOf(rapier).map(({ key }) => key);
  /** Picks one, says yes, and answers the last Yes. */
  const last = (key) => { world.perkPress.ask(player, key); world.asked.at(-1)[2](); return world.asked.at(-1)[4]; };
  world.on["upgrade2010:perks"]({ player });
  return Object.assign(world, { rapier, saved, record, left, keys, last });
}

test("a perk asks twice, takes its cost once and stays, and two different ones fit", () => {
  const world = withPerks(), { player, rapier, saved, left, keys, last, asked, perkPress } = world, full = [2, 50, 250, 50_000];
  assert.deepEqual(world.perks.costs.map(({ name, need, have }) => [name, need, have]), [["Perk Stone", 1, 2], ["Rune shards", 20, 50], ["Crimson charms", 100, 250], ["Dungeon tokens", 20_000, 50_000]]);
  perkPress.ask(player, "accuracy");
  assert.match(asked.at(-1)[0], /^Put Accuracy on your Ascended Ghrazi Rapier/);
  asked.at(-1)[4]();
  perkPress.ask(player, "accuracy"); asked.at(-1)[2]();
  // No comes first now, so that a double click doesn't say yes twice.
  assert.match(asked.at(-1)[1], /^No/);
  asked.at(-1)[2]();
  assert.deepEqual([left(), keys()], [full, []]);
  const yes = last("accuracy"), other = last("accuracy");
  yes(); yes(); other();
  assert.deepEqual([left(), keys(), saved], [[1, 30, 150, 30_000], ["accuracy"], [1]]);
  // Not the same one again.
  const count = asked.length; perkPress.ask(player, "accuracy"); perkPress.ask(player, "nonsense");
  assert.equal(asked.length, count);
  // Two windows at once: the second finds no more than is left.
  const one = last("prayer"), two = last("defence");
  one(); two();
  assert.deepEqual([left(), keys(), saved], [[0, 10, 50, 10_000], ["accuracy", "prayer"], [1, 2]]);
  assert.match(world.perks.note, /both its perks/);
  player.inventory.slots[2] = new Item(SHARD, 100); player.inventory.add(new Item(STONE, 5));
  for (const key of ["power", "defence"]) perkPress.ask(player, key);
  assert.deepEqual(keys(), ["accuracy", "prayer"]);
  const all = [94, 55, 0, 0, 0, 0, 0, 0, 0, 0, 89, 0, 0, 0]; player.equipment.slots[0] = rapier; Levels.strengthen({ player, bonuses: all });
  assert.deepEqual(all, [130, 80, 10, 0, 0, 0, 0, 0, 0, 0, 114, 0, 0, 3]);
  world.on["upgrade2010:open"]({ player });
  assert.deepEqual([world.view.room, world.view.lines], [false, [["Stab attack", "130.3"], ["Strength", "113.9"], ["Prayer", "3"]]]);
});

test("whatever changes before the last Yes, nothing is lost", () => {
  const { player, rapier, left, keys, last, record, perkPress, asked } = withPerks(), yes = last("defence"), full = left();
  const { at } = player; player.at = [3200, 3200]; yes(); player.at = at;
  player.inventory.slots[0] = new Item(-1, 0); yes(); player.inventory.slots[0] = rapier;
  player.isRegistered = () => false; yes(); player.isRegistered = () => true;
  assert.deepEqual([left(), keys()], [full, []]);
  for (const [take, back] of [[() => { record.tokens = 19_999; }, () => { record.tokens = 50_000; }], ...[1, 2, 3].map((slot) => { const item = player.inventory.slots[slot]; return [() => { player.inventory.slots[slot] = new Item(-1, 0); }, () => { player.inventory.slots[slot] = item; }]; })]) {
    take(); const now = left(); yes();
    assert.deepEqual([left(), keys()], [now, []]);
    assert.match(player.said.at(-1), /You still need/);
    back();
  }
  // Far away one can only look.
  player.at = [3200, 3200];
  const count = asked.length; perkPress.ask(player, "defence");
  assert.equal(asked.length, count);
  player.at = at;
  yes();
  assert.deepEqual(keys(), ["defence"]);
});

test("only what is ascended has perks, and all three kinds can be looked at anywhere", () => {
  const world = withPerks(), { player, rapier, perkPress, asked } = world;
  player.at = [3200, 3200]; perkPress.look(player, "magic");
  assert.deepEqual([world.perks.perks.map(({ name }) => name), world.perks.perks.some(({ free }) => free)], [["Accuracy", "Magic Damage", "Defence", "Prayer"], false]);
  player.at = Islands.world(Islands.STATION.at);
  // Another kind's perks don't go on it.
  perkPress.look(player, "magic"); perkPress.ask(player, "power");
  Levels.setLevel(rapier, 5); perkPress.look(player, "melee"); perkPress.ask(player, "power");
  assert.deepEqual([asked.length, world.perks.weapons], [0, []]);
  // It opens over nothing else somebody is doing.
  player.busy = () => true; world.perkPress.look(player, "ranged"); player.said.length = 0;
  world.on["upgrade2010:perks"]({ player });
  assert.deepEqual(player.said, []);
});

test("what the perks of a worn weapon bring can be asked for, so that nothing multiplies them", () => {
  const { player, rapier, ...world } = withPerks(), ask = () => { const query = { player, bonuses: null }; world.on["upgrade2010:perks-worn"](query); return query.bonuses; };
  Levels.setLevel(rapier, 6); player.getEquipment().getItems()[3] = rapier;
  assert.equal(ask(), null);
  Levels.addPerk(rapier, "accuracy"); Levels.addPerk(rapier, "prayer");
  assert.deepEqual(ask(), Rules.flat(Levels.perksOf(rapier)));
});

test("perks go along when a weapon is made anew, and a killer gets none", () => {
  const { core, player } = game({ pack: [new Item(RAPIER)] }), pack = player.inventory.slots, keys = (item) => Levels.perksOf(item).map(({ key }) => key);
  Levels.init(core);
  Levels.setLevel(pack[0], 6); Levels.addPerk(pack[0], "power"); Levels.addPerk(pack[0], "prayer"); Levels.look(player);
  pack[0] = new Item(HOLY); Levels.look(player);
  assert.deepEqual([Levels.levelOf(pack[0]), keys(pack[0])], [6, ["power", "prayer"]]);
  pack[0] = new Item(RAPIER); Levels.look(player);
  assert.deepEqual(keys(pack[0]), ["power", "prayer"]);
  Levels.clear(player, pack[0]);
  assert.deepEqual(pack[0].meta, {});
});

test("the perks' window has all its parts inside its frame", () => {
  const widgets = [], group = { createWidgetGroup: (id) => ({ widgets, uid: (one) => (id << 16) | one, add: (one, parent, more) => { const uid = (id << 16) | one; widgets.push({ uid, parent, ...more }); return uid; } }) };
  const before = Modules._load;
  Modules._load = function load(name, ...rest) { return name.endsWith("interface/widgetGroup") ? group : name.endsWith("dungeoneering/Panels.Dungeoneering") ? require("../dungeoneering/server/Panels.Dungeoneering.js") : before.call(this, name, ...rest); };
  try {
    const asked = [], { panel, show } = require("../upgrade/server/PerkWindow.Upgrade.js").make({ ask: (_, key) => asked.push(key) }), said = new Map(), shown = new Map();
    for (const { rawX: x = 0, rawY: y = 0, rawWidth: width, rawHeight: height } of widgets) assert.ok(x >= 0 && y >= 0 && x + width <= 508 && y + height <= 330, `${x},${y} ${width}x${height}`);
    const sender = { sendString: (words, id) => said.set(id, words), sendInterfaceDisplayState: (id, hidden) => shown.set(id, !hidden) };
    const player = { getInterfaceId: () => panel.id, getPacketSender: () => new Proxy(sender, { get: (all, name) => all[name] ?? (() => {}) }) };
    const [accuracy, power] = Rules.PERKS.melee;
    show(player, { weapons: [RAPIER], which: 0, name: "Ascended Ghrazi Rapier", own: "melee", style: "melee", have: [accuracy], note: "", perks: Rules.PERKS.melee.map((one) => ({ ...one, on: one === accuracy, free: one !== accuracy })), costs: [] });
    const words = [...said.values()].map((line) => line.replace(/<[^>]+>/g, ""));
    for (const line of ["Accuracy +10", "Room for a perk", "On it", power.gives]) assert.ok(words.includes(line), line);
    const buttons = widgets.filter(({ actions, isHidden }) => actions?.[0] === "Choose" && isHidden).map(({ uid }) => uid);
    assert.deepEqual(buttons.map((id) => shown.get(id)), [false, true, true, true]);
    panel.presses.get(buttons[1])(player);
    assert.deepEqual(asked, ["power"]);
  } finally { Modules._load = before; }
});
