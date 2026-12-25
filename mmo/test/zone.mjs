// Named without ".test." so the Squarely site's own test run never picks it up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Zone, MAX_PLAYERS, MAX_CHAT } from '../public/zone.js';
import { SPAWN, EDGE, WALK, RUN, HOUSE, OVEN, TREES, pathX, blocked, step } from '../public/world.js';

const start = (name = 'Ada') => { const z = new Zone(); z.join('a', name); z.last = 1000; return z; };

test('the trail is clear from end to end, past the homestead', () => {
  for (let z = -EDGE + 14; z < EDGE - 14; z += 0.5) assert.ok(!blocked(pathX(z), z), `blocked at ${z}`);
  assert.ok(blocked(HOUSE.x, HOUSE.z) && blocked(OVEN.x, OVEN.z), 'house and oven are solid');
});

test('everyone starts on open ground', () => {
  const z = new Zone();
  for (let i = 0; i < 14; i++) { const p = z.join(`p${i}`, `player${i}`); assert.ok(!blocked(p.x, p.z)); }
});

test('walking and running cover the right distance, and diagonals are no faster', () => {
  for (const [dx, dz, run, v] of [[1, 0, false, WALK], [1, 1, false, WALK], [0, 1, true, RUN]]) {
    const p = { ...SPAWN };
    step(p, dx, dz, run, 0.2);
    assert.ok(Math.abs(Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z) - v * 0.2) < 0.001);
  }
});

test('nobody can run through trees, rocks, fences or the house, or leave the valley', () => {
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, z = start();
    z.move('a', Math.cos(a), Math.sin(a), true);
    for (let t = 1; t < 160; t++) {
      z.tick(1000 + t * 250);
      const p = z.players.get('a');
      assert.ok(!blocked(p.x, p.z) && Math.hypot(p.x, p.z) <= EDGE + 0.01);
    }
  }
});

test('you slide around a tree and do not stick to it', () => {
  const t = TREES.find((o) => Math.hypot(o.x, o.z) < 40), p = { x: t.x + 0.1, z: t.z - 2 };
  for (let i = 0; i < 40; i++) step(p, 0, 1, false, 0.1);
  assert.ok(p.z > t.z + 1, `stuck at ${p.z - t.z}`);
});

test('bad movement input is harmless', () => {
  const z = start();
  const from = { ...z.players.get('a') };
  for (const v of [NaN, Infinity, '1', null, undefined, {}, 1e9]) z.move('a', v, v, v);
  z.tick(1066);
  const p = z.players.get('a');
  assert.ok(Number.isFinite(p.x) && Math.hypot(p.x - from.x, p.z - from.z) < 1);
});

test('names are cleaned, unique and required', () => {
  const z = start('  Ada\n\u202e  L ');
  assert.equal(z.players.get('a').name, 'Ada L');
  assert.ok(z.join('b', 'ada l').error);
  assert.ok(z.join('b', ' ').error);
  assert.ok(z.join('b', 42).error);
  assert.ok(z.join('a', 'Second').error);
});

test('the town stops at its player limit', () => {
  const z = new Zone();
  for (let i = 0; i < MAX_PLAYERS; i++) assert.ok(!z.join(`p${i}`, `player${i}`).error);
  assert.ok(z.join('x', 'one more').error);
});

test('chat is trimmed, capped and slowed down', () => {
  const z = start();
  assert.equal(z.chat('a', '  hi   there ', 0), 'hi there');
  assert.equal(z.chat('a', '   ', 0), '');
  assert.equal(z.chat('nobody', 'hi', 0), '');
  assert.equal(z.chat('a', 'x'.repeat(500), 0).length, MAX_CHAT);
  for (let i = 0; i < 3; i++) assert.ok(z.chat('a', 'spam', 10));
  assert.equal(z.chat('a', 'spam', 20), '');
  assert.equal(z.chat('a', 'later', 6000), 'later');
});
