import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { content, itemExtras } from "../dungeoneering/content.mjs";
import { summoningContent } from "../summoning/content.mjs";

const require = createRequire(import.meta.url);
const { CREATURES, BY_POUCH, BY_SCROLL, CHARMS, POUCH, SHARDS, ODDITIES } = require("../summoning/server/Creatures.Summoning.js");
const { POWERS, FINDS, MENDS, looksOf } = require("../summoning/server/Powers.Summoning.js");
const { charmFor, amountFor, RATES, attach } = require("../summoning/server/Charms.Summoning.js");
const { STOCK, ORB } = require("../summoning/server/Summoning.plugin.js");
const { SHARED, item } = require("../summoning/server/Things.Summoning.js");

test("78 familiars, from the spirit wolf to the steel titan, each with its own pouch", () => {
  assert.equal(CREATURES.length, 78);
  assert.equal(BY_POUCH.size, 78);
  assert.equal(CREATURES[0].name, "spirit wolf");
  assert.equal(CREATURES.at(-1).name, "steel titan");
  assert.equal(CREATURES.at(-1).level, 99);
  CREATURES.forEach(({ level }, i) => assert.ok(i === 0 || level >= CREATURES[i - 1].level));
});

test("every pouch takes shards, a charm, an empty pouch and something more", () => {
  for (const { name, needs, xpMade, minutes, cost } of CREATURES) {
    const ids = needs.map(([id]) => id);
    assert.ok(ids.includes(SHARDS) && ids.includes(POUCH) && Object.values(CHARMS).some((id) => ids.includes(id)) && needs.length >= 4, name);
    assert.ok(needs.every(([, amount]) => amount > 0) && xpMade > 0 && minutes > 0 && cost > 0, name);
  }
});

test("every scroll does something, and what it needs is complete", () => {
  for (const [scroll, owners] of BY_SCROLL) assert.equal(new Set(owners.map(({ power }) => power)).size, 1, `${scroll}`);
  for (const { name, power, fights } of CREATURES) {
    const known = POWERS[power];
    assert.ok(known?.says && known.xp > 0 && known.cost > 0 && known.cost <= 60, `${name}: ${power}`);
    assert.ok(known.style ? fights && known.most > 0 && known.looks.length === 4 : typeof known.use === "function", `${name}: ${power}`);
    assert.ok(looksOf(name, power)[0] > 0, name);
  }
  assert.equal(new Set(CREATURES.map(({ power }) => power)).size, Object.keys(POWERS).length);
  for (const name of [...Object.keys(FINDS), ...Object.keys(MENDS)]) assert.ok(CREATURES.some((one) => one.name === name), name);
});

test("the store gets everything Summoning shows, once", () => {
  const all = content(), ours = summoningContent();
  for (const kind of ["npcs", "items", "objects", "animations", "effects"]) {
    assert.equal(new Set(all[kind]).size, all[kind].length, kind);
    const has = new Set(all[kind]);
    for (const id of ours[kind]) assert.ok(has.has(id), `${kind} ${id}`);
  }
  assert.ok(ours.items.every((id) => id >= SHARED));
});

test("a plain click summons a pouch and casts a scroll, and the cape is worn", () => {
  assert.equal(itemExtras(12047, { name: "Spirit wolf pouch", options: [null, null, null, "Summon", "Drop"] }).options[0], "Summon");
  assert.deepEqual(itemExtras(12425, { name: "Howl scroll" }).options, ["Cast", null, null, null, "Drop"]);
  assert.ok(itemExtras(12169, { name: "Summoning cape", options: [null, "Wear"] }).worn);
});

test("what nothing in the world drops is for sale", () => {
  for (const { name, extra } of CREATURES) for (const id of extra) if (id >= SHARED) assert.ok(STOCK.includes(id), `${name}: ${id}`);
  for (const id of [POUCH, SHARDS, ...ODDITIES]) assert.ok(STOCK.includes(id));
});

test("monsters leave charms as often as they should", () => {
  assert.deepEqual(charmFor("Rock Crab", 13, 0), { kind: "gold", amount: 1 });
  assert.equal(charmFor("Rock Crab", 13, 10.5).kind, "crimson");
  assert.equal(charmFor("Rock Crab", 13, 99), null);
  assert.equal(charmFor("Waterfiend", 115, 50).kind, "crimson");
  assert.equal(charmFor("Chicken", 1, 0), null);
  assert.equal(charmFor("Vorkath", 732, 50).amount, 6);
  assert.equal(amountFor("King Black Dragon", 276), 4);
  for (const [name, rates] of Object.entries(RATES)) assert.ok(rates.length === 4 && rates.reduce((sum, one) => sum + one, 0) <= 100, name);
});

test("the orb by the minimap offers what the server answers, on the same button", () => {
  const code = readFileSync(new URL("../frame/Frame2010Plugin.ts", import.meta.url), "utf8");
  const { ORDERS } = require("../dungeoneering/server/Familiars.Dungeoneering.js");
  const number = (name) => Number(code.match(new RegExp(`const ${name} = (\\d+);`))[1]);
  assert.equal(ORB, (160 << 16) | (number("PRAYER_ORB") + number("COPY") + 2));
  assert.equal(JSON.parse(code.match(/ORB_ACTIONS = (\[.*\]);/)[1]).length, ORDERS.length);
});

test("charms aren't called out with the untradeable drops, and the rest still are", async () => {
  const on = {}, told = [];
  attach({ onCustomEvent: (name, run) => (on[name] = run), emitCustomEvent: (name, event) => told.push([name, event.drops]) });
  const bones = { itemId: 526, amount: 1 }, charm = { itemId: item(CHARMS.gold), amount: 1 };
  const kill = { player: {}, npc: {}, drops: [bones, charm] };
  on["npc-drops:roll"](kill);
  await null;
  assert.equal(kill.ownNotices, true);
  assert.deepEqual(told, [["drops:notices", [bones]]]);
  const plain = { player: {}, npc: {}, drops: [bones] };
  on["npc-drops:roll"](plain);
  assert.equal(plain.ownNotices, undefined);
});
