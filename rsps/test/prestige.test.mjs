import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { RANKS, SEAL, WEAPONS, weaponFrom, rewardOf, startOf, short, refusal, replacement } = require("../prestige/server/Ranks.Prestige.js");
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
  assert.deepEqual(names(), RANKS.slice(0, 2).map(({ name }) => name));
  assert.deepEqual(names({ has: (item) => item === RANKS[0].item }), [RANKS[1].name]);
  assert.equal(names({ rank: 3 }).length, 2);
  assert.equal(replacement({ ...lost, rank: 3, weapon: "bow" }).lost[2].item, WEAPONS[1].items.hard);
  for (const [change, words] of [[{ rank: 0 }, /haven't earned/], [{ near: false }, /King Roald/], [{ has: () => true }, /still have/], [{ room: 1 }, /room/]]) assert.match(replacement({ ...lost, ...change }).no, words);
});

test("the third time brings a weapon to pick, in the colour and strength of the XP rate", async () => {
  const { RATES } = require("../modes/server/Choices.Modes.js"), { ITEMS } = await import("../prestige/items.mjs");
  const { ARROWS, BOLTS } = require("../prestige/server/Weapons.Prestige.js");
  const rates = RATES.map(({ id }) => id), itemWith = (id) => ITEMS.find((item) => item.id === id);
  assert.equal(rewardOf(RANKS[2], { rate: "easy" }).item, undefined);
  for (const things of [ARROWS, BOLTS, ...WEAPONS.map(({ items }) => items)]) assert.deepEqual(Object.keys(things), rates);
  for (const { id, name, items } of WEAPONS) {
    assert.deepEqual(rates.map((rate) => rewardOf(RANKS[2], { rate, weapon: id }).item), Object.values(items));
    const made = Object.values(items).map(itemWith), sum = ({ itemDef }) => itemDef.bonuses.reduce((a, b) => a + b);
    assert.ok(made.every((item) => item.objType.name.startsWith(name) && weaponFrom(item.id).id === id));
    assert.equal(new Set(made.map(({ objType }) => objType.recolorTo.join())).size, rates.length);
    assert.ok(sum(made[0]) < sum(made[1]) && sum(made[1]) < sum(made[2]));
  }
  assert.equal(weaponFrom(SEAL), null);
});

test("the staff's files are whole, in reach of the hand, and painted all over", async () => {
  const { MODELS, BARK, BLADE } = await import("../prestige/staff.mjs"), { ITEMS, STAFF_MODELS } = await import("../prestige/items.mjs");
  assert.deepEqual(Object.values(STAFF_MODELS).map((file) => file.match(/([^/]+)\.dat$/)[1]), Object.keys(MODELS));
  const staffs = ITEMS.filter(({ objType }) => objType.name.startsWith("Dominion staff"));
  assert.equal(staffs.length, 3);
  // The game stops at a file that two items bring.
  assert.equal(ITEMS.filter(({ models }) => models).length, 1);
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

/** The seal in a game of our own making: logs are 1 (their note 2), coins 3 stack, a box trap is 4. */
function sealed({ mode = "none", carried = [SEAL], slots = 0, bankSlots = 10 } = {}) {
  const store = (held, free) => ({ held: new Map(held.map((id) => [id, 1])), contains(id) { return this.held.has(id); }, getFreeSlots: () => free, add({ id, amount }) { this.held.set(id, (this.held.get(id) ?? 0) + amount); } });
  const inventory = store(carried, slots), bank = store([], bankSlots), set = {}, on = {}, said = [];
  const player = { getInventory: () => inventory, getBank: () => bank, getAttribute: (key) => set[key], setAttribute: (key, value) => { set[key] = value; }, sendMessage: (words) => said.push(words) };
  const items = { 1: { name: "Logs", note: 2, noteTemplate: -1, stackability: 0 }, 3: { name: "Coins", note: -1, noteTemplate: -1, stackability: 1 }, 4: { name: "Box trap", note: 5, noteTemplate: -1, stackability: 0 } };
  let toggle;
  const { register } = require("../prestige/server/Seal.Prestige.js");
  register({
    core: { CacheDefinitions: { getItem: (id) => items[id] }, Bank: { getTabForItem: () => 0 }, ItemIdentifiers: { BOX_TRAP: 4 }, Item: class { constructor(id, amount) { Object.assign(this, { id, amount }); } } },
    persistAttribute() {}, onCustomEvent: (name, act) => { on[name] = act; }, emitCustomEvent: (name, query) => { query.mode = mode; }, onItemAction: (name, { Toggle }) => { toggle = () => Toggle({ player }); },
  });
  const gather = (itemId, more = { skill: "Woodcutting" }) => { const request = { player, itemId, amount: 3, stored: 1, ...more }; on["storage:gather"](request); return request.stored; };
  const room = (itemId, skill = "Woodcutting") => { const request = { player, itemId, skill, room: false }; on["storage:room"](request); return request.room; };
  return { inventory, bank, said, gather, room, toggle: () => toggle(), on, player };
}

test("the seal banks what no bag took, says so once, and rests when told to", () => {
  const { bank, inventory, said, gather, room, toggle } = sealed();
  assert.equal(room(1), true);
  assert.equal(gather(1), 3);
  assert.equal(gather(1), 3);
  assert.equal(bank.held.get(1), 4);
  assert.ok(!inventory.contains(1));
  assert.deepEqual(said, ["Your Dominion seal sends the logs to your bank."]);
  toggle();
  assert.equal(gather(1), 1);
  assert.equal(room(1), false);
});

test("the seal leaves traps, planks and everybody without it alone, and stops at a full bank", () => {
  assert.equal(sealed().gather(4), 1);
  assert.equal(sealed().gather(1, {}), 1);
  assert.equal(sealed().gather(1, { announce: true }), 3);
  assert.equal(sealed({ carried: [] }).gather(1), 1);
  assert.equal(sealed({ bankSlots: 0 }).gather(1), 1);
  assert.equal(sealed().room(1, null), false);
});

test("harvests and stolen goods go to the bank too", () => {
  const { on, player, bank } = sealed();
  const pick = { player, itemId: 1, amount: 2, stored: 0 }, theft = { player, itemId: 3, amount: 9, handled: false };
  on["farming:pick"](pick);
  on["thieving:stall-reward"](theft);
  assert.deepEqual([pick.stored, theft.handled, bank.held.get(1), bank.held.get(3)], [2, true, 2, 9]);
});

test("an Ultimate Ironman gets bank notes, and never a bank", () => {
  const { inventory, bank, said, gather, room } = sealed({ mode: "ultimate", slots: 1 });
  assert.equal(room(1), true);
  assert.equal(gather(1), 3);
  assert.equal(inventory.held.get(2), 2);
  assert.equal(gather(3), 1);
  assert.equal(bank.held.size, 0);
  assert.match(said[0], /bank notes/);
  assert.equal(sealed({ mode: "ultimate", slots: 0 }).gather(1), 1);
});
