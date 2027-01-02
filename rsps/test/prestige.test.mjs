import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { RANKS, PETS, petFor, BOONS, SEAL, WEAPONS, thingFrom, rewardOf, startOf, short, refusal, replacement } = require("../prestige/server/Ranks.Prestige.js");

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
  for (const rank of [1, 2, 3]) assert.deepEqual(names({ rank }), ["Gargoyle (T3)"]);
  assert.deepEqual(["easy", "normal"].flatMap((rate) => names({ rank: 1, rate })), ["Monkey (T1)", "Imp (T2)"]);
  assert.deepEqual(names({ rank: 2, picks: [null, "gloves", "bow"] }), ["Gargoyle (T3)", "Quick gloves (T3)"]);
  assert.deepEqual(names({ rank: 3, picks: [null, "gem", "bow"], has: (item) => item === PETS.hard.item }), ["Slayer gem (T3)", "Dominion bow (T3)"]);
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
  for (const [rate, { item }] of Object.entries(PETS)) assert.equal(thingFrom(item).items[rate], item);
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

/** A pet's bag in a game of our own making: logs are 1 (their note 2), coins 3 stack, a sword with a charge is 4, and 5 can't be banked. */
function carrying({ rate = "normal", mode = "none", bankSlots = 100 } = {}) {
  const items = { 1: { note: 2, noteTemplate: -1, stackability: 0 }, 2: { note: 1, noteTemplate: 799, stackability: 1 }, 3: { note: -1, noteTemplate: -1, stackability: 1 }, 4: { note: -1, noteTemplate: -1, stackability: 0 }, 5: { note: -1, noteTemplate: -1, stackability: 0 } };
  class Item { constructor(id, amount = 1, meta = null) { Object.assign(this, { id, amount, meta }); } getId() { return this.id; } getAmount() { return this.amount; } getMeta() { return this.meta; } isUnbankable() { return false; } isPresetItem() { return false; } isPlayerTradeable() { return this.id !== 4; } }
  const hooks = [() => {}], on = {};
  const pack = Array(28).fill(null), bank = [], set = {}, clock = { now: 1e12 }, stacks = (id) => items[id].stackability === 1;
  const inventory = { getItems: () => pack, getFreeSlots: () => pack.filter((item) => !item).length, contains: (id) => pack.some((item) => item?.id === id), getAmount: (id) => pack.reduce((sum, item) => sum + (item?.id === id ? item.amount : 0), 0),
    deleteAtSlot: (slot) => { pack[slot] = null; }, add: (item) => { const pile = stacks(item.id) && pack.find((one) => one?.id === item.id); if (pile) pile.amount += item.amount; else pack[pack.indexOf(null)] = item; } };
  const player = { getInventory: () => inventory, getBank: () => ({ getFreeSlots: () => bankSlots - bank.length, contains: (id) => bank.some((item) => item.id === id), add: (item) => bank.push(item) }), getAttribute: (key) => set[key], setAttribute: (key, value) => { set[key] = value; }, sendMessage() {} };
  const { register, ...bag } = require("../prestige/server/Bag.Prestige.js"), pet = petFor(rate);
  register({ core: { Item, CacheDefinitions: { getItem: (id) => items[id] }, Bank: { getTabForItem: () => 0 }, PluginManager: { playerDeathDropsHooks: hooks, emitCanBankItem: (_, { id }) => (id === 5 ? false : null) } }, persistAttribute() {}, onPlayerDeathDrops: (act) => hooks.push(act), onServerStartup: (act) => act(), onCustomEvent: (name, act) => { on[name] = act; }, emitCustomEvent: (_, query) => { query.mode = mode; } }, () => clock.now);
  const fill = (id, count, amount, meta) => { for (let i = 0; i < count; i++) pack[pack.indexOf(null)] = new Item(id, amount, meta); };
  const putAll = () => pack.map((item, i) => (item ? bag.put(player, i, pet) : null)).filter(Boolean);
  return { ...bag, player, pet, pack, bank, clock, hooks, on, fill, putAll, held: () => bag.inside(player).map(({ id, amount }) => [id, amount]) };
}

test("each rate has a pet of its own, that carries more and rests less", async () => {
  const { ITEMS } = await import("../prestige/items.mjs"), { CREATURES } = require("../prestige/server/Pet.Prestige.js");
  assert.deepEqual(Object.entries(PETS).map(([rate, { name, room, rest }]) => [rate, name, room, rest]), [["easy", "Monkey", 14, 20], ["normal", "Imp", 21, 10], ["hard", "Gargoyle", 28, 2]]);
  for (const [rate, { item, npc }] of Object.entries(PETS)) {
    assert.equal(ITEMS.find(({ id }) => id === item).objType.name, rewardOf(0, { rate }).name);
    assert.deepEqual(CREATURES.find(({ id }) => id === npc).fields.actions, ["Bag", "Bank", "Pick-up", "Tools", "Name"]);
    // Of all on one square the game draws one: never the pet in place of a monster (2 is last).
    assert.equal(CREATURES.find(({ id }) => id === npc).fields.drawPriority, 2);
  }
  assert.equal(petFor(undefined), PETS.normal);
});

test("a pet's bag holds what's put in it, as many as it has room for, and gives it back as it was", () => {
  const { player, pack, fill, putAll, held, put, pet, take, inside } = carrying({ rate: "easy" });
  fill(3, 1, 500); fill(4, 1, 1, { charges: 7 }); fill(5, 1); fill(1, 20);
  assert.match(putAll()[0], /can't go to a bank/);
  assert.equal(inside(player).length, 14);
  assert.deepEqual(held().slice(0, 3), [[3, 500], [4, 1], [1, 1]]);
  assert.equal(pack.filter(Boolean).length, 9);
  // Full for another log, not for more of a pile.
  assert.match(put(player, pack.findIndex((item) => item?.id === 1), pet), /holds 14/);
  fill(3, 1, 20);
  assert.equal(put(player, pack.findIndex((item) => item?.id === 3), pet), null);
  assert.deepEqual(held()[0], [3, 520]);
  assert.equal(take(player, 1), null);
  assert.deepEqual(pack.find((item) => item?.id === 4).meta, { charges: 7 });
  fill(1, pack.filter((item) => !item).length);
  assert.match(take(player, 1), /no room/);
  assert.equal(inside(player).length, 13);
});

test("the bag goes to the bank when told, and the pet rests by its rate after", () => {
  for (const { rate, minutes } of [{ rate: "easy", minutes: 20 }, { rate: "normal", minutes: 10 }, { rate: "hard", minutes: 2 }]) {
    const { player, pet, fill, putAll, send, bank, clock, inside } = carrying({ rate });
    assert.match(send(player, pet).no, /empty/);
    fill(1, pet.room);
    putAll();
    assert.deepEqual(send(player, pet), { sent: pet.room, stayed: 0, notes: false });
    assert.deepEqual([bank.length, inside(player).length], [pet.room, 0]);
    fill(1, 1);
    putAll();
    clock.now += minutes * 60000 - 30000;
    assert.equal(send(player, pet).no, "rests for another 30 seconds.");
    clock.now += 30000;
    assert.equal(send(player, pet).sent, 1);
  }
});

test("what the bank has no room for stays in the bag, and a trip for nothing costs no rest", () => {
  const { player, pet, fill, putAll, send, held, resting } = carrying({ bankSlots: 0 });
  fill(1, 2);
  putAll();
  assert.match(send(player, pet).no, /bank is full/);
  assert.deepEqual([held().length, resting(player, pet)], [2, 0]);
  const some = carrying({ bankSlots: 3 });
  some.fill(4, 5, 1, { charges: 7 });
  some.putAll();
  assert.deepEqual(some.send(some.player, some.pet), { sent: 3, stayed: 2, notes: false });
  // An Ultimate Ironman gets bank notes in the pack, of what has them.
  const none = carrying({ mode: "ultimate" });
  none.fill(1, 4); none.fill(4, 1);
  none.putAll();
  assert.deepEqual(none.send(none.player, none.pet), { sent: 4, stayed: 1, notes: true });
  assert.deepEqual([none.pack.find(Boolean).id, none.player.getInventory().getAmount(2), none.held(), none.bank.length], [2, 4, [[4, 1]], 0]);
});

test("a death takes the whole bag, before a grave or anybody else looks at what's lost", () => {
  const dies = (change, killer = null) => {
    const all = carrying(change), event = { player: all.player, killer, items: [], extras: [], untradeables: [] };
    all.fill(1, 2); all.fill(3, 1, 500); all.fill(4, 1, 1, { charges: 7 });
    all.putAll();
    // The game's own hook was there first, and hears of it last.
    assert.equal(all.hooks.length, 3);
    all.hooks[0](event);
    assert.deepEqual(all.held(), []);
    const query = { item: event.items[0], survives: false, stays: true };
    all.on["gravestones:survives-wilderness"](query);
    all.on["gravestones:pvp-stays"](query);
    assert.deepEqual([query.survives, query.stays], [true, false]);
    assert.deepEqual(event.extras, event.items);
    // Where nobody gets a grave, what's left of the bag doesn't come back either. What else they own does.
    const cape = { id: 9 }, left = { untradeables: [cape, ...event.untradeables] };
    all.hooks[2](left);
    assert.deepEqual(left.untradeables, [cape]);
    return [event.items, event.untradeables].map((items) => items.map(({ id, amount }) => [id, amount]));
  };
  assert.deepEqual(dies(), [[[1, 1], [1, 1], [3, 500], [4, 1]], []]);
  // Whoever killed them gets what can be traded, and the rest goes to their own grave. An Ultimate Ironman has no grave.
  assert.deepEqual(dies({}, {}), [[[1, 1], [1, 1], [3, 500]], [[4, 1]]]);
  assert.deepEqual(dies({ mode: "ultimate" }, {}), [[[1, 1], [1, 1], [3, 500], [4, 1]], []]);
});

test("the second time brings a ring, gloves or a gem, coloured like the weapons, stronger by the rate and worth nothing in a fight", async () => {
  const { ITEMS, TIERS, SEAL_MODELS } = await import("../prestige/items.mjs"), { WAX, SEAL: shape } = await import("../prestige/seal.mjs");
  assert.deepEqual(BOONS.map(({ id }) => id), ["ring", "gloves", "gem"]);
  for (const { id, name, items } of BOONS) {
    assert.deepEqual(Object.keys(items), Object.keys(TIERS));
    for (const [rate, item] of Object.entries(items)) {
      const made = ITEMS.find((one) => one.id === item);
      assert.equal(rewardOf(1, { rate, picks: [null, id] }).item, item);
      assert.equal(made.objType.name, rewardOf(1, { rate, picks: [null, id] }).name);
      assert.ok(made.objType.name.startsWith(name) && thingFrom(item).id === id && made.itemDef.bonuses.every((bonus) => bonus === 0));
      assert.equal(rewardOf(1, { rate, picks: [null, id] }).line, BOONS.find((boon) => boon.id === id).tiers[rate].line);
      assert.ok(made.objType.recolorTo.some((colour) => colour >> 10 === TIERS[rate].colour[0] && (colour >> 7) & 7));
    }
  }
  const options = (rate) => ITEMS.find(({ id }) => id === BOONS[2].items[rate]).objType.inventoryActions.filter(Boolean);
  assert.deepEqual(["easy", "normal", "hard"].map(options), [["Teleport", "Drop"], ["Teleport", "Skip task", "Drop"], ["Tasks", "Teleport", "Skip task", "Drop"]]);
  const seal = ITEMS.find(({ id }) => id === SEAL.item);
  assert.deepEqual([seal.objType.name, seal.objType.model, seal.objType.recolorFrom], ["Royal seal", +Object.keys(SEAL_MODELS)[0], WAX]);
  assert.ok(shape.length > 500 && thingFrom(SEAL.item) === null);
});

/** The ring, gloves and seal in a game of our own making. `pick` is what the player chose, `worn` what they wear. */
function owning({ pick = "ring", worn = 51013, bankSlots = 10, mode = "none", roll = 0.5, rate = "hard" } = {}) {
  const on = {}, said = [], piles = [], bank = new Map(), pack = new Map(), at = { equals: (other) => other === at };
  const store = (held, free) => ({ contains: (id) => held.has(id), getFreeSlots: () => free, add: ({ id, amount }) => held.set(id, (held.get(id) ?? 0) + amount) });
  const player = { isPlayer: () => true, isRegistered: () => true, getUsername: () => "me", sendMessage: (words) => said.push(words),
    getEquipment: () => ({ contains: (id) => id === worn }), getBank: () => store(bank, bankSlots), getInventory: () => store(pack, 1) };
  const items = { 1: { note: 2, noteTemplate: -1, stackability: 0 }, 2: { note: 1, noteTemplate: 799, stackability: 1 }, 3: { note: -1, noteTemplate: -1, stackability: 1 } };
  class Item { constructor(id, amount) { Object.assign(this, { id, amount }); } getId() { return this.id; } getAmount() { return this.amount; } getMeta() {} }
  const { register, ...rest } = require("../prestige/server/Boons.Prestige.js");
  register({
    core: { Item, World: { getItems: () => piles, getProcessCycle: () => 7 }, Bank: { getTabForItem: () => 0 }, PluginManager: { emitCustomEvent() {} },
      CacheDefinitions: { getItem: (id) => items[id], getNpc: (id) => ({ name: id === 9 ? "Moon" : "Goblin" }) },
      ItemOnGroundManager: { pickupHandled: () => false, rewardItem: (_, pile) => pile.item, deregister: (pile) => piles.splice(piles.indexOf(pile), 1) } },
    onCustomEvent: (name, act) => { on[name] = act; }, emitCustomEvent: (_, query) => { query.mode = mode; },
  }, { picked: () => pick, roll: () => roll, rate: () => rate, bosses: new Set(["Moon"]) });
  const drop = (id, amount, more = {}) => { const item = new Item(id, amount); piles.push({ item, getItem: () => item, loot: { cycle: 7 }, isPendingRemoval: () => false, getOwner: () => "me", getPosition: () => at, ...more }); };
  const kill = async (npcId = 8, boss = false) => { on["npc-drops:landing"]({ player, npcId, boss, location: at, drops: piles.map(({ item }) => ({ itemId: item.id })) }); await null; };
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

test("the ring takes what stacks on Easy, all but bosses' things on Normal, and everything on Hard", async () => {
  for (const [rate, npcId, boss, left] of [["easy", 8, false, 1], ["normal", 8, false, 0], ["normal", 8, true, 1], ["normal", 9, false, 1], ["hard", 9, true, 0]]) {
    const { drop, kill, piles, bank } = owning({ rate });
    drop(1, 1); drop(2, 5); drop(3, 100);
    await kill(npcId, boss);
    assert.deepEqual([piles.length, bank.get(3)], [left, 100], `${rate} ${npcId} ${boss}`);
  }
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

test("the gloves come to 10%, 25% or 50% faster, for three skills and only while worn", () => {
  const { on, player, quicker, FASTER } = owning({ pick: "gloves", worn: 51016 }), skill = (name) => ({ getName: () => name });
  assert.deepEqual(FASTER, { easy: 1.1, normal: 1.25, hard: 1.5 });
  for (const times of Object.values(FASTER)) for (const ticks of [2, 3, 4, 5, 6, 8]) {
    const waits = Array.from({ length: 300 }, (_, i) => quicker(ticks, times, () => (i + 0.5) / 300));
    assert.ok(waits.every(Number.isInteger) && Math.abs(waits.reduce((a, b) => a + b) / 300 - ticks / times) < 0.01, `${ticks}`);
  }
  const ticksFor = (event, request, who = on) => { const all = { player, ticks: 6, ...request }; who[event](all); return all.ticks; };
  for (const name of ["Woodcutting", "Mining", "Fishing"]) assert.equal(ticksFor("skills:action-interval", { skill: skill(name) }), 4);
  assert.equal(ticksFor("fishing:interval", {}), 4);
  assert.equal(ticksFor("skills:action-interval", { skill: skill("Cooking") }), 6);
  const bare = owning({ pick: "gloves", worn: 0 });
  assert.equal(ticksFor("fishing:interval", { player: bare.player }, bare.on), 6);
});

test("one boss in a thousand has the Royal seal, once somebody can keep it", () => {
  const { register, look, EVERY, OWED } = require("../prestige/server/Seal.Prestige.js"), kept = new Map(), kills = [5, 0], fallen = [], pack = [], said = [], on = {};
  let rolls = 0, luck = 0.5, room = 1, locked = false;
  const player = { isRegistered: () => true, getAttribute: (key) => kept.get(key), setAttribute: (key, value) => kept.set(key, value), sendMessage: (words) => said.push(words),
    getInventory: () => ({ getFreeSlots: () => room, contains: () => false, add: ({ id }) => pack.push(id) }) };
  const beat = () => { for (let i = 0; i < EVERY; i++) look(); };
  register({ core: { World: { getPlayers: () => [undefined, player] }, Item: class { constructor(id) { this.id = id; } }, CacheDefinitions: { getItem: () => ({ note: -1, noteTemplate: -1, stackability: 0 }) } },
    persistAttribute() {}, onCustomEvent: (name, act) => { on[name] = act; }, emitCustomEvent: (name, query) => { if (name === "prestige2010:killed") fallen.push(query.boss); else query.mode = "ultimate"; } }, { roll: () => { rolls++; return luck; }, kills: () => kills.map((count, i) => [`Boss ${i}`, count]), locked: () => locked });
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
  // Others hear which boss it was.
  assert.deepEqual(fallen, ["Boss 1", "Boss 0", null]);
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

test("the pack counts the tools a pet keeps, and what takes one takes the pet's", () => {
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
  // An upgraded one would lose its level there.
  slots[0].getMetaValue = (key) => (key === "upgrade2010:level" ? 2 : undefined);
  assert.match(Tools.store(player, 0), /can't keep an upgraded tool/);
  slots[0] = thing(AXE);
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

test("a pet gets a short plain name", () => {
  const { named } = require("../prestige/server/Pet.Prestige.js");
  assert.deepEqual([" cinder ", "Old  Tom", "", "   ", "<col=ff0000>", "a name that is too long", undefined].map(named), ["Cinder", "Old Tom", null, null, null, null, null]);
});

test("the window has a place for everything a prestige brings, and a drawing for all it shows", () => {
  const { GROUP } = require("../prestige/server/Window.Prestige.js"), { STANDS } = require("../prestige/server/Steps.Prestige.js"), { BOONS, WEAPONS } = require("../prestige/server/Ranks.Prestige.js");
  assert.equal(GROUP, 30118);
  assert.deepEqual(Object.keys(STANDS).sort(), [...BOONS, ...WEAPONS].map(({ id }) => id).sort());
  const drawn = readdirSync(new URL("../windows/sprites/", import.meta.url));
  for (const number of [30148, 31266, 31267, 31268, 31269, 31270, 31271, 31272]) assert.equal(drawn.filter((name) => name.startsWith(`${number}-`)).length, 1, `drawing ${number}`);
});

test("it names the skills nearest to done, and only as many as fit beside the button", () => {
  const { nextOf, halved, ROOM } = require("../prestige/server/Window.Prestige.js"), { short } = require("../prestige/server/Ranks.Prestige.js");
  const plain = (levels) => nextOf(short(levels)).replace(/<[^>]*>/g, "");
  assert.equal(plain([["Attack", 99], ["Agility", 62], ["Slayer", 93], ["Hunter", 84]]), "Next: Slayer 93, Hunter 84");
  assert.equal(plain([["Dungeoneering", 98], ["Construction", 97], ["Attack", 1]]), "Next: Dungeoneering 98");
  assert.ok(plain(Array.from({ length: 25 }, () => ["Dungeoneering", 98])).length <= ROOM);
  assert.deepEqual(halved("Banks 28 things every 2 minutes."), ["Banks 28 things", "every 2 minutes."]);
  assert.deepEqual(halved("Short."), ["Short."]);
});
