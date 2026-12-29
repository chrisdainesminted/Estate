import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(import.meta.url);
// In the game all of our folders lie side by side, without the `server` they have here.
const Module = require("node:module"), usual = Module._load;
const widgetGroup = { FLAG_OP1: 2, TYPE_LAYER: 0, TYPE_RECTANGLE: 3, TYPE_TEXT: 4, TYPE_GRAPHIC: 5, TYPE_MODEL: 6, createWidgetGroup(id) {
  const widgets = [], uid = (one) => (id << 16) | one;
  return { widgets, uid, add: (one, parentUid, more) => { widgets.push({ uid: uid(one), parentUid, ...more }); return uid(one); } };
} };
const ticking = [];
Module._load = function load(name, ...rest) {
  if (name.endsWith("interface/widgetGroup")) return widgetGroup;
  if (name.endsWith("interface/data/kill-log.json")) return { boss: { rows: [] } };
  if (name.endsWith("Assets.CacheEditor.cjs")) return { customModIcons: () => [{ frame: 100, crown: true }] };
  if (name === "../teleports/MagicTeleports.plugin") return { lists: [] };
  if (name === "../dungeoneering/Common.Dungeoneering") return { everyTick: (act) => ticking.push(act) };
  const [, folder, file] = name.match(/^(?:\.\.|.*\/(?:relics|icons))\/(prestige|dungeoneering|teleports|home|modes|relics)\/([^/]+)$/) ?? [];
  return usual.call(this, folder ? new URL(`../${folder}/server/${file}`, import.meta.url).pathname : name, ...rest);
};
const { ICONS, BY_KEY, stepOf, shownOf, frameOf, largeOf, isOurs } = require("../icons/server/List.Icons.js"), { ROWS } = require("../icons/server/Pictures.Icons.js");
const { PAGE } = require("../icons/server/Window.Icons.js"), plugin = require("../icons/server/Icons.plugin.js");
const { PRESTIGE } = require("../modes/server/Choices.Modes.js");
const veteran = BY_KEY.get("veteran"), HELMET = 2;

test("the wings are silver at 1,000 hours and gold at 2,500, and nothing before", () => {
  assert.deepEqual([0, 999.9, 1000, 2499, 2500, 9000].map((hours) => stepOf(veteran, { veteran: hours })), [0, 0, 1, 1, 2, 2]);
  assert.deepEqual(veteran.steps.map(({ name }) => name), ["Silver", "Gold"]);
});

test("before somebody chooses, their prestige shows; after that only what they chose and have", () => {
  const key = (...args) => shownOf(...args)?.key ?? null;
  assert.equal(key(undefined, { veteran: 5000, prestige: 0 }), null);
  assert.equal(key(undefined, { veteran: 5000, prestige: 2 }), "prestige");
  assert.equal(key("veteran", { veteran: 5000, prestige: 2 }), "veteran");
  assert.equal(key("veteran", { veteran: 10, prestige: 2 }), null);
  assert.equal(key("none", { veteran: 5000, prestige: 2 }), null);
});

test("every icon has its pictures, each with a number of its own that the game can send", () => {
  const frames = ROWS.map(({ frame }) => frame);
  assert.equal(new Set(frames).size, frames.length);
  const wanted = [...new Set(ICONS.flatMap((icon) => Object.keys(icon.rates ?? { all: 1 }).flatMap((rate) => [...icon.steps.map((_, i) => frameOf(icon, i + 1, rate)), ...Array.from({ length: icon.steps.length + 1 }, (_, i) => largeOf(icon, i, rate))])))];
  assert.deepEqual([...frames].sort(), wanted.sort());
  for (const { frame, width, height, rgba, shape, picture } of ROWS) {
    assert.ok(frame <= 255 && width <= 32 && height <= 32, `${frame}`);
    if (rgba) assert.equal(Buffer.from(rgba, "base64").length, width * height * 4);
    // Every line of a drawn one stays inside its picture.
    for (const [x, y] of (shape ?? []).flatMap(({ points }) => points)) assert.ok(x >= 0 && y >= 0 && x <= width && y <= height, `${frame}: ${x},${y}`);
    if (picture) assert.ok(existsSync(new URL(`../icons/art/${picture.split("/").at(-1)}`, import.meta.url)), picture);
    assert.ok(rgba || picture || shape.length);
  }
  assert.ok(isOurs(203) && isOurs(200) && isOurs(226) && !isOurs(227) && !isOurs(HELMET) && !isOurs(210));
  // Before a name they stand no higher than a line of the chat.
  for (const { height } of ROWS.filter(({ frame }) => isOurs(frame))) assert.ok(height <= 14);
});

/** The plugin in a game of our own making, with one player who has been online for `hours`. */
function world({ rate = "easy", bosses = 0, done = 0, hours = 0, prestige = 0, icons = [] } = {}) {
  const heard = new Map(), pressed = new Map(), had = new Map([[PRESTIGE, prestige], ["modes2010:rate", rate]]), said = new Map(), shown = new Set(), told = [], sent = [], mounted = [];
  const on = (name) => (act) => heard.set(name, [...(heard.get(name) ?? []), act]);
  const me = {
    hours, bosses, done, icons, isPlayer: () => true, isRegistered: () => true, getDisplayName: () => "hero", getAttribute: (key) => had.get(key), setAttribute: (key, value) => had.set(key, value),
    getChatIcons: () => me.icons, setChatIcons: (all) => { me.icons = [...all]; }, sendMessage: (line) => told.push(line), getSession: () => ({ sendClientPacket: (packet) => sent.push(packet) }),
    getPacketSender: () => new Proxy({
      sendString: (words, id) => said.set(id, words), sendInterfaceDisplayState: (id, hidden) => (hidden ? shown.delete(id) : shown.add(id)), isSubInterfaceOpen: (id) => mounted.at(-1) === id,
      sendContentData: (_, [{ rows }]) => { me.pictures = rows; },
    }, { get: (all, name) => all[name] ?? (() => {}) }),
  };
  const api = {
    core: { encodePluginMessage: (channel, data) => ({ channel, data }), PlayerRanks: { all: () => [] }, World: { getPlayers: () => [null, me] } },
    persistAttribute() {}, registerCustomInterface: ({ widgets }) => { api.widgets = widgets; }, onInterfaceActionButton: (id, act) => pressed.set(id, act), onPlayerLogin: on("login"),
    onCustomEvent: (name, act) => on(name)(act),
    emitCustomEvent(name, event) {
      if (name === "account:play-time") event.milliseconds = me.hours * 3_600_000;
      if (name === "relics2010:standing") Object.assign(event, { bosses: me.bosses, done: me.done });
      if (name === "side-journal:mount") { mounted.push(event.groupId); api.emitCustomEvent("side-journal:mounted", event); }
      for (const act of heard.get(name) ?? []) act(event);
    },
  };
  ticking.length = 0;
  plugin.register(api);
  const click = (action) => pressed.get(api.widgets.find(({ actions }) => actions?.[0]?.replace(/<[^>]+>/g, "") === action).uid)({ player: me });
  const words = () => [...said.values()].map((line) => line.replace(/<col[^>]*>|<\/col>/g, ""));
  return { api, me, told, sent, mounted, click, words, login: async () => { for (const act of heard.get("login")) act({ player: me }); await null; }, wait: (ticks) => { for (let i = 0; i < ticks; i++) for (const act of ticking) act(); } };
}

test("a helmet always shows, and the chosen icon comes after it", async () => {
  const { api, me, sent, click, words, login } = world({ hours: 1200, prestige: 1, icons: [HELMET] });
  await login();
  assert.ok(me.pictures.some(({ crown }) => crown) && me.pictures.length === ROWS.length + 1);
  assert.deepEqual(me.icons, [HELMET, 200]);
  api.emitCustomEvent("icons2010:open", { player: me });
  click("Choose Veteran");
  assert.deepEqual(me.icons, [HELMET, 203]);
  assert.deepEqual(sent.at(-1), { channel: "account:chat-icons", data: { chatIcons: [HELMET, 203] } });
  for (const line of ["Veteran", "Silver", "1,200 / 2,500", "<img=2><img=203>hero: hello!"]) assert.ok(words().includes(line), line);
  click("No icon");
  assert.deepEqual(me.icons, [HELMET]);
  assert.ok(words().includes("<img=2>hero: hello!"));
  await login();
  assert.deepEqual(me.icons, [HELMET]);
});

test("a title stands after the name, in its own colour, and one press switches it off", async () => {
  const { api, me, click, words, login } = world({ hours: 1200, prestige: 1, icons: [HELMET] }), title = { name: "Sunbreaker", colour: "8a5a00", kills: 100, done: 100, has: true, shows: true };
  api.onCustomEvent("worldboss2010:title", (query) => Object.assign(query, title));
  api.onCustomEvent("worldboss2010:switch-title", ({ player }) => { title.shows = !title.shows; });
  await login();
  assert.deepEqual(me.icons, [HELMET, 200]);
  api.emitCustomEvent("icons2010:open", { player: me });
  assert.ok(words().includes("Title on"));
  assert.ok(words().includes("<img=2><img=200>hero the Sunbreaker: hello!"));
  click("Title");
  await null;
  assert.ok(words().includes("<img=2><img=200>hero: hello!"));
  assert.ok(words().includes("Title off"));
  Object.assign(title, { done: 12, has: false, shows: false });
  api.emitCustomEvent("icons2010:open", { player: me });
  assert.ok(words().includes("Title 12/100"));
});

test("an icon nobody has earned yet only tells how far they are", async () => {
  const { api, me, click, words, login, mounted } = world({ hours: 412.7, prestige: 2 });
  await login();
  api.emitCustomEvent("icons2010:open", { player: me });
  assert.deepEqual(mounted, [PAGE]);
  click("Choose Veteran");
  assert.deepEqual(me.icons, [201]);
  for (const line of ["Not yet", "412 / 1,000"]) assert.ok(words().includes(line), line);
});

test("playing on brings the wings, says so once, and turns them to gold by itself", async () => {
  const { me, told, click, api, login, wait } = world({ hours: 999.99 });
  await login();
  wait(50);
  assert.equal(told.length, 0);
  me.hours = 1000;
  wait(100);
  assert.equal(told.length, 1);
  assert.match(told[0], /1,000 hours.*silver wings/);
  api.emitCustomEvent("icons2010:open", { player: me });
  click("Choose Veteran");
  me.hours = 2500;
  wait(100);
  assert.equal(told.length, 2);
  assert.match(told[1], /2,500 hours.*gold wings are yours\.$/);
  assert.deepEqual(me.icons, [204]);
});

test("5,000 bosses and all achievements each bring an icon, told once", async () => {
  const { me, told, click, api, login, wait, words } = world({ bosses: 4999, done: 378 });
  await login();
  wait(50);
  api.emitCustomEvent("icons2010:open", { player: me });
  click("Choose Boss Slayer");
  assert.deepEqual([told.length, me.icons], [0, []]);
  for (const line of ["Boss Slayer", "Not yet", "4,999 / 5,000"]) assert.ok(words().includes(line), line);
  Object.assign(me, { bosses: 5000, done: 379 });
  wait(100);
  assert.equal(told.length, 2);
  assert.match(told[0], /killed 5,000 bosses!.*choose it in your journal/);
  assert.match(told[1], /all 379 achievements!/);
  click("Choose Boss Slayer");
  assert.deepEqual(me.icons, [205]);
  click("Choose Achiever");
  assert.deepEqual(me.icons, [206]);
  await login();
  assert.deepEqual(me.icons, [206]);
});

test("the prestige's gem goes with the XP rate, and changes along with it", async () => {
  const { me, api, login, words } = world({ prestige: 2, rate: "hard" });
  await login();
  assert.deepEqual(me.icons, [225]);
  api.emitCustomEvent("icons2010:open", { player: me });
  assert.ok(words().includes("<img=231>"));
  me.setAttribute("modes2010:rate", "normal");
  api.emitCustomEvent("modes2010:chosen", { player: me });
  await null;
  assert.deepEqual(me.icons, [222]);
  assert.ok(words().includes("<img=228>"));
});

test("the page stays inside the journal", () => {
  const { api } = world();
  for (const { rawX: x = 0, rawY: y = 0, rawWidth: width, rawHeight: height } of api.widgets) assert.ok(y >= 0 && x + width <= 184 && y + height <= 233, `${x},${y} ${width}x${height}`);
});

test("a picture made smaller keeps its middle on one dot, with whole edges and nothing smeared", async () => {
  const { shrink, wideAt } = await import("../icons/crisp.ts");
  for (const { width, height, picture } of ROWS) if (picture && height === 12) assert.equal((width - 2) % 2, 1, picture);
  assert.deepEqual([wideAt(293, 320, 12), wideAt(320, 212, 12)], [11, 19]);
  // A red bar in the middle of nothing: 6 of 30 wide is one dot of five.
  const from = new Uint8ClampedArray(30 * 30 * 4);
  for (let y = 0; y < 30; y++) for (let x = 12; x < 18; x++) from.set([200, 20, 20, 255], (y * 30 + x) * 4);
  const small = shrink(from, 30, 30, 5, 5), solid = Array.from({ length: 5 }, (_, x) => small[(2 * 5 + x) * 4 + 3]);
  assert.deepEqual(solid, [0, 0, 255, 0, 0]);
  assert.ok(small[(2 * 5 + 2) * 4] > 190 && small[(2 * 5 + 2) * 4 + 1] < 40);
});
