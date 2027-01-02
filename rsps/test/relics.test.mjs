import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { RELIC_EDITS } from "../relics/edits.mjs";

const require = createRequire(import.meta.url);
// In the game all of our folders lie side by side, without the `server` they have here.
const Module = require("node:module"), usual = Module._load;
/** Just as much of the game's own window builder and kill log as we use. */
const widgetGroup = { FLAG_OP1: 2, TYPE_LAYER: 0, TYPE_RECTANGLE: 3, TYPE_TEXT: 4, TYPE_GRAPHIC: 5, TYPE_MODEL: 6, createWidgetGroup(id) {
  const widgets = [], uid = (one) => (id << 16) | one;
  return { widgets, uid, add: (one, parentUid, more) => { widgets.push({ uid: uid(one), parentUid, ...more }); return uid(one); } };
} };
Module._load = function load(name, ...rest) {
  if (name.endsWith("interface/widgetGroup")) return widgetGroup;
  if (name.endsWith("interface/data/kill-log.json")) return { boss: { rows: [{ name: "Zulrah", varp: "zulrah" }] } };
  if (name === "../teleports/MagicTeleports.plugin") return { lists: [{ name: "Bosses", places: [] }] };
  const [, folder, file] = name.match(/^(?:\.\.|.*\/relics)\/(prestige|dungeoneering|teleports|home|modes|completionist)\/([^/]+)$/) ?? [];
  return usual.call(this, folder ? new URL(`../${folder}/server/${file}`, import.meta.url).pathname : name, ...rest);
};
const { ALL, GROUPS } = require("../relics/server/List.Relics.js");
const Progress = require("../relics/server/Progress.Relics.js"), Tree = require("../relics/server/Tree.Relics.js"), Perks = require("../relics/server/Perks.Relics.js");
const { BADGE, BADGES, SMALL, WINDOW } = require("../relics/server/Art.Relics.js");
const { makeTree, makeList, makeSide, TREE, LIST, SIDE } = require("../relics/server/Window.Relics.js");
const plugin = require("../relics/server/Relics.plugin.js"), { SEAL } = require("../prestige/server/Ranks.Prestige.js");

/** What has to happen for an achievement, as Watch.Relics says it: [kind, facts, amount]. */
function deeds({ kind, need, where, names, times }) {
  if (["places", "pets", "eternal", "dungeonBosses"].includes(kind)) return Array.from({ length: need }, (_, id) => [kind, { id }, 1]);
  if (names) return names.map((name) => ["boss", { name }, times ?? 1]);
  return [[kind, Object.fromEntries(Object.entries(where).map(([key, want]) => [key, Array.isArray(want) ? want[0] : want])), need]];
}

test("there are 379 achievements in eight groups, each with a name of its own, and all of them can be done", () => {
  assert.equal(ALL.length, 379);
  for (const field of ["key", "name"]) assert.equal(new Set(ALL.map((one) => one[field])).size, 379, field);
  assert.deepEqual([...new Set(ALL.map(({ group }) => group))], GROUPS);
  const state = Progress.fresh();
  for (const one of Progress.ACHIEVEMENTS) {
    for (const deed of deeds(one)) Progress.count(state, ...deed);
    assert.ok(state.done.includes(one.key), one.key);
    assert.equal(Progress.reached(state, one), one.need, one.key);
  }
  assert.equal(Progress.pointsOf(state), 13_495);
  assert.ok(Progress.pointsOf(state) >= Tree.MOST);
});

test("an achievement comes once, at the last one it needs, and only for what it asks", () => {
  const state = Progress.fresh(), kill = (npc, amount) => Progress.count(state, "kill", { npc }, amount).map(({ name }) => name);
  assert.deepEqual(kill("Chicken", 49), []);
  assert.deepEqual(kill("Rooster", 1), []);
  assert.deepEqual(kill("Chicken", 1), ["Chicken run"]);
  assert.deepEqual(kill("Chicken", 1), []);
  // A stronger one of a kind is one of the kind.
  const wants = (npc) => { const one = Progress.fresh(); Progress.count(one, "kill", { npc }, 1); return Object.keys(one.counts); };
  assert.ok(wants("Greater Nechryael").some((measure) => /nechryael/i.test(measure)));
  assert.deepEqual(Object.keys(JSON.parse(JSON.stringify(state))), ["counts", "done"]);
});

test("a level is as high as it ever was, so a prestige takes nothing back", () => {
  const state = Progress.fresh(), one = Progress.ACHIEVEMENTS.find(({ kind, need, where }) => kind === "level" && need === 80 && where.skill === "Attack");
  Progress.count(state, "level", { skill: "Attack" }, 70);
  Progress.count(state, "level", { skill: "Attack" }, 1);
  assert.equal(Progress.reached(state, one), 70);
  assert.deepEqual(Progress.count(state, "level", { skill: "Attack" }, 99).filter(({ need }) => need === 80).map(({ key }) => key), [one.key]);
});

test("the tree is what was agreed: a relic a column, the last one by itself", () => {
  assert.deepEqual(Tree.COLUMNS.map(({ points, relics }) => [points, relics.length]), [[250, 3], [750, 3], [1500, 3], [3000, 3], [5000, 3], [7500, 3], [10000, 3], [12500, 1]]);
  assert.equal(Tree.RELICS.size, 22);
  assert.equal(Tree.has("light-feet", 750, { 1: "light-feet" }), true);
  assert.equal(Tree.has("light-feet", 749, { 1: "light-feet" }), false);
  assert.equal(Tree.has("deep-quiver", 9000, { 1: "light-feet" }), false);
  assert.deepEqual([Tree.has("soul-steal", 12_499, {}), Tree.has("soul-steal", 12_500, {})], [false, true]);
  assert.deepEqual([Tree.waiting(249, {}), Tree.waiting(2000, {}), Tree.waiting(2000, { 0: "fast-maker" }), Tree.waiting(99_999, {})], [0, 3, 2, 7]);
});

test("every badge has its picture, on a number the game store has nothing under", () => {
  const files = readdirSync(new URL("../windows/sprites/", import.meta.url)).map((name) => +name.split("-")[0]);
  assert.equal(new Set(files).size, files.length);
  for (const id of [WINDOW, ...Object.values(SMALL), ...BADGES.flatMap(({ name }) => Object.values(BADGE[name]))]) {
    assert.ok(files.includes(id), `${id}`);
    assert.ok(id > 31_005, `${id}`);
  }
});

// ---- a game that is just enough of one ----
function world(roll = () => 0.99, now = () => 0) {
  const on = {}, hooks = {}, commands = {}, tasks = [];
  const core = {
    Skill: Object.assign(new Proxy({}, { get: (_, name) => (name === "values" ? () => [] : name) }), {}), CombatType: { MELEE: "melee", RANGED: "ranged", MAGIC: "magic" }, ChatType: {},
    Item: class { constructor(id, amount = 1) { Object.assign(this, { id, amount }); } getId() { return this.id; } getAmount() { return this.amount; } },
    ItemDefinition: { forId: (id) => ({ getName: () => ({ 5: "Red chinchompa", 6: "Adamant dart" })[id] ?? `Item ${id}`, isPlayerTradeable: () => id !== 9 }) },
    CacheDefinitions: { getNpc: (id) => ({ name: id === 1 ? "Chicken" : "Some boss", params: new Map(id === 1 ? [] : [[1361, 1]]) }) },
    World: { getProcessCycle: () => 100 }, CombatSpells: {}, CustomInterfaceRegistry: {},
    Task: class { constructor() {} }, TaskManager: { submit: (task) => tasks.push(task) },
  };
  const api = new Proxy({ core, on, hooks,
    onCustomEvent: (name, act) => { (on[name] ??= []).push(act); }, emitCustomEvent: (name, what) => { for (const act of on[name] ?? []) act(what); return what; },
    registerCommand: (name, act) => { commands[name] = act; },
  }, { get: (target, name) => target[name] ?? ((...args) => { (hooks[name] ??= []).push(args[0]); }) });
  return { api, on, hooks, commands, tasks, core, roll, now };
}
function person(extra = {}) {
  const attributes = {}, said = [], pack = new Map();
  const who = {
    said, pack, attributes, isPlayer: () => true, isPlayerBot: () => false, isRegistered: () => true, getAsPlayer: () => who, busy: () => false,
    getAttribute: (key) => attributes[key], setAttribute: (key, value) => { attributes[key] = value; }, sendMessage: (line) => said.push(line),
    getInventory: () => ({ contains: (id) => pack.get(id) > 0, deleteNumber: (id, some) => pack.set(id, pack.get(id) - some), getAddableAmount: ({ amount }) => amount, add: ({ id, amount }) => pack.set(id, (pack.get(id) ?? 0) + amount) }),
    getPacketSender: () => new Proxy({}, { get: () => () => {} }), getInterfaceId: () => -1, getSkillManager: () => ({ getMaxLevel: () => 99 }), setHitpoints: (hp) => { who.hp = hp; },
    ...extra,
  };
  return who;
}

test("relics do what they say, and nothing for somebody without them", () => {
  let luck = 0.99, clock = 0;
  const w = world(), mine = new Set(), me = person(), boss = { isNpc: () => true, getId: () => 2 }, chicken = { isNpc: () => true, getId: () => 1 };
  Perks.register(w.api, (_, relic) => mine.has(relic), { roll: () => luck, now: () => clock });
  const ask = (name, what) => w.api.emitCustomEvent(name, { player: me, ...what });
  const both = (relic, act) => { mine.clear(); const without = act(); mine.add(relic); return [without, act()]; };
  assert.deepEqual(both("slayer-lord", () => ask("slayer:task-reward", { multiplier: 1 }).multiplier), [1, 1.5]);
  assert.deepEqual(both("light-feet", () => w.hooks.registerRunEnergyDrainModifier[0](me, 4)), [4, 0]);
  assert.deepEqual(both("calm-prayer", () => w.hooks.registerPrayerDrainRateModifier[0](me, 4)), [4, 3]);
  assert.deepEqual(both("green-thumb", () => ask("farming:player-growth-rate", { rate: 1 }).rate), [1, 2]);
  assert.deepEqual(both("second-wind", () => ask("combat-special:regenerate", { amount: 10 }).amount), [10, 15]);
  assert.deepEqual(both("golden-hands", () => { const event = { player: me, multiplier: 1 }; w.hooks.onCanGainExperience[0](event); return event.multiplier; }), [1, 1.1]);
  assert.deepEqual(both("keen-eye", () => { const shot = { attacker: me, combatType: "ranged", distance: 7 }; w.hooks.onCombatAttackDistance[0](shot); return shot.distance; }), [7, 8]);
  luck = 0;
  assert.deepEqual(both("deep-quiver", () => ask("ranged:ammo-saving", { itemId: 6, amount: 1, saved: 0 }).saved), [0, 1]);
  assert.deepEqual(both("deep-quiver", () => ask("ranged:ammo-saving", { itemId: 5, amount: 1, saved: 0 }).saved), [0, 0]);
  assert.deepEqual(both("rune-well", () => ask("magic:rune-saving", { saved: false }).saved), [false, true]);
  assert.deepEqual(both("double-haul", () => { me.pack.clear(); ask("fishing:success", { itemId: 40, amount: 1 }); return me.pack.get(40) ?? 0; }), [0, 1]);
  // Loot twice: not from bosses, and not what somebody can only have one of.
  const drops = (npc) => ask("npc-drops:generated", { npc, drops: [{ itemId: 7 }, { itemId: 9 }] }).drops.map(({ itemId }) => itemId);
  assert.deepEqual(both("double-drop", () => drops(chicken)), [[7, 9], [7, 9, 7]]);
  assert.deepEqual(both("double-drop", () => drops(boss)), [[7, 9], [7, 9]]);
  // A boss hunter hits bosses harder, and only those.
  const hit = (target) => { let damage = 30; w.hooks.onCombatHitDamage[0]({ attacker: me, target, damage: { getDamage: () => damage, setDamage: (now) => { damage = now; } } }); return damage; };
  assert.deepEqual([both("boss-hunter", () => hit(boss)), both("boss-hunter", () => hit(chicken))], [[30, 33], [30, 30]]);
  // Saved from death once in 15 minutes.
  const dies = () => { const event = { player: me, preventDeath: false }; w.hooks.onPlayerBeforeDeath[0](event); return !event.preventDeath; };
  assert.deepEqual(both("not-today", dies), [true, false]);
  assert.equal(me.hp, 10);
  clock = 15 * 60_000 - 1; assert.equal(dies(), true);
  clock++; assert.equal(dies(), false);
});

test("what the game says is written down as what achievements count", () => {
  const w = world(), me = person(), told = [];
  Object.assign(w.core, { ItemDefinition: { forId: (id) => ({ getName: () => ({ 1: "Yew logs", 2: "Raw shark", 3: "Blood rune" })[id] }) }, Wilderness: { isIn: ({ wild }) => wild } });
  require("../relics/server/Watch.Relics.js").register(w.api, (player, kind, facts = {}, amount = 1) => told.push([kind, facts, amount]));
  const heard = (name, what) => { told.length = 0; w.api.emitCustomEvent(name, { player: me, ...what }); return JSON.parse(JSON.stringify(told)); };
  assert.deepEqual(heard("woodcutting:success", { itemId: 1 }), [["chop", { item: "Yew logs" }, 1]]);
  assert.deepEqual(heard("fishing:success", { itemId: 2, amount: 2 }), [["fish", { item: "Raw shark" }, 2]]);
  assert.deepEqual(heard("runecrafting:success", { runeId: 3, runeAmount: 20, bonusRunes: 5 }), [["runes", { item: "Blood rune" }, 25]]);
  assert.deepEqual(heard("prestige2010:killed", { boss: "Zulrah" }), [["boss", { name: "Zulrah" }, 1]]);
  assert.deepEqual(heard("relics2010:did", { kind: "floors", theme: "frozen", amount: undefined }), [["floors", { theme: "frozen" }, 1]]);
  told.length = 0;
  w.hooks.onNpcDeath[0]({ npc: { wild: true, getDefinition: () => ({ getName: () => "Lava dragon" }) }, killer: me });
  assert.deepEqual(told.map(([kind]) => kind), ["kill", "wildKills"]);
  // Something that happens to nobody counts for nobody.
  told.length = 0; w.api.emitCustomEvent("mining:success", { player: null, itemId: 1 }); assert.deepEqual(told, []);
});

test("the windows have every relic and every achievement, and a picked relic is kept", () => {
  const see = { points: 2000, chosen: {} }, tree = makeTree({ pick() {}, achievements() {} }, () => see), list = makeList({ relics() {} }, () => Progress.fresh());
  assert.notEqual(TREE, LIST);
  for (const { panel, words } of [{ panel: tree.panel, words: [...Tree.COLUMNS.map(({ points }) => points.toLocaleString("en-US"))] }, { panel: list.panel, words: ALL.map(({ name }) => name) }]) {
    const all = new Set(panel.widgets.map(({ text }) => text));
    for (const word of words) assert.ok(all.has(word), word);
  }
});

test("almost done is what somebody is closest to, once for each thing it counts", () => {
  const state = Progress.fresh();
  Progress.count(state, "kill", { npc: "Chicken" }, 40);
  const near = Progress.closest(state, 4);
  assert.deepEqual([near.length, near[0].name, near[0].now, near[0].need], [4, "Chicken run", 40, 50]);
  assert.equal(new Set(near.map(({ measure }) => measure)).size, 4);
  Progress.count(state, "kill", { npc: "Chicken" }, 10);
  assert.notEqual(Progress.closest(state, 1)[0].name, "Chicken run");
  for (const one of Progress.ACHIEVEMENTS) for (const deed of deeds(one)) Progress.count(state, ...deed);
  assert.deepEqual(Progress.closest(state, 4), []);
});

test("the journal's tab has the points, the relics picked and what is almost done", () => {
  const said = new Map(), shown = new Set(), packets = {
    sendString: (words, id) => said.set(id, words), sendInterfaceDisplayState: (id, hidden) => (hidden ? shown.delete(id) : shown.add(id)), isSubInterfaceOpen: (id) => id === SIDE,
  };
  const me = person({ getPacketSender: () => new Proxy(packets, { get: (all, name) => all[name] ?? (() => {}) }) });
  const state = Progress.fresh(), see = { points: 2195, chosen: { 0: "double-haul", 1: "light-feet", 2: "clue-master" }, state }, asked = [];
  Progress.count(state, "kill", { npc: "Chicken" }, 40);
  const side = makeSide({ icons: () => asked.push("icons"), perks: () => asked.push("perks"), relics: () => asked.push("relics"), achievements: (_, group) => asked.push(group) }, () => see);
  assert.equal(side.panel.isOpen(me), true);
  side.draw(me);
  const words = [...said.values()].map((line) => line.replace(/<[^>]+>/g, ""));
  for (const line of ["2,195 points", "805 to the next relic", "Chicken run", "40/50"]) assert.ok(words.includes(line), line);
  const small = side.panel.widgets.filter(({ uid, spriteId }) => shown.has(uid) && Object.values(SMALL).includes(spriteId)).map(({ spriteId }) => Object.keys(SMALL).find((name) => SMALL[name] === spriteId));
  assert.deepEqual(small.map((name) => name.split("-")[1]), ["got", "got", "got", "shut", "shut", "shut", "shut", "shut"]);
  // Nothing sticks out of the 184 by 233 the journal has. Bars that fill wait to the left of their own place, which cuts them off.
  for (const { rawX: x = 0, rawY: y = 0, rawWidth: width, rawHeight: height } of side.panel.widgets) assert.ok(y >= 0 && x + width <= 184 && y + height <= 233, `${x},${y} ${width}x${height}`);
  const row = side.panel.widgets.find(({ actions }) => actions?.[0] === "Show in the list");
  side.panel.presses.get(row.uid)(me);
  side.panel.presses.get(side.panel.widgets.find(({ actions }) => actions?.[0] === "Icons").uid)(me);
  side.panel.presses.get(side.panel.widgets.find(({ actions }) => actions?.[0] === "Weapon Perks").uid)(me);
  assert.deepEqual(asked, ["Monsters", "icons", "perks"]);
  see.points = 3000;
  side.draw(me);
  assert.ok([...said.values()].some((line) => line.includes("You can pick a relic!")));
});

test("picking takes points, swapping takes a Royal seal, and other files can ask who has what", () => {
  const w = world(), me = person(), other = person({ isPlayerBot: () => true });
  plugin.register(w.api);
  const has = (relic) => { const query = { player: me, relic, has: false }; w.api.emitCustomEvent("relics2010:has", query); return query.has; };
  for (const one of Progress.ACHIEVEMENTS.slice(0, 60)) for (const [kind, facts, amount] of deeds(one)) w.api.emitCustomEvent("relics2010:did", { player: me, kind, ...facts, amount });
  w.api.emitCustomEvent("relics2010:did", { player: other, kind: "level", skill: "Attack", amount: 99 });
  assert.deepEqual(other.attributes, {});
  const finished = [];
  w.api.onCustomEvent("relics2010:finished", ({ player, done }) => finished.push(player === me, done.length > 0));
  w.tasks[0].execute();
  assert.match(me.said[0], /You finished \d+ achievements/);
  assert.deepEqual(finished, [true, true]);
  assert.match(me.said[1], /pick a new relic/);
  assert.equal(has("light-feet"), false);
  plugin.pick(me, "light-feet");
  assert.equal(has("light-feet"), true);
  plugin.pick(me, "rune-well");
  assert.equal(has("light-feet"), true);
  assert.match(me.said.at(-1), /Royal seal/);
  me.pack.set(SEAL.item, 1);
  plugin.pick(me, "rune-well");
  assert.deepEqual([has("light-feet"), has("rune-well"), me.pack.get(SEAL.item)], [false, true, 0]);
  // Not one that is still shut, and the last can't be picked at all.
  const before = JSON.stringify(me.attributes["relics2010:chosen"]);
  plugin.pick(me, "golden-hands"); plugin.pick(me, "soul-steal"); plugin.pick(me, "nonsense");
  assert.equal(JSON.stringify(me.attributes["relics2010:chosen"]), before);
});

test("the trimmed cape holds one more relic, which works while it is worn", () => {
  const w = world(), worn = Array(14).fill(null), me = person({ getEquipment: () => ({ getItems: () => worn }) }), TRIMMED = 51_032, PLAIN = 51_027;
  let trimmed = false;
  plugin.register(w.api);
  w.api.onCustomEvent("completionist2010:has", (query) => { query.trimmed = trimmed; });
  const has = (relic) => { const query = { player: me, relic, has: false }; w.api.emitCustomEvent("relics2010:has", query); return query.has; }, wear = (id) => { worn[1] = id && { getId: () => id }; };
  me.attributes["relics2010:progress"] = { counts: {}, done: Progress.ACHIEVEMENTS.map(({ key }) => key) };
  me.attributes["relics2010:chosen"] = { 0: "double-haul", 1: "light-feet" };
  wear(TRIMMED);
  plugin.pickExtra(me, "fast-maker");
  assert.equal(has("fast-maker"), false, "before the quest is done");
  trimmed = true;
  plugin.pickExtra(me, "double-haul"); plugin.pickExtra(me, "soul-steal"); plugin.pickExtra(me, "nonsense");
  assert.equal(me.attributes["relics2010:extra"], undefined);
  plugin.pickExtra(me, "fast-maker");
  assert.deepEqual([has("fast-maker"), has("double-haul")], [true, true]);
  for (const id of [PLAIN, null]) { wear(id); assert.deepEqual([has("fast-maker"), has("double-haul")], [false, true]); }
  wear(TRIMMED);
  // The first is free, another takes a seal, and the same one can't be in the tree as well.
  plugin.pickExtra(me, "rune-well");
  assert.equal(has("rune-well"), false);
  me.pack.set(SEAL.item, 1);
  plugin.pick(me, "fast-maker");
  assert.deepEqual([me.attributes["relics2010:chosen"][0], me.pack.get(SEAL.item)], ["double-haul", 1]);
  plugin.pickExtra(me, "rune-well");
  assert.deepEqual([has("fast-maker"), has("rune-well"), me.pack.get(SEAL.item)], [false, true, 0]);
});

test("Ironmen have five achievements of their own hands in place of the five of a store", () => {
  const { FOR_IRON, ACHIEVEMENTS, as, left, fresh, count, pointsOf } = Progress, iron = ACHIEVEMENTS.map((one) => as(one, true)), others = ACHIEVEMENTS.map((one) => as(one, false));
  assert.equal(FOR_IRON.size, 5);
  for (const list of [iron, others]) for (const field of ["key", "name"]) assert.equal(new Set(list.map((one) => one[field])).size, 379, field);
  assert.equal(iron.reduce((sum, { points }) => sum + points, 0), others.reduce((sum, { points }) => sum + points, 0));
  for (const one of FOR_IRON.values()) assert.doesNotMatch(one.words, /store|sell|buy/i);
  // Each kind of player can do all of theirs, and none of the other's.
  for (const alone of [true, false]) {
    const state = fresh(), mine = alone ? iron : others, theirs = new Set((alone ? others : iron).map(({ key }) => key).filter((key) => !mine.some((one) => one.key === key)));
    for (const one of [...iron, ...others]) for (const deed of deeds(one)) count(state, ...deed, alone);
    assert.deepEqual(left(state, alone), []);
    assert.equal(state.done.length, 379);
    assert.ok(!state.done.some((key) => theirs.has(key)));
    assert.equal(pointsOf(state), 13_495);
  }
});

test("a clue scroll finishes every step for a Clue Master, and only for them", () => {
  const [[, edits], [, beginner]] = RELIC_EDITS, body = (all) => all[0][1].slice(0, all[0][1].indexOf("function read")).replace(/require\("[^"]*"\)/, "asked");
  const run = (all, args, make) => { const steps = []; const state = make(); const done = new Function("asked", "core", "stateOf", "advance", `${body(all)}; return finishAll;`)(() => run.has, {}, () => state.now, (...given) => { steps.push(given); return state.next(); })(...args); return [done, steps.length]; };
  const trail = () => { const one = { completed: 1, length: 5 }; return { get now() { return one.completed < one.length ? { ...one, state: one } : null; }, next() { one.completed++; return true; } }; };
  run.has = true;
  assert.deepEqual(run(edits, [{}, 3], trail), [true, 4]);
  run.has = false;
  assert.deepEqual(run(edits, [{}, 3], trail), [false, 0]);
  const short = () => { const one = { completed: 0, length: 3 }; return { get now() { return one; }, next() { one.completed++; return true; } }; };
  run.has = true;
  assert.deepEqual(run(beginner, [{}, {}, 3], short), [true, 3]);
});
