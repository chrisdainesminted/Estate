import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const { Market, MOST, DEAREST, short } = require("../stores/server/Rules.Stores.js");
const NAMES = { 1: "Abyssal whip", 3: "Volcanic abyssal whip", 4: "Magic logs", 995: "Coins" };

test("a store holds 32 things, and the same thing at the same price is one of them", () => {
  const market = new Market();
  const first = market.add("ann", { id: 4, amount: 10, price: 500 });
  assert.equal(market.add("ann", { id: 4, amount: 5, price: 500 }), first);
  assert.notEqual(market.add("ann", { id: 4, amount: 5, price: 600 }), first);
  // One with charges of its own never joins a pile.
  const charged = { charges: 3 };
  market.add("ann", { id: 1, amount: 1, price: 9, meta: charged }); market.add("ann", { id: 1, amount: 1, price: 9, meta: charged });
  assert.equal(market.storeOf("ann").items.length, 4);
  for (let i = 4; i < MOST; i++) assert.ok(market.add("ann", { id: 100 + i, amount: 1, price: 1 }));
  assert.equal(market.add("ann", { id: 1, amount: 1, price: 1 }), null);
  assert.ok(market.add("ann", { id: 4, amount: 1, price: 500 }));
  for (const [amount, price] of [[0, 5], [1.5, 5], [1, 0], [1, DEAREST + 1], [-3, 5]]) assert.equal(new Market().add("bob", { id: 1, amount, price }), null);
});

test("nobody buys at another price than the one they saw, or more than there is", () => {
  const market = new Market(), { no } = market.add("ann", { id: 4, amount: 10, price: 500 });
  assert.equal(market.sell("ann", no, 11, 500), false);
  market.reprice("ann", no, 900);
  assert.equal(market.sell("ann", no, 1, 500), false);
  assert.equal(market.sell("ann", no, 4, 900), true);
  assert.deepEqual([market.storeOf("ann").coins, market.find("ann", no).amount], [3600, 6]);
  assert.deepEqual([market.storeOf("ann").sold, market.storeOf("ann").earned], [4, 3600]);
  assert.equal(market.sell("ann", no, 6, 900), true);
  assert.equal(market.sell("ann", no, 1, 900), false);
  // The next thing for sale never gets the number of one that's gone.
  assert.ok(market.add("ann", { id: 4, amount: 1, price: 1 }).no > no);
});

test("a search finds every price, cheapest first, and the wall has only stores with something in them", () => {
  const market = new Market(); market.storeOf("zed", "Zed"); market.storeOf("ann", "Ann"); market.storeOf("bob", "Bob");
  market.add("zed", { id: 1, amount: 1, price: 70 }); market.add("ann", { id: 3, amount: 2, price: 90 }); market.add("ann", { id: 1, amount: 1, price: 50 }); market.add("ann", { id: 4, amount: 1, price: 1 });
  assert.deepEqual(market.search("WHIP aby", (id) => NAMES[id]).map(({ seller, price }) => [seller, price]), [["Ann", 50], ["Zed", 70], ["Ann", 90]]);
  assert.deepEqual(market.search("  ", (id) => NAMES[id]), []);
  assert.deepEqual(market.open("nobody").map(({ name, count }) => [name, count]), [["Ann", 3], ["Zed", 1]]);
  assert.deepEqual(market.open("ann").map(({ name }) => name), ["Zed"]);
});

test("prices in short are never more than they are", () => {
  assert.deepEqual([950, 9_999, 41_570_000, 999_999_999, 1_455_000_000, DEAREST].map(short), ["950", "9.99K", "41.5M", "999M", "1.45B", "2.14B"]);
});

test("stores come back as they were, and a file that can't be read is left alone", () => {
  const Keep = require("../stores/server/Keep.Stores.js"), file = join(mkdtempSync(join(tmpdir(), "stores-")), "a/stores.json"), market = Keep.load(file);
  market.storeOf("ann", "Ann"); market.add("ann", { id: 1, amount: 1, price: 70, meta: { charges: 2 } }); market.storeOf("bob");
  Keep.save(market, file);
  const back = Keep.load(file);
  assert.deepEqual(back.toJSON(), market.toJSON());
  assert.deepEqual([[...back.stores.keys()], back.next, back.storeOf("ann").items[0].meta], [["ann"], 2, { charges: 2 }]);
  writeFileSync(file, "{oops");
  assert.throws(() => Keep.load(file));
  assert.equal(readFileSync(file, "utf8"), "{oops");
});

// ---- the plugin itself, in a game with two players ----

const NOTE = 1000, BIG = 2_147_483_647;
const stacks = (id) => id === 995 || id === 51024 || id >= NOTE;
class Item {
  constructor(id, amount = 1, meta = null) { Object.assign(this, { id, amount, meta: meta ? { ...meta } : null }); }
  getId() { return this.id; } getAmount() { return this.amount; } getMeta() { return this.meta; } getMetaValue(key) { return this.meta?.[key]; }
  getDefinition() { return definition(this.id); }
  clone() { return new Item(this.id, this.amount, this.meta); } toPlainForm() { return this; }
  isUntradeable() { return false; } isPresetItem() { return false; } isUnbankable() { return false; }
  isPlayerTradeable() { return this.id !== 51003; }
}
const plain = (id) => (id >= NOTE && id < 2 * NOTE ? id - NOTE : id);
const definition = (id) => ({ getName: () => NAMES[plain(id)] ?? "Thing", isStackable: () => stacks(id), getNoteId: () => (id < 995 ? id + NOTE : -1), getGuidePrice: () => 100, getExamine: () => "A thing." });
function container(room, all) {
  const slots = Array.from({ length: room }, () => new Item(-1, 0));
  const joins = (item) => slots.find(({ id, meta }) => id === item.id && (all || stacks(id)) && !meta && !item.meta), free = () => slots.filter(({ id }) => id < 0).length;
  return {
    slots, getItems: () => slots, getFreeSlots: free, refreshItems() {}, getAmount: (id) => slots.reduce((sum, item) => sum + (item.id === id ? item.amount : 0), 0), contains: (id) => slots.some((item) => item.id === id),
    getAddableAmount: (item) => (joins(item) ? Math.min(item.amount, BIG - joins(item).amount) : all || stacks(item.id) ? (free() ? item.amount : 0) : Math.min(item.amount, free())),
    add(item) {
      if (joins(item)) joins(item).amount += item.amount;
      else if (all || stacks(item.id)) slots[slots.findIndex(({ id }) => id < 0)] = item;
      else for (let i = 0; i < item.amount; i++) slots[slots.findIndex(({ id }) => id < 0)] = new Item(item.id, 1, item.meta);
    },
    deleteNumber(id, count) { const item = slots.find((one) => one.id === id); item.amount -= count; if (!item.amount) slots[slots.indexOf(item)] = new Item(-1, 0); },
    deleteAtSlot(slot, count) { slots[slot].amount -= count; if (!slots[slot].amount) slots[slot] = new Item(-1, 0); },
  };
}
function game() {
  const players = [], on = {}, shown = {}, modes = {}, world = { on, shown, modes, cycle: 0 };
  process.env.STORES2010_FILE = join(mkdtempSync(join(tmpdir(), "stores-")), "stores.json");
  const join2 = (name, ...pack) => {
    const inventory = container(28), bank = container(50, true), said = [], sender = new Proxy({}, { get: () => () => sender }), asked = [];
    for (const item of pack) inventory.add(item);
    const player = {
      name, inventory, bank, said, open: false, isRegistered: () => true, getUsername: () => name, getDisplayName: () => name, getInventory: () => inventory, getBanks: () => [bank], getBank: () => bank, sendMessage: (words) => said.push(words), getPacketSender: () => sender,
      busy: () => false, getMovementQueue: () => ({ reset() {} }), getSkillManager: () => ({ stopSkillable() {} }), setEnteredAmountAction: ({ execute }) => asked.push(execute), setEnteredSyntaxAction: ({ execute }) => asked.push(execute), answer: (...all) => all.forEach((one) => asked.pop()(one)),
    };
    players.push(player);
    return player;
  };
  const core = {
    World: { getPlayers: () => [undefined, ...players], getProcessCycle: () => world.cycle }, Item, ItemDefinition: { forId: definition, unnotedId: plain }, GameConstants: { PLAYER_PERSISTENCE: { save() {} } }, Bank: { getTabForItem: () => 0 },
    CacheDefinitions: { getItem: (id) => ({ note: id >= NOTE ? plain(id) : id + NOTE, noteTemplate: id >= NOTE && id < 2 * NOTE ? 799 : -1, stackability: stacks(id) ? 1 : 0 }) },
  };
  const api = new Proxy({ core, emitCustomEvent: (name, query) => { if (name === "ironman:mode") query.mode = modes[query.player.name] ?? "none"; }, onCustomEvent: (name, act) => { on[name] = act; } }, { get: (known, name) => known[name] ?? ((...all) => { on[name] = all.at(-1); }) });
  const Module = require("node:module"), usual = Module._load;
  world.join = join2;
  Module._load = function load(name, ...rest) {
    if (name === "../prestige/Bank.Prestige") return require("../prestige/server/Bank.Prestige.js");
    if (name === "./Window.Stores") return { STORES: 12, FOUND: 5, make: (press) => { world.press = press; const see = (player, view) => { player.open = true; shown[player.name] = view; }; return { panel: { register() {}, isOpen: (player) => player.open }, wall: see, results: see, store: see, deal: see }; } };
    return usual.call(this, name, ...rest);
  };
  try {
    const file = require.resolve("../stores/server/Stores.plugin.js");
    delete require.cache[file];
    require(file).register(api);
  } finally { Module._load = usual; }
  /** Clicks something in the pack, and puts so many up for sale at a price. */
  world.offer = (player, slot, count, price) => {
    const { press } = world;
    on.onItemFirstAction({ player, slot, itemId: player.inventory.slots[slot].id });
    press.howMany(player); player.answer(count); press.howMuch(player); player.answer(price);
    press.go(player);
  };
  world.mine = (player) => { on["stores2010:open"]({ player }); world.press.mine(player); };
  return world;
}

test("one player sells and another buys, down to the last coin", () => {
  const world = game(), { press, shown, offer, mine, on } = world;
  const ann = world.join("Ann", new Item(4, 3), new Item(4 + NOTE, 20), new Item(1, 1, { charges: 3 }), new Item(1, 1, { "upgrade2010:level": 5 })), bob = world.join("Bob", new Item(995, 1_000));
  bob.bank.add(new Item(995, 10_000));
  mine(ann);
  offer(ann, 0, 21, 100); offer(ann, 4, 9, 5_000);
  // The upgraded one stays with its owner.
  offer(ann, 5, 1, 5_000);
  assert.match(ann.said.at(-1), /only take plain items/);
  // Bank notes are the same thing, and one with charges goes alone, however many they ask for.
  assert.deepEqual([ann.inventory.getAmount(4), ann.inventory.getAmount(4 + NOTE), ann.inventory.getAmount(1)], [0, 2, 1]);
  assert.deepEqual(shown.Ann.items.map(({ id, amount, price }) => [id, amount, price]), [[4, 21, 100], [1, 1, 5_000]]);
  on["stores2010:open"]({ player: bob });
  assert.deepEqual(shown.Bob.list.map(({ name, count }) => [name, count]), [["Ann", 2]]);
  press.open(bob, 0); press.choose(bob, 0); press.count(bob, 100); press.count(bob, -1);
  assert.deepEqual([shown.Bob.kind, shown.Bob.count, shown.Bob.price, shown.Bob.about.at(-2)], ["buy", 20, 100, "Ann has 21 for sale."]);
  // The price is the seller's to choose.
  press.price(bob, () => 1);
  assert.equal(shown.Bob.price, 100);
  press.go(bob);
  assert.deepEqual([bob.inventory.getAmount(4 + NOTE), bob.inventory.getAmount(995), bob.bank.getAmount(995)], [20, 0, 9_000]);
  // The charged one keeps its charges.
  press.choose(bob, 1);
  assert.equal(shown.Bob.name, "Abyssal whip");
  press.go(bob);
  assert.deepEqual(bob.inventory.slots.find(({ id }) => id === 1).meta, { charges: 3 });
  assert.deepEqual([shown.Ann.coins, bob.bank.getAmount(995)], [7_000, 4_000]);
  press.collect(ann); press.collect(ann);
  assert.deepEqual([ann.inventory.getAmount(995), shown.Ann.coins], [7_000, 0]);
  press.choose(ann, 0); press.remove(ann);
  assert.deepEqual([ann.inventory.getAmount(4), shown.Ann.items], [1, []]);
  assert.match(ann.said.join(), /Bob buys 20 x Magic logs/);
});

test("a price that changes, an empty purse and an Ironman all stop a sale", () => {
  const world = game(), { press, shown, offer, mine, on, modes } = world, ann = world.join("Ann", new Item(4)), bob = world.join("Bob", new Item(995, 1_000)), left = () => [shown.Ann.items.length, bob.inventory.getAmount(995)];
  const reprice = (price) => { press.choose(ann, 0); press.howMuch(ann); ann.answer(price); press.go(ann); };
  mine(ann); offer(ann, 0, 1, 100);
  on["stores2010:open"]({ player: bob }); press.search(bob); bob.answer("logs"); press.found(bob, 0);
  reprice(900);
  assert.equal(shown.Bob.price, 900);
  // They get a moment to see it.
  press.go(bob);
  assert.deepEqual([left(), bob.said.at(-1)], [[1, 1_000], "The price just changed. Have a look first."]);
  reprice(1_001); world.cycle = 10; press.go(bob);
  assert.deepEqual(left(), [1, 1_000]);
  reprice(10); world.cycle = 20;
  modes.Bob = "ironman"; press.go(bob); press.mine(bob);
  assert.deepEqual([...left(), shown.Bob.kind], [1, 1_000, "buy"]);
  // What is sold to somebody else leaves the screen.
  press.choose(ann, 0); press.remove(ann); on["stores2010:open"]({ player: ann }); press.mine(ann);
  assert.deepEqual(shown.Bob.items, []);
  // Answers that come once the window is closed do nothing.
  offer(ann, 0, 1, 10); press.choose(ann, 0); press.howMuch(ann); ann.open = false; ann.answer(5); press.go(ann);
  press.back(bob);
  assert.equal(shown.Bob.list[0].count, 1);
});

test("what can't be traded stays out of a store, and what isn't there any more isn't sold", () => {
  const world = game(), { shown, mine, on, press } = world, ann = world.join("Ann", new Item(995, 5), new Item(51003), new Item(4), new Item(1, 1, { charges: 5 }));
  const hold = (slot) => on.onItemFirstAction({ player: ann, slot, itemId: ann.inventory.slots[slot].id });
  mine(ann);
  for (const slot of [0, 1]) hold(slot);
  assert.deepEqual(ann.said.slice(-2), ["You can't sell that.", "You can't sell that."]);
  for (const slot of [2, 3]) {
    hold(slot);
    ann.inventory.slots[slot] = new Item(-1, 0);
    press.go(ann);
  }
  assert.deepEqual([shown.Ann.items, ann.said.at(-1)], [[], "You no longer have that."]);
});
