import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { RANKS, IMP, BOONS, SEAL, WEAPONS, thingFrom, rewardOf, startOf, short, refusal, replacement } = require("../prestige/server/Ranks.Prestige.js");
const { ROWS, iconOf, isOurs } = require("../prestige/server/Icons.Prestige.js");

const ready = { rank: 0, levels: [["Attack", 99], ["Hitpoints", 99]], worn: false, familiar: false, near: true };

test("it takes 99 in every skill, nothing worn and no familiar, three times at most", () => {
  assert.equal(refusal(ready), null);
  assert.equal(refusal({ ...ready, rank: 2 }), null);
  assert.match(refusal({ ...ready, rank: 3 }), /as often as/);
  assert.match(refusal({ ...ready, levels: [["Attack", 98], ["Hitpoints", 99]] }), /Only Attack is/);
  assert.match(refusal({ ...ready, levels: [["Attack", 98], ["Hitpoints", 97]] }), /2 skills are/);
  for (const [what, value, words] of [["worn", true, /wearing/], ["familiar", true, /familiar/], ["near", false, /King Roald/]]) assert.match(refusal({ ...ready, [what]: value }), words);
});

test("skills start over, lowest listed first", () => {
  assert.equal(startOf("Hitpoints"), 10);
  assert.equal(startOf("Dungeoneering"), 1);
  assert.deepEqual(short([["Attack", 99], ["Magic", 50], ["Mining", 3]]), [["Mining", 3], ["Magic", 50]]);
});

test("the king replaces only what was earned and lost", () => {
  const lost = { rank: 2, rate: "hard", near: true, has: () => false, room: 5 };
  const names = (change) => replacement({ ...lost, ...change }).lost.map(({ name }) => name);
  // Nothing to lose where they still have to pick.
  for (const rank of [1, 2, 3]) assert.deepEqual(names({ rank }), ["Imp"]);
  assert.deepEqual(names({ rank: 2, picks: [null, "gloves", "bow"] }), ["Imp", "Quick gloves (T3)"]);
  assert.deepEqual(names({ rank: 3, picks: [null, "gem", "bow"], has: (item) => item === IMP }), ["Slayer gem (T3)", "Dominion bow (T3)"]);
  assert.equal(replacement({ ...lost, rank: 3, picks: [null, null, "bow"] }).lost[1].item, WEAPONS[1].items.hard);
  for (const [change, words] of [[{ rank: 0 }, /haven't earned/], [{ near: false }, /King Roald/], [{ has: () => true }, /still have/], [{ room: 0 }, /room/]]) assert.match(replacement({ ...lost, ...change }).no, words);
});

test("the third time brings a weapon to pick, in the colour and strength of the XP rate", async () => {
  const { RATES } = require("../modes/server/Choices.Modes.js"), { ITEMS } = await import("../prestige/items.mjs");
  const { ARROWS, BOLTS } = require("../prestige/server/Weapons.Prestige.js");
  const rates = RATES.map(({ id }) => id), itemWith = (id) => ITEMS.find((item) => item.id === id);
  assert.equal(rewardOf(2, { rate: "easy" }).item, undefined);
  for (const things of [ARROWS, BOLTS, ...WEAPONS.map(({ items }) => items)]) assert.deepEqual(Object.keys(things), rates);
  for (const { id, name, items } of WEAPONS) {
    assert.deepEqual(rates.map((rate) => rewardOf(2, { rate, picks: [null, null, id] }).item), Object.values(items));
    const made = Object.values(items).map(itemWith), sum = ({ itemDef }) => itemDef.bonuses.reduce((a, b) => a + b);
    assert.ok(made.every((item) => item.objType.name.startsWith(name) && thingFrom(item.id).id === id));
    assert.equal(new Set(made.map(({ objType }) => objType.recolorTo.join())).size, rates.length);
    assert.ok(sum(made[0]) < sum(made[1]) && sum(made[1]) < sum(made[2]));
  }
  assert.equal(thingFrom(IMP), null);
});

test("the staff's files are whole, in reach of the hand, and painted all over", async () => {
  const { MODELS, BARK, BLADE } = await import("../prestige/staff.mjs"), { ITEMS, STAFF_MODELS } = await import("../prestige/items.mjs");
  assert.deepEqual(Object.values(STAFF_MODELS).map((file) => file.match(/([^/]+)\.dat$/)[1]), Object.keys(MODELS));
  const staffs = ITEMS.filter(({ objType }) => objType.name.startsWith("Dominion staff"));
  assert.equal(staffs.length, 3);
  // The game stops at a file that two items bring.
  const files = ITEMS.flatMap(({ models }) => Object.keys(models ?? {}));
  assert.equal(new Set(files).size, files.length);
  for (const { objType } of staffs) {
    assert.deepEqual([objType.model, objType.maleModel, objType.femaleModel].map(String), Object.keys(STAFF_MODELS));
    assert.deepEqual(objType.recolorFrom, [...BARK, ...BLADE]);
  }
  for (const [name, bytes] of Object.entries(MODELS)) {
    const end = bytes.length - 26, short = (at) => (bytes[at] << 8) | bytes[at + 1], held = bytes[end + 10];
    const [points, faces] = [short(end), short(end + 2)], [x, y, z, turns, , labels] = Array.from({ length: 6 }, (_, i) => short(end + 12 + 2 * i));
    assert.equal(held, name === "drop" ? 0 : 1);
    assert.equal(labels, held * points);
    // Every part is as long as the end of the file says, and one byte is left over.
    const paint = points + 2 * faces + labels + turns;
    assert.equal(paint + 2 * faces + x + y + z + 1, end);
    const used = new Set(Array.from({ length: faces }, (_, i) => short(paint + 2 * i)));
    assert.deepEqual([...used].sort(), [...BARK, ...BLADE].sort());
  }
});

test("each prestige has its own dot, smaller than a letter", () => {
  assert.deepEqual(ROWS.map(({ frame }) => frame), [1, 2, 3].map(iconOf));
  assert.equal(new Set(ROWS.map(({ rgba }) => rgba)).size, RANKS.length);
  for (const { frame, width, height, rgba } of ROWS) {
    assert.ok(frame <= 255 && isOurs(frame) && width <= 8 && height <= 8);
    assert.equal(Buffer.from(rgba, "base64").length, width * height * 4);
  }
});

/** The imp in a game of our own making: logs are 1 (their note 2), coins 3 stack, a box trap is 4. */
function helped({ mode = "none", out = true, slots = 0, bankSlots = 10 } = {}) {
  const store = (free) => ({ held: new Map(), contains(id) { return this.held.has(id); }, getFreeSlots: () => free, add({ id, amount }) { this.held.set(id, (this.held.get(id) ?? 0) + amount); } });
  const inventory = store(slots), bank = store(bankSlots), set = {}, on = {}, said = [], here = { isWithinDistance: () => true };
  const player = { getInventory: () => inventory, getBank: () => bank, getAttribute: (key) => set[key], setAttribute: (key, value) => { set[key] = value; }, sendMessage: (words) => said.push(words), getPrivateArea: () => null, getArea: () => null, getLocation: () => here };
  const items = { 1: { name: "Logs", note: 2, noteTemplate: -1, stackability: 0 }, 3: { name: "Coins", note: -1, noteTemplate: -1, stackability: 1 }, 4: { name: "Box trap", note: 5, noteTemplate: -1, stackability: 0 } };
  const { register, CREATURE } = require("../prestige/server/Imp.Prestige.js"), imp = { getId: () => CREATURE.id, getPrivateArea: () => null, getLocation: () => here };
  register({
    core: { CacheDefinitions: { getItem: (id) => items[id] }, Bank: { getTabForItem: () => 0 }, ItemIdentifiers: { BOX_TRAP: 4 }, Item: class { constructor(id, amount) { Object.assign(this, { id, amount }); } } },
    persistAttribute() {}, onCustomEvent: (name, act) => { on[name] = act; }, emitCustomEvent: (name, query) => { if (name === "ironman:mode") query.mode = mode; else if (out) query.pet = imp; },
  });
  const gather = (itemId, more = { skill: "Woodcutting" }) => { const request = { player, itemId, amount: 3, stored: 1, ...more }; on["storage:gather"](request); return request.stored; };
  const room = (itemId, skill = "Woodcutting") => { const request = { player, itemId, skill, room: false }; on["storage:room"](request); return request.room; };
  return { inventory, bank, said, gather, room, rest: () => { set["prestige2010:imp-rests"] = true; }, on, player };
}

test("the imp banks what no bag took, says so once, and stops when told to", () => {
  const { bank, inventory, said, gather, room, rest } = helped();
  assert.equal(room(1), true);
  assert.equal(gather(1), 3);
  assert.equal(gather(1), 3);
  assert.equal(bank.held.get(1), 4);
  assert.ok(!inventory.contains(1));
  assert.deepEqual(said, ["Your imp takes the logs to your bank."]);
  rest();
  assert.equal(gather(1), 1);
  assert.equal(room(1), false);
});

test("the imp leaves traps and planks alone, needs to be there, and stops at a full bank", () => {
  assert.equal(helped().gather(4), 1);
  assert.equal(helped().gather(1, {}), 1);
  assert.equal(helped().gather(1, { announce: true }), 3);
  assert.equal(helped({ out: false }).gather(1), 1);
  assert.equal(helped({ bankSlots: 0 }).gather(1), 1);
  assert.equal(helped().room(1, null), false);
});

test("harvests and stolen goods go to the bank too", () => {
  const { on, player, bank } = helped();
  const pick = { player, itemId: 1, amount: 2, stored: 0 }, theft = { player, itemId: 3, amount: 9, handled: false };
  on["farming:pick"](pick);
  on["thieving:stall-reward"](theft);
  assert.deepEqual([pick.stored, theft.handled, bank.held.get(1), bank.held.get(3)], [2, true, 2, 9]);
});

test("an Ultimate Ironman's imp makes bank notes, of what has them", () => {
  const { inventory, bank, said, gather, room } = helped({ mode: "ultimate", slots: 1 });
  assert.equal(room(1), true);
  assert.equal(gather(1), 3);
  assert.equal(gather(3), 1);
  assert.deepEqual([inventory.held.get(2), bank.held.size], [2, 0]);
  assert.deepEqual(said, ["Your imp turns the logs into bank notes."]);
  assert.equal(helped({ mode: "ultimate", slots: 0 }).gather(1), 1);
});

test("the second time brings a ring, gloves or a gem, coloured like the weapons and worth nothing in a fight", async () => {
  const { ITEMS, TIERS, SEAL_MODELS } = await import("../prestige/items.mjs"), { WAX, SEAL: shape } = await import("../prestige/seal.mjs");
  assert.deepEqual(BOONS.map(({ id }) => id), ["ring", "gloves", "gem"]);
  for (const { id, name, items } of BOONS) {
    assert.deepEqual(Object.keys(items), Object.keys(TIERS));
    for (const [rate, item] of Object.entries(items)) {
      const made = ITEMS.find((one) => one.id === item);
      assert.equal(rewardOf(1, { rate, picks: [null, id] }).item, item);
      assert.equal(made.objType.name, rewardOf(1, { rate, picks: [null, id] }).name);
      assert.ok(made.objType.name.startsWith(name) && thingFrom(item).id === id && made.itemDef.bonuses.every((bonus) => bonus === 0));
      assert.ok(made.objType.recolorTo.some((colour) => colour >> 10 === TIERS[rate].colour[0] && (colour >> 7) & 7));
    }
  }
  const seal = ITEMS.find(({ id }) => id === SEAL.item);
  assert.deepEqual([seal.objType.name, seal.objType.model, seal.objType.recolorFrom], ["Royal seal", +Object.keys(SEAL_MODELS)[0], WAX]);
  assert.ok(shape.length > 500 && thingFrom(SEAL.item) === null);
});

/** The ring, gloves and seal in a game of our own making. `pick` is what the player chose, `worn` what they wear. */
function owning({ pick = "ring", worn = 51013, bankSlots = 10, mode = "none", roll = 0.5 } = {}) {
  const on = {}, said = [], piles = [], bank = new Map(), pack = new Map(), at = { equals: (other) => other === at };
  const store = (held, free) => ({ contains: (id) => held.has(id), getFreeSlots: () => free, add: ({ id, amount }) => held.set(id, (held.get(id) ?? 0) + amount) });
  const player = { isPlayer: () => true, isRegistered: () => true, getUsername: () => "me", sendMessage: (words) => said.push(words),
    getEquipment: () => ({ contains: (id) => id === worn }), getBank: () => store(bank, bankSlots), getInventory: () => store(pack, 1) };
  const items = { 1: { note: 2, noteTemplate: -1, stackability: 0 }, 2: { note: 1, noteTemplate: 799, stackability: 1 }, 3: { note: -1, noteTemplate: -1, stackability: 1 } };
  class Item { constructor(id, amount) { Object.assign(this, { id, amount }); } getId() { return this.id; } getAmount() { return this.amount; } getMeta() {} }
  const { register, ...rest } = require("../prestige/server/Boons.Prestige.js");
  register({
    core: { Item, World: { getItems: () => piles, getProcessCycle: () => 7 }, Bank: { getTabForItem: () => 0 }, PluginManager: { emitCustomEvent() {} },
      CacheDefinitions: { getItem: (id) => items[id], },
      ItemOnGroundManager: { pickupHandled: () => false, rewardItem: (_, pile) => pile.item, deregister: (pile) => piles.splice(piles.indexOf(pile), 1) } },
    onCustomEvent: (name, act) => { on[name] = act; }, emitCustomEvent: (_, query) => { query.mode = mode; },
  }, { picked: () => pick, roll: () => roll });
  const drop = (id, amount, more = {}) => { const item = new Item(id, amount); piles.push({ item, getItem: () => item, loot: { cycle: 7 }, isPendingRemoval: () => false, getOwner: () => "me", getPosition: () => at, ...more }); };
  const kill = async () => { on["npc-drops:landing"]({ player, location: at, drops: piles.map(({ item }) => ({ itemId: item.id })) }); await null; };
  return { on, player, said, piles, bank, pack, drop, kill, ...rest };
}

test("the loot ring banks what a kill just dropped, notes as the things they're for", async () => {
  const { drop, kill, bank, piles, said } = owning();
  drop(1, 1);
  await kill();
  drop(2, 5);
  drop(3, 100);
  drop(1, 1, { getOwner: () => "you" });
  drop(1, 1, { loot: { cycle: 6 } });
  drop(1, 1, { loot: null });
  await kill();
  assert.deepEqual([[...bank], piles.length], [[[1, 6], [3, 100]], 3]);
  assert.deepEqual(said, ["Your loot ring sends your drops to your bank."]);
});

test("loot stays where it fell without the ring, in Soul Wars and with a full bank", async () => {
  for (const [change, words] of [[{ worn: 51016 }], [{ pick: "gem" }], [{ playing: true }], [{ bankSlots: 0 }, /bank is full/]]) {
    const { drop, kill, piles, said } = owning(change);
    drop(change.playing ? 25201 : 1, 1);
    await kill();
    assert.equal(piles.length, 1);
    if (words) assert.match(said[0], words); else assert.equal(said.length, 0);
  }
  // An Ultimate Ironman's goes to the pack, as bank notes where there are any.
  const { drop, kill, bank, pack } = owning({ mode: "ultimate" });
  drop(1, 2);
  drop(3, 9);
  await kill();
  assert.deepEqual([[...pack], bank.size], [[[2, 2], [3, 9]], 0]);
});

test("the gloves come to half again as fast, for three skills and only while worn", () => {
  const { on, player, quicker } = owning({ pick: "gloves", worn: 51016 }), skill = (name) => ({ getName: () => name });
  for (const ticks of [2, 3, 4, 5, 6, 8]) {
    const times = Array.from({ length: 300 }, (_, i) => quicker(ticks, () => (i + 0.5) / 300));
    assert.ok(times.every(Number.isInteger) && Math.abs(times.reduce((a, b) => a + b) / 300 - ticks / 1.5) < 0.01, `${ticks}`);
  }
  const ticksFor = (event, request, who = on) => { const all = { player, ticks: 6, ...request }; who[event](all); return all.ticks; };
  for (const name of ["Woodcutting", "Mining", "Fishing"]) assert.equal(ticksFor("skills:action-interval", { skill: skill(name) }), 4);
  assert.equal(ticksFor("fishing:interval", {}), 4);
  assert.equal(ticksFor("skills:action-interval", { skill: skill("Cooking") }), 6);
  const bare = owning({ pick: "gloves", worn: 0 });
  assert.equal(ticksFor("fishing:interval", { player: bare.player }, bare.on), 6);
});

test("one boss in a thousand has the Royal seal, once somebody can keep it", () => {
  const { register, look, EVERY, OWED } = require("../prestige/server/Seal.Prestige.js"), kept = new Map(), kills = [5, 0], pack = [], said = [], on = {};
  let rolls = 0, luck = 0.5, room = 1, locked = false;
  const player = { isRegistered: () => true, getAttribute: (key) => kept.get(key), setAttribute: (key, value) => kept.set(key, value), sendMessage: (words) => said.push(words),
    getInventory: () => ({ getFreeSlots: () => room, contains: () => false, add: ({ id }) => pack.push(id) }) };
  const beat = () => { for (let i = 0; i < EVERY; i++) look(); };
  register({ core: { World: { getPlayers: () => [undefined, player] }, Item: class { constructor(id) { this.id = id; } }, CacheDefinitions: { getItem: () => ({ note: -1, noteTemplate: -1, stackability: 0 }) } },
    persistAttribute() {}, onCustomEvent: (name, act) => { on[name] = act; }, emitCustomEvent: (_, query) => { query.mode = "ultimate"; } }, { roll: () => { rolls++; return luck; }, kills: () => [...kills], locked: () => locked });
  // A save being read is no kill, nor is a count somebody sets.
  kills[1] = 700; beat(); kills[1] = 701; beat(); kills[1] = 9000; beat();
  assert.equal(rolls, 0);
  luck = 0.001; kills[1]++; beat();
  assert.deepEqual([rolls, pack.length], [1, 0]);
  room = 0; luck = 0.00099; kills[0]++; beat(); beat();
  assert.deepEqual([rolls, pack.length, kept.get(OWED), said.length], [2, 0, 1, 1]);
  room = 1; beat(); beat();
  assert.deepEqual([rolls, pack, kept.get(OWED)], [2, [SEAL.item], 0]);
  // The bosses below Daemonheim tell of it themselves.
  on["dungeoneering:boss-died"]({ players: [player] });
  // They get it once they're out, since what's in the pack stays there.
  locked = true; beat();
  assert.deepEqual([pack.length, kept.get(OWED)], [1, 1]);
  locked = false; beat();
  assert.equal(pack.length, 2);
  assert.equal(SEAL.oneIn, 1000);
});

test("the gem knows a place for every task, and says where it can't go", () => {
  const { HAUNTS, BOSSES, BOSS_TASK, hauntOf } = require("../prestige/server/Haunts.Prestige.js"), { LISTS } = require("../teleports/server/Places.Teleports.js");
  assert.equal(new Set(HAUNTS.map(({ task }) => task)).size, HAUNTS.length);
  assert.deepEqual(HAUNTS.map(({ level }) => level), HAUNTS.map(({ level }) => level).sort((a, b) => a - b));
  // Outside the Wilderness, all of them.
  for (const { name, tile: [x, y] } of HAUNTS) assert.ok(!(x >= 2944 && x < 3392 && y >= 3525 && y < 3968), name);
  const places = LISTS.flatMap(({ places }) => places).map((place) => place.name ?? place);
  for (const { place } of BOSSES) assert.ok(places.includes(place), place);
  assert.equal(hauntOf(BOSS_TASK, 23).name, "Vorkath");
  assert.equal(hauntOf(12345), null);
});

test("the pack counts the tools an imp keeps, and what takes one takes the imp's", () => {
  const Tools = require("../prestige/server/Tools.Prestige.js"), AXE = 10, KNIFE = 11, FISH = 12, set = {};
  Tools.learn((name) => ({ "Rune axe": AXE, Knife: KNIFE })[name]);
  const thing = (id) => ({ id, getId: () => id, getAmount: () => 1 }), slots = [thing(AXE), thing(FISH), null];
  const pack = {
    getItems: () => slots, getFreeSlots: () => slots.filter((slot) => !slot).length, add({ id }) { slots[slots.indexOf(null)] = thing(id); }, deleteAtSlot(slot) { slots[slot] = null; },
    contains: (id) => slots.some((slot) => slot?.getId() === id), containsNumber: (id) => slots.some((slot) => slot?.getId() === id), deleteItemContainer(item, slot) { if (slot >= 0) slots[slot] = null; },
  };
  let near = true;
  const player = { getInventory: () => pack, getAttribute: (key) => set[key] ?? null, setAttribute: (key, value) => { set[key] = value; } };
  Tools.lend(player, () => near);
  Tools.lend(player, () => near);
  assert.match(Tools.store(player, 1), /plain skilling tools/);
  assert.equal(Tools.store(player, 0), null);
  assert.deepEqual([slots[0], Tools.kept(player)], [null, [AXE]]);
  assert.ok(pack.contains(AXE) && pack.containsNumber(AXE) && !pack.contains(KNIFE));
  near = false;
  assert.ok(!pack.contains(AXE));
  pack.deleteItemContainer(thing(AXE), -1);
  assert.deepEqual(Tools.kept(player), [AXE]);
  near = true;
  slots[0] = thing(AXE);
  assert.match(Tools.store(player, 0), /already/);
  pack.deleteItemContainer(thing(AXE), 0);
  assert.deepEqual(Tools.kept(player), [AXE]);
  pack.deleteItemContainer(thing(AXE), -1);
  assert.deepEqual([Tools.kept(player), pack.contains(AXE)], [[], false]);
  slots[0] = thing(KNIFE);
  Tools.store(player, 0);
  assert.equal(Tools.take(player, KNIFE, class { constructor(id) { this.id = id; } }), null);
  assert.deepEqual([Tools.kept(player), pack.contains(KNIFE)], [[], true]);
});

test("an imp gets a short plain name", () => {
  const { named } = require("../prestige/server/Imp.Prestige.js");
  assert.deepEqual([" cinder ", "Old  Tom", "", "   ", "<col=ff0000>", "a name that is too long", undefined].map(named), ["Cinder", "Old Tom", null, null, null, null, null]);
});
