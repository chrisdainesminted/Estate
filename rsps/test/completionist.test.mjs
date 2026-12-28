import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readModel, writeModel } from "../cache/model.mjs";
import { cavePieces, makeCave } from "../completionist/cave.mjs";
import { courtPieces, makeCourt, wisp } from "../completionist/court.mjs";
import { CAPES, CAPE_MODELS, rested, worn } from "../completionist/cape.mjs";
import { RUNE_MODELS } from "../completionist/runes.mjs";
import { ITEMS } from "../prestige/items.mjs";

const require = createRequire(import.meta.url);
// In the game all of our folders lie side by side, without the `server` they have here.
const Module = require("node:module"), usual = Module._load;
const FLAGS = { FLAG_OP1: 2, TYPE_LAYER: 0, TYPE_RECTANGLE: 3, TYPE_TEXT: 4, TYPE_GRAPHIC: 5, TYPE_MODEL: 6 };
Module._load = function load(name, ...rest) {
  if (name.endsWith("interface/widgetGroup")) return { ...FLAGS, createWidgetGroup(id) { const widgets = [], uid = (one) => (id << 16) | one; return { widgets, uid, add: (one, parentUid, more) => { widgets.push({ uid: uid(one), parentUid, ...more }); return uid(one); } }; } };
  const [, folder, file] = name.match(/^\.\.\/(prestige|dungeoneering|teleports|home|modes|completionist)\/([^/]+)$/) ?? [];
  return usual.call(this, folder ? new URL(`../${folder}/server/${file}`, import.meta.url).pathname : name, ...rest);
};
const Rules = require("../completionist/server/Rules.Completionist.js"), Place = require("../completionist/server/Place.Completionist.js");
const Mirrors = require("../completionist/server/Mirrors.Completionist.js"), Folk = require("../completionist/server/Folk.Completionist.js");
const Area = require("../completionist/server/Area.Completionist.js");
const { lookOf, other } = require("../completionist/server/Shadow.Completionist.js");
const Islands = require("../home/server/Islands.Home.js"), { PRESTIGE } = require("../modes/server/Choices.Modes.js"), Souls = require("../prestige/server/Souls.Prestige.js");
const { STAGES, SOULS } = Rules, ALL = ["life", "blood", "light"];
const CAPE = "completionist2010:cape", STORY = "completionist2010:quest";

test("there are five colours, plain and trimmed, and a cape says which it is", () => {
  assert.equal(Rules.COLOURS.length, 5);
  assert.equal(new Set(Rules.COLOURS.flatMap(({ plain, trimmed }) => [plain, trimmed])).size, 10);
  Rules.COLOURS.forEach(({ plain, trimmed }, colour) => {
    assert.deepEqual([Rules.capeFrom(plain), Rules.capeFrom(trimmed)], [{ colour, trimmed: false }, { colour, trimmed: true }]);
    assert.deepEqual([Rules.itemOf(colour, false), Rules.itemOf(colour, true)], [plain, trimmed]);
    assert.deepEqual([Rules.isTrimmed(plain), Rules.isTrimmed(trimmed)], [false, true]);
  });
  assert.deepEqual([Rules.capeFrom(4151), Rules.isTrimmed(undefined), Rules.itemOf(undefined, true)], [undefined, false, undefined]);
  assert.deepEqual(CAPES.map(({ id }) => id).sort(), Rules.COLOURS.flatMap(({ plain, trimmed }) => [plain, trimmed]).sort());
  assert.equal(CAPE_MODELS.length, 3);
});

test("the capes, runes and the lantern are items of ours that nobody can trade", () => {
  for (const id of [...CAPES.map((cape) => cape.id), ...Rules.RUNES.map(({ item }) => item), Rules.LANTERN.item]) {
    const item = ITEMS.find((one) => one.id === id);
    assert.ok(item, `${id}`);
    assert.deepEqual([item.objType.isTradable, item.itemDef.tradeable], [false, false], `${id}`);
  }
  assert.equal(new Set(ITEMS.map(({ id }) => id)).size, ITEMS.length);
  assert.equal(RUNE_MODELS.length, 3);
});

test("the cape moves with the back and never with an arm", () => {
  const { points, faces } = worn({ points: [9, 17, 0].map((group) => ({ at: [0, 0, 0], group })), faces: [{ clear: 0 }, { clear: 255 }] });
  assert.deepEqual(points.map(({ group }) => group), [8, 16, 0], "17 is the right forearm's in this game");
  assert.equal(faces.length, 1);
});

test("the collar rests on the shoulders, and the hem stays where it was", () => {
  const { points } = rested({ points: [[20, -20, 30], [20, -180, 14], [10, -170, -2]].map((at) => ({ at })) }, 3);
  assert.deepEqual(points.map(({ at }) => at), [[20, -20, 30], [20, -177, 6], [8, -166, -10]]);
});

test("the cape takes all three prestiges, every achievement and a relic a column", () => {
  const all = { prestige: 3, done: 379, all: 379, picked: 8, columns: 8 };
  assert.equal(Rules.isComplete(all), true);
  for (const less of [{ prestige: 2 }, { done: 378 }, { picked: 7 }]) assert.equal(Rules.isComplete({ ...all, ...less }), false);
});

test("three keepers in any order open the cave, and three pedestals wake who waits there", () => {
  const states = (one) => Rules.steps(one).map(([, , state]) => state);
  let quest = Rules.start();
  assert.deepEqual(states(null), ["later", "later", "later", "later"]);
  assert.deepEqual(states(quest), ["now", "later", "later", "later"]);
  quest = Rules.find(Rules.find(quest, "light"), "life");
  assert.deepEqual([quest.stage, Rules.toBring(quest).map(({ key }) => key).sort()], [STAGES.KEEPERS, ["life", "light"]]);
  assert.equal(Rules.find(quest, "life"), quest, "the same one twice");
  assert.equal(Rules.find(null, "life"), null);
  quest = Rules.find(quest, "blood");
  assert.equal(quest.stage, STAGES.CAVE);
  assert.deepEqual(states(quest), ["done", "now", "later", "later"]);
  quest = Rules.place(Rules.place(quest, "blood"), "life");
  assert.deepEqual([quest.stage, Rules.toBring(quest).map(({ key }) => key)], [STAGES.CAVE, ["light"]]);
  quest = Rules.place(quest, "light");
  assert.deepEqual([quest.stage, Rules.toBring(quest)], [STAGES.SHADOW, []]);
  assert.deepEqual(states(quest), ["done", "done", "now", "later"]);
  assert.deepEqual(states({ ...quest, stage: STAGES.SOULS }), ["done", "done", "done", "now"]);
  assert.deepEqual(states({ ...quest, stage: STAGES.DONE }), ["done", "done", "done", "done"]);
});

test("a pedestal offers all three true sayings and a false one, and each keeper teaches their own", () => {
  const words = Rules.RUNES.map((rune) => rune.words);
  assert.equal(new Set(words).size, 3);
  for (let i = 0; i < 40; i++) {
    const four = Rules.sayings();
    assert.equal(new Set(four).size, 4);
    assert.ok(words.every((one) => four.includes(one)));
  }
  for (const rune of Rules.RUNES) assert.ok(Folk.lesson(rune).flat().some((line) => line.includes(rune.words)) && Folk.lesson(rune).flat().some((line) => line.toLowerCase().includes(rune.means.toLowerCase())));
});

test("the mirrors can lead the light home in every round, and never do so before one turns them", () => {
  const { MIRRORS, START, ROUNDS, shine } = Mirrors, all = 2 ** MIRRORS.length, turned = (number) => MIRRORS.map((_, i) => Boolean(number >> i & 1));
  assert.equal(START.length, MIRRORS.length);
  assert.equal(shine(ROUNDS[0], MIRRORS, START).solved, false);
  const solutions = ROUNDS.map((round) => Array.from({ length: all }, (_, i) => i).filter((i) => shine(round, MIRRORS, turned(i)).solved));
  for (const some of solutions) assert.ok(some.length > 0);
  // What solves one round never solves the next, so nobody gets a seal for nothing.
  for (let i = 0; i + 1 < solutions.length; i++) assert.equal(solutions[i].some((one) => solutions[i + 1].includes(one)), false, `${i}`);
});

test("in the sun court one can walk from the steps to every mirror and the tomb", () => {
  const { walkable } = makeCourt((name) => name), { COURT } = Place, key = (x, y) => x * 64 + y, things = new Set(Mirrors.MIRRORS.map((at) => key(...Place.inCourt(at))));
  const [tx, ty] = Place.inCourt(Mirrors.TOMB);
  for (let x = tx; x < tx + 3; x++) for (let y = ty - 1; y <= ty + 1; y++) things.add(key(x, y));
  for (const { from, crystals } of Mirrors.ROUNDS) for (const at of [from, ...crystals]) things.add(key(...Place.inCourt(at)));
  const reached = new Set(), queue = [COURT.arrival], open = (x, y) => walkable(x, y) && !things.has(key(x, y));
  assert.ok(open(...COURT.arrival));
  for (const [x, y] of queue) for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (open(a, b) && !reached.has(key(a, b))) { reached.add(key(a, b)); queue.push([a, b]); }
  const beside = ([x, y]) => [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([a, b]) => reached.has(key(a, b)));
  for (const at of Mirrors.MIRRORS) assert.ok(beside(Place.inCourt(at)), `${at}`);
  for (const at of reached) assert.ok(at >> 6 > 0 && at >> 6 < 63 && (at & 63) > 0 && (at & 63) < 63);
});

test("the lid at home is the one the cave knows, and its numbers are free", () => {
  assert.equal(Place.LID, Islands.HATCH.id);
  const ours = [Place.STEPS, Place.SLEEPING, Place.SPRING, Place.MIRROR, Place.TURNED, Place.DARK, Place.BRIGHT, Place.BEAM, Place.BEAM_NORTH, Place.SUN, ...[0, 1, 2, 3].map(Place.tomb), ...Place.HOLDERS.flatMap((_, i) => [Place.holder(i), Place.lit(i)])], home = new Set(Islands.USABLE.map(({ id }) => id));
  assert.equal(new Set(ours).size, ours.length);
  for (const id of ours) assert.ok(!home.has(id) && id < 65_536, `${id}`);
});

test("in the cave one can walk from the steps to the spring, and all around it", () => {
  const { walkable, tiles } = makeCave((name) => name), reached = new Set(), key = (x, y) => x * 64 + y, half = (Place.SPRING_SIZE - 1) / 2;
  const things = new Set(Place.HOLDERS.map(([x, y]) => key(x, y)));
  for (let x = -half; x <= half; x++) for (let y = -half; y <= half; y++) things.add(key(Place.MIDDLE[0] + x, Place.MIDDLE[1] + y));
  const open = (x, y) => walkable(x, y) && !things.has(key(x, y)), queue = [Place.ARRIVAL];
  assert.ok(open(...Place.ARRIVAL) && open(...Place.FRONT));
  for (const [x, y] of queue) for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (open(a, b) && !reached.has(key(a, b))) { reached.add(key(a, b)); queue.push([a, b]); }
  const beside = ([x, y], far = 1) => [[x - far, y], [x + far, y], [x, y - far], [x, y + far]].filter(([a, b]) => reached.has(key(a, b))).length;
  assert.ok(reached.has(key(...Place.FRONT)));
  assert.equal(beside(Place.MIDDLE, half + 1), 4);
  for (const holder of Place.HOLDERS) assert.ok(beside(holder) > 0, `${holder}`);
  // Nobody gets out through the walls: the edge of the map is never reached, and what can't be walked on is shut.
  for (const at of reached) assert.ok(at >> 6 > 0 && at >> 6 < 63 && (at & 63) > 0 && (at & 63) < 63);
  for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) assert.equal(Boolean(tiles[key(x, y)].flags & 1), !walkable(x, y));
});

test("every piece of the cave and the court comes back from the game's own format as it went in", () => {
  for (const [name, piece] of [...Object.entries(cavePieces()), ...Object.entries(courtPieces()), ["wisp", wisp([20, 7, 84])]]) {
    const back = readModel(writeModel(piece));
    assert.deepEqual([back.points.length, back.faces.length], [piece.points.length, piece.faces.length], name);
    for (const face of piece.faces) for (const corner of face.corners) assert.ok(corner >= 0 && corner < piece.points.length, name);
  }
});

test("a shadow looks like somebody and what they wear, and fights in another style too", () => {
  const kits = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((id) => [id, { modelIds: [100 + id] }]));
  const items = { 10: { wearPos: 0, wearPos2: 8, wearPos3: 11, maleModel: 500, maleModel1: -1, maleModel2: -1, femaleModel: 600, femaleModel1: 601, femaleModel2: -1, recolorFrom: [1, 2], recolorTo: [3, 4] }, 20: { wearPos: 3, wearPos2: -1, wearPos3: -1, maleModel: 1510002, femaleModel: 1510003, recolorFrom: [2], recolorTo: [9] } };
  const look = (sex) => lookOf([sex, 1, 2, 3, 4, 5, 6, 7], [10, -1, 20], (id) => items[id], (id) => kits[id]);
  // The helmet hides hair (1) and beard (7); the staff's own shape has too high a number, so its twin in the game's files stands in.
  assert.deepEqual(look(0).models, [102, 103, 104, 105, 106, 500, 65403]);
  assert.deepEqual(look(1).models, [102, 103, 104, 105, 106, 600, 601, 65404]);
  assert.deepEqual(look(0).recolours, [{ from: 1, to: 3 }, { from: 2, to: 4 }]);
  assert.deepEqual(["melee", "ranged", "magic"].map(other), ["magic", "magic", "ranged"]);
});

// ---- a game that is just enough of one ----
function world() {
  const on = {}, hooks = {}, asked = [], news = [];
  class Item { constructor(id, amount = 1) { Object.assign(this, { id, amount, meta: {} }); } getId() { return this.id; } setId(id) { this.id = id; } getAmount() { return this.amount; } getDefinition() { return { getName: () => `Item ${this.id}` }; } getMetaValue(key) { return this.meta[key]; } setMetaValue(key, value) { this.meta[key] = value; } }
  const core = { Item, Graphic: class {}, Animation: class {}, GraphicHeight: {}, Flag: {}, PlayerRights: {}, World: { sendMessage: (line) => news.push(line) }, CustomInterfaceRegistry: {}, NpcDefinition: { forId: () => ({}) }, CombatMethod: class {}, CombatType: {}, TemplatedInstanceArea: class {} };
  const api = new Proxy({ core,
    onCustomEvent: (name, act) => { (on[name] ??= []).push(act); }, emitCustomEvent: (name, what) => { for (const act of on[name] ?? []) act(what); return what; },
    sendMultiChatboxPrompt: (player, title, ...options) => { asked.push(title); if (player.choose) player.choose(options); else options[1](); },
  }, { get: (target, name) => target[name] ?? ((...args) => { (hooks[name] ??= []).push(args); }) });
  return { api, on, hooks, core, asked, news };
}
function person(core, at) {
  const place = (size) => {
    const items = Array.from({ length: size }, () => null), own = {
      getItems: () => items, contains: (id) => items.some((item) => item?.getId() === id), getFreeSlots: () => items.filter((item) => !item).length, refreshItems() {},
      addItem: (item) => { items[items.indexOf(null)] = item; }, add: (item) => own.addItem(item), deleteNumber: (id) => { const i = items.findIndex((item) => item?.getId() === id); if (i >= 0) items[i] = null; },
    };
    return own;
  };
  const attributes = {}, said = [], pack = place(28), worn = place(14), bank = place(10), dull = new Proxy({}, { get: () => () => -1 });
  const who = { said, pack, worn, bank, at, area: null, getAttribute: (key) => attributes[key], setAttribute: (key, value) => { attributes[key] = value; }, sendMessage: (line) => said.push(line), getInventory: () => pack, getEquipment: () => worn, getBanks: () => [bank], getBank: () => bank,
    getLocation: () => ({ getX: () => who.at[0], getY: () => who.at[1], getZ: () => 0 }), getPrivateArea: () => who.area, getUpdateFlag: () => dull, getPacketSender: () => dull, performGraphic() {}, performAnimation() {}, getDisplayName: () => "Somebody", isPlayer: () => true, getInterfaceId: () => -1, isRegistered: () => true, busy: () => false };
  return who;
}
/** The plugin with its own window in the way of nothing: what its buttons do is called straight. */
function play(standing = { done: 379, all: 379, picked: 8, columns: 8 }) {
  const Window = require("../completionist/server/Window.Completionist.js"), make = Window.make, path = require.resolve("../completionist/server/Completionist.plugin.js"), w = world();
  let given;
  Window.make = (one) => { given = one; return { panel: { register() {} }, open() {} }; };
  require("../dungeoneering/server/Common.Dungeoneering.js").init(w.api);
  delete require.cache[path];
  try { require(path).register(w.api); } finally { Window.make = make; }
  w.api.onCustomEvent("relics2010:standing", (query) => Object.assign(query, standing));
  return { ...w, ...given.press, see: given.see, me: person(w.core, Islands.world(Islands.KING)) };
}

test("King Roald gives the cape once all is done, only near him, and replaces a lost one", () => {
  const early = play({ done: 378, all: 379, picked: 8, columns: 8 });
  early.me.setAttribute(PRESTIGE, 3);
  early.main(early.me);
  assert.equal(early.me.getAttribute(CAPE), undefined);
  const { me, main, colour, see, news } = play();
  main(me);
  assert.equal(me.getAttribute(CAPE), undefined, "without the prestiges");
  me.setAttribute(PRESTIGE, 3);
  const king = me.at;
  me.at = [king[0] + 30, king[1]];
  main(me);
  assert.equal(me.getAttribute(CAPE), undefined, "far away");
  me.at = king;
  colour(me, 2);
  main(me);
  assert.deepEqual([me.getAttribute(CAPE), me.pack.getItems()[0].getId(), news.length], [{ colour: 2, trimmed: false }, 51028, 1]);
  main(me);
  assert.equal(me.pack.getFreeSlots(), 27, "a second one");
  // Another colour is on every cape at once, wherever it is.
  colour(me, 4);
  assert.equal(me.pack.getItems()[0].getId(), 51030);
  me.pack.deleteNumber(51030);
  assert.equal(see(me).main, "Replace my cape");
  main(me);
  assert.deepEqual([me.pack.getItems()[0].getId(), news.length], [51030, 1]);
});

test("the king tells the tale once, gives the lantern, and gives back what is lost", () => {
  const { me, second, see } = play(), was = Folk.talk;
  Folk.talk = (player, npc, name, lines, then) => then();
  try {
    second(me);
    assert.equal(me.getAttribute(STORY), undefined, "without the cape");
    me.setAttribute(CAPE, { colour: 0, trimmed: false });
    second(me);
  } finally { Folk.talk = was; }
  assert.deepEqual([me.getAttribute(STORY).stage, me.pack.getItems()[0].getId()], [STAGES.KEEPERS, Rules.LANTERN.item]);
  second(me);
  assert.equal(me.pack.getFreeSlots(), 27, "a second lantern");
  me.setAttribute(STORY, Rules.find(me.getAttribute(STORY), "blood"));
  assert.equal(see(me).second, "I lost something");
  second(me);
  assert.ok(me.pack.contains(51037));
});

test("only a rune's own words wake it, once, and a wrong word hurts", () => {
  const { me, hooks, core } = play(), Cave = require("../completionist/server/Cave.Completionist.js"), Scenes = require("../completionist/server/Scenes.Completionist.js"), Shadow = require("../completionist/server/Shadow.Completionist.js"), Common = require("../dungeoneering/server/Common.Dungeoneering.js");
  const was = [Cave.caveOf, Scenes.lighting, Scenes.reveal, Shadow.fire, Common.later, Common.hurt], area = { figure: { do() {}, npc: { forceChat() {} } } }, seen = [];
  let answer = "";
  const [click] = hooks.onBeforeObjectInteraction[0], cast = (i, words) => { answer = words; click({ player: me, object: { getId: () => Place.holder(i) } }); };
  me.setAttribute(STORY, ALL.reduce(Rules.find, Rules.start()));
  me.forceChat = (words) => seen.push(words);
  for (const { item } of Rules.RUNES) me.pack.add(new core.Item(item));
  me.area = Object.assign(Object.create(Area.base().prototype), area);
  me.choose = (options) => options[options.indexOf(answer) + 1]();
  Object.assign(Cave, { caveOf: () => me.area });
  Object.assign(Scenes, { lighting: (player, _, i, last, then) => { seen.push(`lit ${i}`); then(); }, reveal: () => seen.push("reveal") });
  Shadow.fire = () => {};
  Object.assign(Common, { later: (_, act) => act(), hurt: () => seen.push("ouch") });
  try {
    cast(0, Rules.RUNES[1].words);
    assert.deepEqual([seen, me.getAttribute(STORY).placed, me.pack.contains(51036)], [[Rules.RUNES[1].words, "ouch"], [], true]);
    Rules.RUNES.forEach(({ words }, i) => cast(i, words));
    cast(0, Rules.RUNES[0].words);
  } finally { [Cave.caveOf, Scenes.lighting, Scenes.reveal, Shadow.fire, Common.later, Common.hurt] = was; }
  assert.deepEqual(seen.slice(2), [Rules.RUNES[0].words, "lit 0", Rules.RUNES[1].words, "lit 1", Rules.RUNES[2].words, "lit 2", "reveal"]);
  assert.deepEqual([me.getAttribute(STORY).stage, me.pack.getFreeSlots()], [STAGES.SHADOW, 28]);
});

test("the spring takes 10,000 souls of one weapon, then the cape, and is done", () => {
  const { me, hooks, asked, news, core, api } = play(), Cave = require("../completionist/server/Cave.Completionist.js"), Scenes = require("../completionist/server/Scenes.Completionist.js"), was = [Cave.caveOf, Scenes.giving, Scenes.dipping];
  const [click] = hooks.onBeforeObjectInteraction[0], touch = () => { const event = { player: me, object: { getId: () => Place.SPRING } }; click(event); return event.handled; };
  me.setAttribute(CAPE, { colour: 3, trimmed: false });
  me.setAttribute(STORY, { stage: STAGES.SOULS, found: ALL, placed: ALL });
  me.worn.getItems()[1] = new core.Item(51029);
  const weapon = new core.Item(51005), souls = (n) => weapon.setMetaValue(Souls.SOULS, Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`m${i}`, i ? 500 : n])));
  me.worn.getItems()[3] = weapon;
  assert.equal(touch(), undefined, "outside the cave");
  me.area = Object.create(Area.base().prototype);
  Cave.caveOf = () => me.area;
  Object.assign(Scenes, { giving: (player, area, then) => then(player), dipping: (player, area, trim, then) => { trim(player); then(player); } });
  try {
    souls(499);
    touch();
    assert.deepEqual([asked.length, me.getAttribute(STORY).stage], [0, STAGES.SOULS]);
    souls(500);
    assert.equal(Souls.soulsOf(weapon), SOULS);
    touch();
    assert.deepEqual([me.getAttribute(CAPE).trimmed, me.getAttribute(STORY).stage, Souls.soulsOf(weapon)], [false, STAGES.DIP, 0]);
    me.worn.getItems()[1] = null;
    touch();
    assert.equal(me.getAttribute(CAPE).trimmed, false, "without the cape");
    me.worn.getItems()[1] = new core.Item(51029);
    touch();
  } finally { [Cave.caveOf, Scenes.giving, Scenes.dipping] = was; }
  assert.deepEqual([me.getAttribute(CAPE), me.getAttribute(STORY).stage, me.worn.getItems()[1].getId(), news.length], [{ colour: 3, trimmed: true }, STAGES.DONE, 51034, 1]);
  assert.deepEqual(api.emitCustomEvent("completionist2010:has", { player: me }), { player: me, has: true, trimmed: true });
  // It saves shots like the assembler, but only while it is worn.
  assert.equal(api.emitCustomEvent("skillcape:ammo-recovery", { player: me, recovery: null }).recovery, 80);
  me.worn.getItems()[1] = null;
  assert.equal(api.emitCustomEvent("skillcape:ammo-recovery", { player: me, recovery: null }).recovery, null);
});
