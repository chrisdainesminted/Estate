// The Ashen Outposts: where everything stands, what their chests give, and that nothing is handed out twice.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { layOut } from "../ashen/land.mjs";

const require = createRequire(import.meta.url);
const Rules = require("../ashen/server/Rules.Ashen.js");

test("three outposts, deeper ones with stronger skeletons, and nothing on top of anything else", () => {
  assert.deepEqual(Rules.SITES.map((site) => site.level), [6, 16, 24]);
  assert.deepEqual(Rules.SITES.map((site) => Math.floor((site.at[1] + 6 - 3520) / 8) + 1), [6, 16, 24]);
  Rules.SITES.forEach((site, i) => {
    const taken = new Map();
    const size = (name) => ({ yew: 3, cart: 3, table: 2 })[name] ?? 1;
    for (const [name, spots] of Object.entries(site.things)) for (const [x, y] of spots) {
      for (let dx = 0; dx < size(name); dx++) for (let dy = 0; dy < size(name); dy++) {
        const key = `${x + dx},${y + dy}`;
        assert.ok(x + dx < Rules.WIDE && y + dy < Rules.DEEP, `${site.key}: ${name} sticks out`);
        assert.ok(!Rules.inPool(site, x + dx, y + dy), `${site.key}: ${name} stands in the water`);
        assert.equal(taken.get(key), undefined, `${site.key}: ${name} on ${taken.get(key)}`);
        taken.set(key, name);
      }
    }
    for (const name of ["gold", "mithril", "adamant", "yew"]) assert.equal(site.things[name].length, 2);
    assert.equal(site.things.chest.length, 1);
    for (const [x, y] of site.spots) assert.ok(Rules.inPool(site, x, y));
    for (const skeleton of site.skeletons) {
      assert.ok(!taken.has(skeleton.join()) && !Rules.inPool(site, ...skeleton));
      const [x, y] = Rules.world(site, skeleton);
      assert.ok(Math.max(Math.abs(x - site.arrive[0]), Math.abs(y - site.arrive[1])) > 6, `${site.key}: one arrives among them`);
    }
    // No runite: the Resource Area stays the better place.
    assert.ok(!layOut(site, i + 11).places.some(([id]) => id === 11376 || id === 11377));
  });
});

test("a chest gives coins and one supply, and a shard one time in five", () => {
  const low = Rules.loot(() => 0), high = Rules.loot(() => 0.99999);
  assert.deepEqual([low.coins, high.coins], Rules.COIN_RANGE);
  assert.ok(low.shard && !high.shard);
  assert.equal(Rules.wait(undefined, 5), 0);
  assert.equal(Rules.wait(1000, 1000), Rules.EVERY);
  assert.equal(Rules.wait(1000, 1000 + Rules.EVERY), 0);
});

/** The plugin with a game that is only what it asks for. */
function game(clock = () => 1_000_000) {
  const handlers = {}, events = [];
  let click;
  const notes = new Map([[444, 445], [1515, 1516], [383, 384], [385, 386], [2434, 2435], [3024, 3025]]);
  const api = {
    core: {
      Item: class { constructor(id, amount) { Object.assign(this, { id, amount }); } },
      Animation: class {},
      CacheDefinitions: { getItem: (id) => ({ name: `item ${id}`, note: notes.get(id) ?? -1 }) },
    },
    onCustomEvent: (name, handler) => { handlers[name] = handler; },
    emitCustomEvent: (name, event) => { events.push([name, event]); },
    onBeforeObjectInteraction: (handler) => { click = handler; },
    onServerStartup() {},
  };
  delete require.cache[require.resolve("../ashen/server/Ashen.plugin.js")];
  require("../ashen/server/Ashen.plugin.js").register(api, { clock, chance: () => 0 });
  return { handlers, events, click: (event) => click(event) };
}
function player(x, y, free = 28) {
  const pack = new Map(), said = [];
  return {
    pack, said,
    isRegistered: () => true,
    sendMessage: (words) => said.push(words),
    performAnimation() {},
    getPrivateArea: () => null,
    getLocation: () => ({ getX: () => x, getY: () => y, getZ: () => 0 }),
    getInventory: () => ({
      getFreeSlots: () => free,
      getAddableAmount: (item) => (free > 0 || pack.has(item.id) ? item.amount : 0),
      getAmount: (id) => pack.get(id) ?? 0,
      add: (item) => pack.set(item.id, (pack.get(item.id) ?? 0) + item.amount),
    }),
  };
}

test("what is gathered at an outpost comes as notes, once, and nowhere else", () => {
  const { handlers } = game(), there = player(3119, 3562), away = player(3183, 3947);
  const request = { player: there, itemId: 444, amount: 1, stored: 0 };
  handlers["storage:gather"](request);
  handlers["storage:gather"](request);
  assert.deepEqual([[...there.pack], request.stored], [[[445, 1]], 1]);
  handlers["storage:gather"]({ player: away, itemId: 444, amount: 1, stored: 0 });
  handlers["storage:gather"]({ player: there, itemId: 1511, amount: 1, stored: 0 });
  assert.equal(away.pack.size, 0);
  assert.equal(there.pack.size, 1);
  // What is doubled comes as a note there too.
  const double = (who) => { const form = { player: who, itemId: 1515 }; handlers["relics2010:double-item"](form); return form.itemId; };
  assert.deepEqual([double(there), double(away)], [1516, 1515]);
  // A full pack with the notes already in it can go on; one without can't.
  const full = player(3119, 3562, 0), room = () => { const ask = { player: full, itemId: 444, room: false }; handlers["storage:room"](ask); return ask.room; };
  assert.equal(room(), false);
  full.pack.set(445, 3);
  assert.equal(room(), true);
});

test("a chest is emptied once for the whole world, also after a restart", () => {
  process.env.ASHEN2010_FILE = join(mkdtempSync(join(tmpdir(), "ashen-")), "chests.json");
  let time = 1_000_000;
  const chest = { getId: () => Rules.THINGS.chest, getLocation: () => ({ getX: () => 3119, getY: () => 3566, getZ: () => 0 }) };
  const first = game(() => time), one = player(3119, 3565), two = player(3119, 3565), none = player(3119, 3565, 1);
  first.click({ player: none, object: chest });
  assert.equal(none.pack.size, 0, "no room, and the chest stays full");
  first.click({ player: one, object: chest });
  assert.deepEqual([...one.pack], [[995, 2000], [386, 5]]);
  assert.deepEqual(first.events.map(([name]) => name), ["upgrade2010:find-shards", "persistence:save"]);
  first.click({ player: two, object: chest });
  const again = game(() => time + Rules.EVERY - 1);
  again.click({ player: two, object: chest });
  assert.equal(two.pack.size, 0);
  assert.match(two.said.at(-1), /fills again in 1 minute\./);
  const later = game(() => time + Rules.EVERY);
  later.click({ player: two, object: chest });
  assert.equal(two.pack.get(995), 2000);
});
