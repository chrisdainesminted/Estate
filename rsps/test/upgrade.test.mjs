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

const GREATAXE = 21, PICKAXE = 22, INFERNAL = 23, SCIMITAR = 24, LENT_AXE = 25, AXE = 26;
const WHIP = 1, WHIP_NOTE = 2, MIX = 3, FURY = 4, TORTURE = 5, RANCOUR = 6, BREAD = 7, TOKEN = Rules.TOKEN.item, SHARD = Rules.SHARD.item, RUNITE = Rules.KINDS.melee.item;
const NECK = [15, 15, 15, 0, 0, 0, 0, 0, 0, 0, 10, 0, 0, 2];
const THINGS = {
  [WHIP]: { name: "Abyssal whip", slot: WEAPON, bonuses: swing(82, 82), price: 1_500_000 }, [WHIP_NOTE]: { name: "Abyssal whip", plain: WHIP }, [MIX]: { name: "Volcanic abyssal whip", slot: WEAPON, bonuses: swing(82, 82), price: 1_500_000 },
  [TORTURE]: { name: "Amulet of torture", slot: 2, bonuses: NECK, price: 9e6 }, [RANCOUR]: { name: "Amulet of rancour", slot: 2, bonuses: NECK, price: 9e7 }, [FURY]: { name: "Amulet of fury", slot: 2, bonuses: NECK, price: 2e6 },
  [GREATAXE]: { name: "Dharok's greataxe", slot: WEAPON, bonuses: swing(103, 105), price: 1_243_120 }, [SCIMITAR]: { name: "Dragon scimitar", slot: WEAPON, bonuses: swing(67, 66), price: 59_576 },
  [PICKAXE]: { name: "Dragon pickaxe", slot: WEAPON, bonuses: swing(38, 42), price: 558_473 }, [INFERNAL]: { name: "Infernal pickaxe (uncharged)", slot: WEAPON, bonuses: swing(38, 42), price: 99_800 },
  [AXE]: { name: "Crystal axe", slot: WEAPON, bonuses: swing(38, 42), price: 520_000 }, [LENT_AXE]: { name: "Crystal axe", slot: WEAPON, bonuses: swing(38, 42), price: 1 },
  [BREAD]: { name: "Bread" }, [TOKEN]: { name: "Upgrade token", stacks: true }, [SHARD]: { name: "Rune shard", stacks: true }, [RUNITE]: { name: "Runite bar", stacks: true },
};
class Item {
  constructor(id, amount = 1, meta = null) { Object.assign(this, { id, amount, meta: { ...meta } }); }
  getId() { return this.id; }
  setId(id) { this.id = id; return this; }
  getAmount() { return this.amount; }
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
      getTrading: () => ({ getState: () => 0, getContainer: () => offer, getInteract: () => null }), getAttribute: (key) => kept.get(key), setAttribute: (key, value) => kept.set(key, value), performGraphic() {}, getDialogueManager: () => ({ startDialogues: ({ lines }) => said.push(...lines) }), getPrivateArea: () => null,
      getLocation: () => ({ getX: () => player.at[0], getY: () => player.at[1], getZ: () => 0 }), getSession: () => ({ sendClientPacket: (packet) => sent.push(packet) }), getDisplayName: () => "Hero",
      getPacketSender: () => new Proxy({}, { get: (_, name) => (name === "getVarp" ? () => 0 : () => player.getPacketSender()) }),
    };
    players.push(player);
    return player;
  };
  const core = {
    World: { getPlayers: () => [undefined, ...players], getItems: () => ground, sendMessage() {} }, Item, Graphic: class {}, GraphicHeight: {}, TradeState: { TRADE_SCREEN: 2 }, BonusManager: { update() {} },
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

/** The plugin itself, with the dungeons' own things that it uses stood in for. */
function start(options, roll) {
  const world = Object.assign(game(options), { open: true, time: 0 }), looks = [], Module = require("node:module"), usual = Module._load;
  Module._load = function load(name, ...rest) {
    if (name === "../home/Islands.Home") return Islands;
    if (name === "../prestige/Owed.Prestige") return require("../prestige/server/Owed.Prestige.js");
    if (name === "../dungeoneering/Common.Dungeoneering") return { everyTick: (act) => looks.push(act) };
    if (name === "../prestige/Boons.Prestige") return require("../prestige/server/Boons.Prestige.js");
    if (name === "./Window.Upgrade") return { make: (press) => { world.press = press; return { panel: { register() {}, isOpen: () => world.open }, wheel: {}, show: (_, view) => { world.view = view; } }; } };
    return usual.call(this, name, ...rest);
  };
  try {
    const file = require.resolve("../upgrade/server/Upgrade.plugin.js");
    delete require.cache[file];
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
  const world = start({ pack: [new Item(WHIP), new Item(WHIP)] }, { now: 0 }), { player, on } = world, [first, second] = player.inventory.slots, killer = world.join();
  Levels.setLevel(first, 5); Levels.setLevel(second, 2);
  const die = (item, more) => { on.onPlayerDeathItemDrop({ player, killer, item, kept: false, shouldDropItems: true, ...more }); return Levels.levelOf(item); };
  // One that's kept keeps its level, and so does one that waits in a grave.
  assert.deepEqual([die(first, { kept: true }), die(first, { killer: null }), die(first, { shouldDropItems: false })], [5, 5, 5]);
  assert.equal(die(first), 0);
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
