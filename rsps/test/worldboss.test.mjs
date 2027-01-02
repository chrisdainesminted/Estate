import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import Module, { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { cryptPieces, makeCrypt } from "../worldboss/crypt.mjs";
import { denPieces, makeDen } from "../worldboss/den.mjs";
import { WORLD_ITEMS } from "../worldboss/items.mjs";
import { flight, posesOf } from "../worldboss/solgrim.mjs";
import { makeVault, vaultPieces } from "../worldboss/vault.mjs";
import { writeModel } from "../cache/model.mjs";

// Once installed, the folders stand beside each other and are called something else.
const resolve = Module._resolveFilename;
Module._resolveFilename = function (name, ...rest) { return resolve.call(this, name.replace(/^\.\.\/(dungeoneering|prestige|completionist|home|upgrade)\/(?!server\/)/, "../../$1/server/"), ...rest); };
const require = createRequire(import.meta.url), of = (name) => require(`../worldboss/server/${name}.WorldBoss.js`);
const { Sleep, needed, load, save } = of("Wake"), Rules = of("Rules"), Place = of("Place"), Den = of("Den"), Solgrim = of("Solgrim"), { Owed } = of("Owed"), { rowOf, MOST, WINDOWS } = of("Casket");

test("a world boss takes more kills for every player online, and Skarn fewer than Solgrim", () => {
  assert.deepEqual([1, 2, 5].map((online) => needed("solgrim", online)), [35, 45, 75]);
  assert.deepEqual([1, 2, 5].map((online) => needed("skarn", online)), [15, 20, 35]);
});

test("a saved count that is past the new need wakes it on the next kill, not on load", () => {
  let woken = 0;
  const sleep = new Sleep("skarn", { online: () => 1, wake: () => woken++, tell() {}, all: { skarn: { kills: 80 } }, keep() {} });
  assert.deepEqual([sleep.awake, woken], [false, 0]);
  sleep.kill();
  assert.deepEqual([sleep.awake, sleep.kills, woken], [true, 0, 1]);
});

test("the kills are everybody's, are kept, and wake it once", () => {
  const said = [], kept = [];
  let woken = 0;
  const sleep = new Sleep("solgrim", { online: () => 1, wake: () => woken++, tell: (left) => said.push(left), all: {}, keep: (all) => kept.push(JSON.stringify(all)) });
  for (let i = 0; i < 34; i++) sleep.kill();
  assert.deepEqual([sleep.kills, sleep.awake, woken, said], [34, false, 0, [17, 3]]);
  assert.equal(JSON.parse(kept.at(-1)).solgrim.kills, 34);
  sleep.kill();
  assert.deepEqual([sleep.kills, sleep.awake, woken], [0, true, 1]);
  // While it is awake, nothing counts.
  sleep.kill();
  assert.deepEqual([sleep.kills, woken], [0, 1]);
  sleep.rest();
  sleep.kill();
  assert.deepEqual([sleep.kills, sleep.awake], [1, false]);
});

test("the count outlives the server", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "worldboss-")), file = join(dir, "saves/bosses.json");
  t.after(() => rmSync(dir, { recursive: true }));
  assert.deepEqual(load(file), {});
  const start = () => new Sleep("solgrim", { online: () => 1, wake() {}, tell() {}, all: load(file), keep: (all) => save(all, file) });
  const first = start();
  for (let i = 0; i < 7; i++) first.kill();
  assert.equal(start().kills, 7);
  first.rouse();
  assert.equal(start().awake, true);
  assert.equal(JSON.parse(readFileSync(file, "utf8")).solgrim.awake, true);
});

test("500 damage opens the casket underground, and the best three of those get the kill", () => {
  const all = Rules.helpers(new Map([["e", 499], ["c", 2000], ["a", 4000], ["d", 500], ["b", 3000], ["looker", 5]]));
  assert.deepEqual(all.map(({ name, top }) => [name, top]), [["a", true], ["b", true], ["c", true], ["d", false]]);
  assert.deepEqual(Rules.helpers(new Map()), []);
});

const always = (n) => () => n;
function dice(seed = 1) { return () => (seed = (seed * 48271) % 2147483647) / 2147483647; }

test("underground lie coins and two supplies, and one time in 25 a casket to keep, the same for everybody", () => {
  const { CHEST, ODDS, chest } = Rules, least = chest(always(0)), most = chest(always(0.999999));
  assert.deepEqual([least.coins, most.coins], CHEST.coins);
  assert.equal(new Set(least.things.map(([name]) => name)).size, 2);
  assert.deepEqual([least.casket, most.casket, ODDS.casket], [true, false, 25]);
  assert.deepEqual([least.shards, least.tokens], [3, 50]);
  const random = dice(), times = 200_000;
  let found = 0;
  for (let i = 0; i < times; i++) if (chest(random).casket) found++;
  assert.ok(Math.abs(found / times - 0.04) < 0.002, `one in ${times / found}`);
});

test("a casket to keep has any piece of his gear one time in five, and always a big pile", () => {
  const { HOARD, CHEST, ODDS, hoard, SOLGRIM: { gear: GEAR } } = Rules, random = dice(7), times = 60_000, found = new Map();
  for (let i = 0; i < times; i++) {
    const { gear, coins, things } = hoard(Rules.SOLGRIM, random);
    assert.ok(coins >= HOARD.coins[0] && coins <= HOARD.coins[1] && things.length === HOARD.kinds);
    if (gear) found.set(gear, (found.get(gear) ?? 0) + 1);
  }
  assert.ok(HOARD.coins[0] > CHEST.coins[1]);
  assert.deepEqual([...found.keys()].sort(), GEAR.map(({ item }) => item));
  const all = [...found.values()].reduce((sum, n) => sum + n);
  assert.ok(Math.abs(all / times - 1 / ODDS.gear) < 0.005, `one in ${times / all}`);
  for (const n of found.values()) assert.ok(Math.abs(n / all - 1 / GEAR.length) < 0.03);
  assert.deepEqual([Rules.petDrops(always(0.0019)), Rules.petDrops(always(0.0021))], [true, false]);
  assert.equal(new Set(Rules.SUPPLIES.map(([name]) => name)).size, Rules.SUPPLIES.length);
});

test("what somebody is owed is kept until they have it, and is handed out once", () => {
  const kept = [], all = { solgrim: { kills: 3 } }, owed = new Owed(all, (now) => kept.push(JSON.stringify(now)));
  owed.add("a", { kind: "vault", coins: 5 }, { kind: "kill" });
  owed.add("b", { kind: "vault", coins: 6 });
  assert.deepEqual(new Owed(JSON.parse(kept.at(-1)), () => {}).of("a").map(({ kind }) => kind), ["vault", "kill"]);
  assert.deepEqual(owed.take("a", ({ kind }) => kind === "kill"), [{ kind: "kill" }]);
  assert.deepEqual(owed.take("a", ({ kind }) => kind === "kill"), []);
  assert.equal(owed.take("a").length, 1);
  assert.deepEqual([owed.names(), owed.of("a")], [["b"], []]);
  assert.equal(JSON.parse(kept.at(-1)).solgrim.kills, 3);
});

/** A game with players who have a pack, a bank and nothing else. */
function game(names, { room = 28, boss = Rules.SOLGRIM } = {}) {
  const said = [], events = {}, heard = {}, pets = [];
  const hold = (slots) => { const things = new Map(); return { things, getFreeSlots: () => slots - things.size, contains: (id) => things.has(id), getAmount: (id) => things.get(id) ?? 0, add(item) { things.set(item.id, this.getAmount(item.id) + item.count); },
    getItems: () => [...things].map(([id]) => ({ getId: () => id })), deleteAtSlot(slot, count) { const id = [...things.keys()][slot], left = things.get(id) - count; if (left) things.set(id, left); else things.delete(id); } }; };
  const make = (name) => {
    const marks = new Map(), pack = hold(room), bank = hold(800), own = [];
    return { name, own, pack, bank, here: true, isRegistered() { return this.here; }, getUsername: () => name, getDisplayName: () => name, getInventory: () => pack, getBank: () => bank, busy: () => false, sendMessage: (text) => own.push(text),
      getAttribute: (key) => marks.get(key), setAttribute: (key, value) => marks.set(key, value), getPacketSender: () => ({ sendTypedMessage: (_, text) => said.push([name, text]) }), getSession: () => null, getLocation: () => ({ clone: () => ({}) }) };
  };
  const players = names.map(make), names_ = [...Rules.SUPPLIES.map(([name]) => name)];
  const items = new Map([[995, { name: "Coins", stackability: 1 }], [51024, { name: "Upgrade token", stackability: 1 }], [51025, { name: "Rune shard", stackability: 1 }], ...names_.map((name, i) => [2000 + i, { name, stackability: 0, note: 4000 + i, noteTemplate: -1 }]), ...names_.map((name, i) => [4000 + i, { name, stackability: 1, note: 2000 + i, noteTemplate: 799 }]),
    ...Rules.BOSSES.flatMap(({ gear, casket }) => [...gear, casket]).map(({ item, name }) => [item, { name, stackability: 0, note: -1, noteTemplate: -1 }])]);
  const core = { World: { getPlayers: () => players, getPlayerByName: (name) => players.find((one) => one.name === name && one.here) }, ChatType: {}, Item: class { constructor(id, count) { Object.assign(this, { id, count }); } }, Bank: { getTabForItem: () => 0 },
    CacheDefinitions: { getItem: (id) => items.get(id) ?? null }, ItemOnGroundManager: { registerNonGlobals() { throw new Error("On the ground."); } }, encodePluginMessage: (...all) => all };
  const api = { core, persistAttribute() {}, onPlayerLogin() {}, onServerStartup: (act) => (events.start = act), onCustomEvent: (name, act) => (heard[name] = act), emitCustomEvent: (name, event) => { if (name === "pets:award") pets.push(event.player.name); heard[name]?.(event); } };
  const kept = {}, owed = new Owed(kept, () => {}), shown = [], windows = Object.fromEntries(Rules.BOSSES.map(({ key }) => [key, { show: (player, things, special) => shown.push([player.name, things, special, key]) }])), all = of("Loot");
  of("Titles").attach(api);
  all.attach(api, { owed, windows });
  events.start();
  // The same for one boss.
  const Loot = { ...all, share: (...how) => all.share(boss, ...how), waits: (player) => all.waits(player, boss), openVault: (player) => all.openVault(player, boss), openOwn: (player, ...how) => all.openOwn(player, boss, ...how), forgotten: () => all.forgotten(boss.key), back: (player, open) => all.back(player, () => open) };
  return { Loot, api, players, said, pets, owed, shown };
}

test("a beaten Solgrim owes everybody who did 500 a casket, once, and only the best three get the kill", () => {
  const { Loot, players, owed, shown, pets } = game(["a", "b", "c", "d", "e"]), [a, , , d, e] = players;
  assert.deepEqual(Loot.share(new Map([["a", 4000], ["b", 3000], ["c", 2000], ["d", 500], ["e", 499]]), always(0.5)), ["a", "b", "c"]);
  assert.deepEqual(players.map((player) => player.getAttribute("worldboss2010:kills") ?? 0), [1, 1, 1, 0, 0]);
  assert.deepEqual(players.map((player) => Loot.waits(player)), [true, true, true, true, false]);
  assert.match(e.own.at(-1), /499.*500/);
  assert.equal(Loot.openVault(e), false);
  assert.equal(Loot.openVault(d), true);
  assert.equal(Loot.openVault(d), false);
  // It is theirs when they have looked, and not twice.
  assert.equal(d.pack.things.size, 0);
  Loot.take(d); Loot.take(d);
  assert.equal(d.pack.getAmount(995), shown[0][1][0].count);
  assert.equal(d.pack.things.size, 5);
  assert.deepEqual([d.pack.getAmount(51025), d.pack.getAmount(51024), a.pack.things.size], [3, 50, 0]);
  assert.deepEqual([Loot.waits(d), owed.of("d"), pets], [false, [], []]);
  assert.equal(a.pack.things.size, 0);
});

test("what somebody forgets underground goes to their bank, also when they left or the server stopped", () => {
  const { Loot, players, owed } = game(["a", "b", "c"]), [a, b, c] = players;
  b.here = false;
  Loot.share(new Map([["a", 900], ["b", 800], ["c", 700]]), always(0.5));
  Loot.openVault(c);
  Loot.forgotten();
  assert.equal(a.bank.things.size, 5);
  assert.equal(a.pack.things.size, 0);
  assert.deepEqual(owed.names(), ["b", "c"]);
  // While the stairs are open, somebody who comes back can still open theirs.
  b.here = true;
  Loot.back(b, true);
  assert.deepEqual([b.getAttribute("worldboss2010:kills"), Loot.waits(b), b.bank.things.size], [1, true, 0]);
  Loot.back(b, false);
  assert.deepEqual([Loot.waits(b), b.bank.things.size], [false, 5]);
  // One who left while looking at theirs has it in the bank.
  Loot.back(c, true);
  assert.equal(c.bank.things.size, 5);
  assert.deepEqual(owed.names(), []);
});

test("with no bank and a full pack, tokens and shards wait instead of lying on the ground", () => {
  const { Loot, api, players: [a] } = game(["a"], { room: 0 });
  api.core.ItemOnGroundManager.registerNonGlobals = () => {};
  const emit = api.emitCustomEvent;
  api.emitCustomEvent = (name, event) => (name === "ironman:mode" ? (event.mode = "ultimate") : emit(name, event));
  Loot.share(new Map([["a", 5000]]), always(0.5));
  Loot.openVault(a);
  Loot.take(a);
  assert.deepEqual([a.getAttribute("worldboss2010:tokens"), a.getAttribute("worldboss2010:shards"), a.bank.things.size], [50, 3, 0]);
});

test("a casket to keep is gone when it is opened, and what was in it comes once", () => {
  const { Loot, players: [a], shown, said, pets } = game(["a"]);
  a.pack.things.set(Rules.SOLGRIM.casket.item, 1);
  Loot.openOwn(a, 0, always(0));
  assert.equal(a.pack.contains(Rules.SOLGRIM.casket.item), false);
  const [, things, special] = shown[0];
  assert.deepEqual([things[0].id, special, things.length], [Rules.SOLGRIM.gear[0].item, Rules.SOLGRIM.gear[0].name, 6]);
  Loot.openOwn(a, 0, always(0));
  assert.equal(shown.length, 1);
  Loot.take(a);
  assert.equal(a.pack.getAmount(Rules.SOLGRIM.gear[0].item), 1);
  assert.equal(said.length, 1);
  // Luck of nought also brings the pet, by itself.
  Loot.share(new Map([["a", 5000]]), always(0));
  assert.deepEqual(pets, ["a"]);
});

test("a full pack sends the rest to the bank", () => {
  const { Loot, players: [a] } = game(["a"], { room: 1 });
  Loot.share(new Map([["a", 5000]]), always(0.5));
  Loot.openVault(a);
  Loot.take(a);
  assert.deepEqual([a.pack.things.size, a.bank.things.size], [1, 4]);
});

test("the title comes with the 25th time among the best three, and can be switched off", () => {
  const { api, players: [a], said } = game(["a", "b"]), ask = () => { const query = { player: a }; api.emitCustomEvent("worldboss2010:title", query); return [query.done, query.has, query.shows]; };
  api.emitCustomEvent("worldboss2010:switch-title", { player: a });
  assert.deepEqual(ask(), [0, false, false]);
  for (let i = 0; i < 24; i++) of("Titles").count(a, Rules.SOLGRIM);
  assert.deepEqual([ask(), said.length], [[24, false, false], 0]);
  of("Titles").count(a, Rules.SOLGRIM);
  assert.deepEqual([ask(), said.map(([name]) => name)], [[25, true, true], ["b"]]);
  api.emitCustomEvent("worldboss2010:switch-title", { player: a });
  assert.deepEqual(ask(), [25, true, false]);
});

test("only the title after a name in the chat has a colour, and the name stays as it is", async () => {
  const { setTitles, titled } = await import("../worldboss/titles.ts");
  setTitles({ "Big Chris": Rules.SOLGRIM.title, Ann: Rules.SKARN.title });
  assert.equal(titled("<img=2><img=226>Big\u00a0Chris"), "<img=2><img=226>Big\u00a0Chris <col=8a5a00>the Sunbreaker</col>");
  assert.equal(titled("Ann"), "Ann <col=b00000>the Untamed</col>");
  assert.equal(titled("<img=2>Chris"), "<img=2>Chris");
});

test("the row in the window is centred, with its large thing in the middle when it can be", () => {
  for (let count = 1; count <= MOST; count++) {
    const { large, small } = rowOf(count), all = [...small.map((x) => [x, 56]), [large, 92]].sort((a, b) => a[0] - b[0]);
    all.reduce((end, [x, wide]) => { assert.ok(x >= end); return x + wide; }, 20);
    assert.ok(Math.abs(all[0][0] + all.at(-1)[0] + all.at(-1)[1] - 494) <= 1);
    assert.equal(all.length, count);
  }
  assert.ok(MOST >= Rules.HOARD.kinds + 2);
  // The one underground: a casket, coins, shards, tokens and the supplies.
  assert.ok(MOST >= Rules.CHEST.kinds + 4);
});

test("the numbers of the stairs and the caskets are nobody else's, and the game can send them", () => {
  const Home = require("../home/server/Islands.Home.js"), Cave = require("../completionist/server/Place.Completionist.js");
  const ours = [Place.LID, ...Object.values(Place.THINGS), Den.LID, ...Object.values(Den.THINGS), Den.MOUTH, Den.OUT], cave = [Cave.LID, Cave.STEPS, Cave.SLEEPING, Cave.SPRING, Cave.SUN, ...[0, 1, 2, 3].map(Cave.tomb), ...Cave.HOLDERS.flatMap((_, i) => [Cave.holder(i), Cave.lit(i)])];
  const others = new Set([Home.PORTAL, ...Home.USABLE.map(({ id }) => id), ...cave, Cave.MIRROR, Cave.TURNED, Cave.DARK, Cave.BRIGHT, Cave.BEAM, Cave.BEAM_NORTH]);
  assert.equal(new Set(ours).size, 12);
  for (const id of ours) assert.ok(!others.has(id) && id <= 65_534, `${id}`);
});

test("in the vault one can walk from the stairs to the casket, and not out of it", () => {
  const { inVault, BELOW, STAIRS_AT, MIDDLE, TORCHES, WIDE } = Place, taken = (x, y) => [STAIRS_AT, MIDDLE].some(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) <= (WIDE - 1) / 2), seen = new Set([`${BELOW}`]), next = [BELOW];
  assert.ok(inVault(...BELOW) && !taken(...BELOW));
  while (next.length) { const [x, y] = next.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const at = [x + a, y + b]; if (inVault(...at) && !taken(...at) && !seen.has(`${at}`)) { seen.add(`${at}`); next.push(at); } } }
  assert.ok([[34, 32], [30, 32], [32, 34], [32, 30]].every((at) => seen.has(`${at}`)));
  assert.ok(seen.size > 100 && [...seen].every((at) => { const [x, y] = at.split(",").map(Number); return x > 22 && x < 42 && y > 22 && y < 42; }));
  assert.ok(TORCHES.every(([x, y]) => !inVault(x, y)));
  assert.ok(Place.walkable(...Place.ABOVE) && Math.abs(Place.ABOVE[1] - MIDDLE[1]) > 1);
});

test("the pieces of the vault can be stored, and its map leaves a floor under everybody", () => {
  const plain = { points: [{ at: [0, 0, 0], group: 0 }, { at: [9, 0, 0], group: 0 }, { at: [0, -9, 4], group: 0 }], faces: [{ corners: [0, 1, 2], colour: 90, shade: 0, clear: 0, order: 0, group: 0 }], groups: { points: false, faces: false } };
  for (const [name, piece] of Object.entries(vaultPieces({ shut: plain, open: plain }))) assert.ok(writeModel(piece).length > 30, name);
  const { tiles, places } = makeVault((name) => name);
  for (const [x, y] of [Place.BELOW, Place.MIDDLE]) assert.ok(tiles[x * 64 + y].underlay || tiles[x * 64 + y].overlay);
  assert.equal(places.filter(([name]) => name === "casket").length, 1);
});

test("the list on the screen shows the best five, and everybody's part of all the damage", () => {
  const list = Rules.top(new Map([["f", 1], ["a", 500], ["b", 250], ["c", 150], ["d", 60], ["e", 39]]));
  assert.deepEqual(list.map(({ name }) => name), ["a", "b", "c", "d", "e"]);
  assert.deepEqual([list[0].part, list[0].beside, list[1].part, list[1].beside], [0.5, 1, 0.25, 0.5]);
  assert.deepEqual(Rules.top(new Map()), []);
  assert.equal(Rules.top(new Map([["a", 0]]))[0].part, 0);
});

test("the gold rings are safe, can be reached, and are never far from anywhere", () => {
  const all = [], rings = [];
  for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) if (Place.walkable(x, y)) { all.push([x, y]); if (Place.onRing(x, y)) rings.push([x, y]); }
  assert.ok(rings.length > 60 && rings.length < all.length / 2);
  for (const [x, y] of all) assert.ok(Math.min(...rings.map(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)))) <= 6, `${x},${y} is too far from a ring`);
  assert.ok(Place.walkable(...Place.ARRIVAL));
  // He is nine tiles wide, and at least one ring is around him.
  assert.ok(Place.RINGS[0] > Place.SIZE / 2 + 1);
});

test("the breath leaves most of the island alone, whoever it is aimed at", () => {
  for (const at of [[32, 19], [44, 32], [20, 32], [32, 45], [41, 41], [32, 32]]) {
    const tiles = Solgrim.strip(at);
    assert.ok(tiles.length > 5, `${at}`);
    assert.ok(tiles.length < 260, `${at}: ${tiles.length}`);
  }
});

test("their gear and caskets have numbers of their own and can be traded, but the pets can't", () => {
  assert.deepEqual(WORLD_ITEMS.map(({ id }) => id), Rules.BOSSES.flatMap(({ gear, pet, casket }) => [...gear.map(({ item }) => item), pet.item, casket.item]));
  assert.deepEqual(WORLD_ITEMS.map(({ id }) => id), Array.from({ length: 16 }, (_, i) => 51040 + i));
  const pets = Rules.BOSSES.map(({ pet }) => pet.item), rows = readFileSync(new URL("../teleports/server/Beasts.Teleports.js", import.meta.url), "utf8");
  for (const one of WORLD_ITEMS) assert.equal(one.objType.isTradable, !pets.includes(one.id), one.objType.name);
  for (const [name, { NPC }] of [["Solgrim", Place], ["Skarn", Den]]) assert.match(rows, new RegExp(`${name}: ${NPC}\\b`));
  assert.equal(new Set([Place.NPC, Den.NPC, Den.RAGING, ...Rules.BOSSES.map(({ pet }) => pet.npc)]).size, 5);
  assert.equal(new Set([...Object.values(Place.EFFECTS), ...Object.values(Den.EFFECTS)]).size, Object.keys(Place.EFFECTS).length + Object.keys(Den.EFFECTS).length);
});

test("what two bosses leave stays apart: a casket, a window and a kill count each", () => {
  const { Loot, api, players: [a], shown, owed } = game(["a"], { boss: Rules.SKARN }), all = of("Loot");
  all.share(Rules.SOLGRIM, new Map([["a", 900]]), always(0.5));
  Loot.share(new Map([["a", 900]]), always(0.5));
  assert.deepEqual([a.getAttribute("worldboss2010:kills"), a.getAttribute("worldboss2010:kills-skarn"), owed.of("a").length], [1, 1, 2]);
  Loot.openVault(a);
  assert.deepEqual([shown[0][3], Loot.waits(a), all.waits(a, Rules.SOLGRIM)], ["skarn", false, true]);
  Loot.take(a);
  // Skarn's stairs close, and Solgrim's are still open.
  Loot.forgotten();
  assert.equal(all.waits(a, Rules.SOLGRIM), true);
  a.pack.things.set(Rules.SKARN.casket.item, 1);
  all.openOwn(a, Rules.SKARN, [...a.pack.things.keys()].indexOf(Rules.SKARN.casket.item), always(0));
  assert.deepEqual([shown[1][1][0].id, shown[1][3]], [Rules.SKARN.gear[0].item, "skarn"]);
  assert.equal(new Set(Object.values(WINDOWS).flatMap(({ group, art, models }) => [group, ...Object.values(art), ...Object.values(models).flatMap(Object.values)])).size, 22);
});

test("a title without a name is counted and never shown, and with two of them one can choose", () => {
  const { api, players: [a] } = game(["a"]), Titles = of("Titles"), { SOLGRIM, SKARN } = Rules, before = SKARN.title.name, ask = () => { const query = { player: a }; api.emitCustomEvent("worldboss2010:title", query); return [query.name, query.shows, query.owns]; };
  const times = (boss, n) => { for (let i = 0; i < n; i++) Titles.count(a, boss); };
  try {
    SKARN.title.name = null;
    times(SKARN, 25);
    assert.deepEqual(ask(), ["Sunbreaker", false, 0]);
    SKARN.title.name = "Tester";
    assert.deepEqual(ask(), ["Tester", true, 1]);
    times(SOLGRIM, 25);
    const seen = [];
    for (let i = 0; i < 4; i++) { seen.push(ask()[1] ? ask()[0] : null); api.emitCustomEvent("worldboss2010:switch-title", { player: a }); }
    assert.deepEqual(seen, ["Sunbreaker", "Tester", null, "Sunbreaker"]);
  } finally { SKARN.title.name = before; }
});

test("Skarn's cave and crypt: one can walk to him, his stairs and his casket, and all of it can be stored", () => {
  const flood = (from, can) => { const seen = new Set([`${from}`]), next = [from]; assert.ok(can(...from), `${from}`); while (next.length) { const [x, y] = next.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const at = [x + a, y + b]; if (can(...at) && !seen.has(`${at}`)) { seen.add(`${at}`); next.push(at); } } } return seen; };
  const off = (from, x, y) => Math.max(Math.abs(from[0] - x), Math.abs(from[1] - y)) > 1, cave = flood(Den.ARRIVAL, (x, y) => Den.walkable(x, y) && off(Den.OUT_AT, x, y));
  assert.ok(cave.size > 500 && cave.has(`${Den.ABOVE}`) && cave.has(`${[Den.OUT_AT[0], Den.OUT_AT[1] + 2]}`));
  const crypt = flood(Den.BELOW, (x, y) => Den.inVault(x, y) && off(Den.STAIRS_AT, x, y) && off(Den.MIDDLE, x, y));
  assert.ok(crypt.size > 150 && [[34, 32], [30, 32], [32, 34], [32, 30]].every((at) => crypt.has(`${at}`)));
  const plain = { points: [{ at: [0, 0, 0], group: 0 }, { at: [9, 0, 0], group: 0 }, { at: [0, -9, 4], group: 0 }], faces: [{ corners: [0, 1, 2], colour: 90, shade: 0, clear: 0, order: 0, group: 0 }], groups: { points: false, faces: false } };
  for (const [name, piece] of Object.entries({ ...denPieces(), ...cryptPieces(plain) })) assert.ok(writeModel(piece).length > 30, name);
  for (const { tiles, places } of [makeDen((name) => name, "lid"), makeCrypt((name) => name)]) {
    const here = new Map();
    for (const [, , x, y] of places) here.set(`${x},${y}`, (here.get(`${x},${y}`) ?? 0) + 1);
    assert.ok(Math.max(...here.values()) <= 5);
    assert.ok(tiles[Den.BELOW[0] * 64 + Den.BELOW[1]].underlay || tiles[Den.BELOW[0] * 64 + Den.BELOW[1]].overlay);
  }
});

test("wherever one stands, the cracks leave a safe place within three steps", () => {
  const { cracks, SMASH } = of("Skarn");
  for (const turn of [0, 0.3, 0.6, 0.9]) {
    const { tiles, pieces, spots } = cracks(turn), bad = new Set(tiles.map(String)), safe = [];
    for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) if (Den.walkable(x, y) && Math.max(Math.abs(x - 32), Math.abs(y - 32)) > 4 && !bad.has(`${x},${y}`)) safe.push([x, y]);
    assert.ok(pieces.length >= SMASH.rays * 4 && pieces.length < 50 && spots.length < 90 && tiles.length > 90, `${pieces.length} ${spots.length} ${tiles.length}`);
    // Wherever the floor breaks open, it hurts.
    for (const spot of spots) assert.ok(bad.has(`${spot}`) || Math.max(...spot.map((n) => Math.abs(n - 32))) <= 4, `${spot}`);
    for (const [x, y] of tiles) assert.ok(safe.some(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) <= 3), `${x},${y}`);
  }
});

test("the mouth never opens twice in a row at the same place, and each hint is its own", () => {
  const { Mouth } = of("Mouth"), Common = require("../dungeoneering/server/Common.Dungeoneering.js"), put = [];
  Common.init({ core: { GameObject: class { constructor(id, at) { Object.assign(this, { id, at }); } }, Location: class { constructor(x, y) { Object.assign(this, { x, y }); } }, ObjectManager: { register: ({ at }) => put.push(at.x), deregister: ({ at }) => assert.equal(put.at(-1), at.x) } } });
  const mouth = new Mouth({ state: {}, players: () => [] });
  for (let i = 0; i < 200; i++) { mouth.begin(); mouth.end(); }
  assert.equal(new Set(put).size, new Set(Den.MOUTHS.map(({ at }) => at[0])).size);
  put.reduce((last, now) => { assert.notEqual(last, now); return now; });
  assert.ok(Den.MOUTHS.length >= 8 && new Set(Den.MOUTHS.map(({ hint }) => hint)).size === Den.MOUTHS.length);
  for (const { at, step } of Den.MOUTHS) assert.ok(step[1] < at[1] && at[1] - step[1] <= 2 && step[0] >= at[0] && step[0] <= at[0] + 2, `${at}`);
});

test("a movement's poses are read, also when it first says how it gives way, and the Eclipse waits in between", () => {
  const two = [1, 0, 2, 0, 3, 0, 4, 0, 10, 0, 11, 0, 1, 0, 1], poses = [{ pose: [1, 10], length: 3 }, { pose: [1, 11], length: 4 }];
  assert.deepEqual(posesOf(Buffer.from(two)), poses);
  assert.deepEqual(posesOf(Buffer.from([5, 9, ...two])), poses);
  assert.throws(() => posesOf(Buffer.from([7, 1])));
  const all = flight(poses, poses, 44);
  assert.deepEqual(all.lengths, [3, 44, 3, 4]);
  assert.equal(all.frames.length, 4);
});
