import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Eternal = require("../home/server/Eternal.Home.js"), { ETERNAL, USABLE } = require("../home/server/Islands.Home.js");
const { WORK, gain, sessions, CYCLE, AN_HOUR } = Eternal;

const ANVIL = ETERNAL.find(({ name }) => name === "Eternal anvil"), FLAME = ETERNAL.find(({ name }) => name === "Eternal flame");
const HAMMER = 2347, IDS = { Hammer: HAMMER };
const on = {}, tasks = [];
class Animation { constructor(id) { this.id = id; } }
Animation.DEFAULT_RESET_ANIMATION = new Animation(-1);
const core = {
  Animation, Skill: new Proxy({}, { get: (_, name) => name }), Task: class { stop() {} }, TaskManager: { submit: (task) => tasks.push(task) },
};
Eternal.attach({ core, onServerStartup: (act) => act(), onPlayerDisconnect: (act) => { on.leave = act; }, emitCustomEvent() {}, onCustomEvent: (name, act) => { on[name] = act; } }, (name) => IDS[name]);
const ticks = (count) => { for (let i = 0; i < count; i++) tasks[0].execute(); };

function player({ level = 50, pack = [], worn = [] } = {}) {
  const who = { said: [], xp: {}, moves: 0, shown: null, there: true };
  return Object.assign(who, {
    isRegistered: () => true, getHitpoints: () => 10, getLocation: () => who,
    getMovementQueue: () => ({ size: () => who.moves }), sendMessage: (line) => who.said.push(line),
    performAnimation: ({ id }) => { who.shown = id; },
    getInventory: () => ({ contains: (id) => pack.includes(id) }), getEquipment: () => ({ getItems: () => worn.map((id) => ({ getId: () => id })) }),
    getSkillManager: () => ({ getMaxLevel: () => level, addExperiences: (skill, xp) => { who.xp[skill] = (who.xp[skill] ?? 0) + xp; } }),
  });
}
const object = (spot) => ({ getId: () => spot.id, isWithinInteractionDistance: (who) => who.there });
const click = (who, spot, clickType = 1) => Eternal.click({ player: who, object: object(spot), clickType });

test("each spot does something, and the game can send a click on it", () => {
  for (const { id, options } of USABLE) assert.ok(id <= 65_535 && options.length);
  assert.equal(new Set(USABLE.map(({ id }) => id)).size, USABLE.length);
  assert.deepEqual(ETERNAL.flatMap(({ options }) => options).sort(), Object.keys(WORK).sort());
  for (const { name } of ETERNAL) assert.match(name, /^Eternal /);
});

test("experience is half of the normal way, and grows with the level", () => {
  for (const work of Object.values(WORK)) {
    assert.equal(work.hour[0][0], 1);
    let last = 0;
    for (const [level, hour] of work.hour) { assert.ok(hour > last && gain(work, level) * AN_HOUR === hour / 2, work.skill); last = hour; }
    assert.equal(gain(work, 99), gain(work, work.hour.at(-1)[0]));
  }
});

test("it goes on for hours, and stops when the player does something else", () => {
  const who = player();
  assert.ok(click(who, FLAME));
  ticks(6000);
  assert.equal(Math.round(who.xp.COOKING), 50_000);
  who.moves = 1;
  ticks(CYCLE * 2);
  assert.equal(Math.round(who.xp.COOKING), 50_000);
  assert.equal(who.shown, -1);
  for (const event of ["player:interaction-cleared", "player:emote"]) {
    who.moves = 0;
    click(who, FLAME);
    on[event]({ player: who });
    assert.equal(sessions.size, 0);
  }
  click(who, FLAME);
  on.leave({ player: who });
  assert.equal(sessions.size, 0);
});

test("a skill with a tool wants it in the pack or worn, all the time", () => {
  const without = player();
  click(without, ANVIL);
  assert.equal(sessions.size, 0);
  assert.match(without.said[0], /need a hammer/);
  const pack = [HAMMER], who = player({ pack });
  click(who, ANVIL);
  ticks(CYCLE);
  assert.ok(who.xp.SMITHING > 0);
  pack.pop();
  ticks(CYCLE);
  assert.equal(sessions.size, 0);
  click(player({ worn: [HAMMER] }), ANVIL);
  assert.equal(sessions.size, 1);
  sessions.clear();
});

test("other things aren't its business", () => {
  assert.equal(Eternal.click({ player: player(), object: { getId: () => 1 }, clickType: 1 }), false);
});
