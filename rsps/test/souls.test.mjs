import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const Souls = require("../prestige/server/Souls.Prestige.js");
const SWORD = 51003, STAFF = 51009;
class Item {
  constructor(id, souls) { this.id = id; this.meta = souls ? { [Souls.SOULS]: { all: souls } } : {}; }
  getId() { return this.id; } getMetaValue(key) { return this.meta[key]; } setMetaValue(key, value) { this.meta[key] = value; }
  getDefinition() { return { getName: () => "Dominion longsword" }; }
}

test("a weapon takes 500 souls of one kind and 10,000 in all", () => {
  const item = new Item(SWORD);
  for (let i = 0; i < Souls.EACH; i++) assert.ok(Souls.add(item, i % 2 ? "The Nightmare" : "nightmare"));
  assert.equal(Souls.add(item, "The Nightmare"), null);
  assert.deepEqual(Souls.add(item, "Zulrah"), { before: 500, now: 501 });
  for (let kind = 0; kind < 40; kind++) for (let i = 0; i < Souls.EACH; i++) Souls.add(item, `Monster ${kind}`);
  assert.equal(Souls.soulsOf(item), Souls.MOST);
});

function game({ weapon = SWORD, souls = 0, relic = true, luck = 0 } = {}) {
  const on = {}, dealt = [], said = [], state = { luck, healed: 0, prayer: 0, relic, item: new Item(weapon, souls) }, modifiers = {};
  const player = {
    isPlayer: () => true, getAsPlayer: () => player, getEquipment: () => ({ getItems: () => [null, null, null, state.item] }), sendMessage: (words) => said.push(words), heal: (some) => { state.healed += some; },
    getSkillManager: () => ({ increaseCurrentLevel: (_, some) => { state.prayer += some; }, getMaxLevel: () => 99 }),
  };
  class PendingHit {
    constructor(_, __, method, damage) { this.method = method; this.parts = typeof damage === "number" ? [this.part(damage)] : []; }
    part(damage) { const seen = []; return { getDamage: () => damage, onApplied: (act) => seen.push(act), land: () => seen.forEach((act) => act(damage)) }; }
    setTotalDamage(damage) { this.parts = [this.part(damage)]; } getTotalDamage() { return this.parts.reduce((sum, part) => sum + part.getDamage(), 0); }
    getHits() { return this.parts; } getCombatMethod() { return this.method; } getCombatType() { return this.method; } getDelay() { return 0; }
  }
  const queue = (hit) => { dealt.push(hit.getTotalDamage()); on["combat:hit-queued"]({ player, target: {}, hit }); hit.getHits().forEach((part) => part.land()); };
  const core = { CombatType: { MELEE: "MELEE", RANGED: "RANGED", MAGIC: "MAGIC" }, Skill: { PRAYER: 5 }, PendingHit, CombatFactory: { addPendingHit: queue } };
  const api = new Proxy({ core, onCustomEvent: (name, act) => { on[name] = act; }, emitCustomEvent: (_, query) => { query.has = state.relic; } }, { get: (known, name) => known[name] ?? ((act) => { on[name] = modifiers[name] = act; }) });
  const { beat } = Souls.register(api, { roll: () => state.luck });
  const kill = (name, level) => on.onNpcDeath({ killer: player, npc: { getDefinition: () => ({ getName: () => name, getCombatLevel: () => level }) } });
  return { state, said, dealt, modifiers, player, beat, kill, boss: (name) => on["prestige2010:killed"]({ player, boss: name }), hit: (damage, type = "MELEE") => queue(new PendingHit(player, {}, type, damage)), shown: (more = {}) => { on["upgrade2010:shown"]({ player, more, places: { pack: [null], worn: player.getEquipment().getItems() } }); return more; } };
}

test("monsters of level 300 and all bosses have a soul, and one kill counts once", () => {
  const { state, kill, boss, beat, shown } = game(), souls = () => Souls.soulsOf(state.item);
  kill("Mithril dragon", 304); kill("Goblin", 2);
  assert.equal(souls(), 1);
  for (let i = 0; i < 20; i++) beat();
  kill("Zulrah", 725); beat(); boss("Zulrah");
  assert.equal(souls(), 2);
  for (let i = 0; i < 20; i++) beat();
  // A boss below that level counts too; those of Daemonheim have no name here.
  boss("King Black Dragon"); boss(null);
  assert.equal(souls(), 3);
  assert.deepEqual(shown(), { souls: { worn: [[3, SWORD, 3]] } });
  // Another weapon takes none.
  state.item = new Item(4151); kill("Vorkath", 732);
  assert.equal(souls(), 0);
});

test("without the relic a weapon takes no souls, shows none and uses none", () => {
  const { state, kill, modifiers, player, hit, shown } = game({ relic: false, souls: 10_000 });
  kill("Vorkath", 732); hit(40);
  assert.deepEqual([Souls.soulsOf(state.item), state.healed, modifiers.registerMeleeHitModifier(player, 40), shown()], [10_000, 0, 40, {}]);
});

test("each step brings its own strength", () => {
  const at = (souls, weapon) => { const { state, dealt, modifiers, player, hit } = game({ souls, weapon }); hit(40); return [state.healed, modifiers.registerMeleeAttackAccuracyModifier(player, 1000), modifiers.registerMeleeHitModifier(player, 100), state.prayer, dealt.length].map(Math.round); };
  assert.deepEqual(at(999), [0, 1000, 100, 0, 1]);
  assert.deepEqual(at(1_000), [4, 1000, 100, 0, 1]);
  assert.deepEqual(at(2_500), [4, 1100, 100, 0, 1]);
  assert.deepEqual(at(5_000), [4, 1100, 115, 0, 1]);
  assert.deepEqual(at(7_500), [4, 1100, 115, 2, 1]);
  // The second blow is as hard as the first, and steals nothing itself.
  assert.deepEqual(at(10_000), [4, 1100, 115, 2, 2]);
  // A staff's souls do nothing for a sword's blow.
  assert.deepEqual(at(10_000, STAFF), [0, 1000, 100, 0, 1]);
});

test("the owner hears of each step", () => {
  const { said, kill } = game({ souls: 999 });
  kill("Vorkath", 732); kill("Vorkath", 732);
  assert.equal(said.length, 1);
  assert.match(said[0], /1,000 souls: 1 in 10 hits heals/);
});
