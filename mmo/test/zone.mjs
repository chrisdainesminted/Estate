// Named without ".test." so the Squarely site's own test run never picks it up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Zone, MAX_PLAYERS, MAX_CHAT } from '../public/zone.js';
import { EDGE, WALK, RUN, SPRINT, step } from '../public/world.js';
import { Moves } from '../public/moves.js';

const start = (name = 'Ada') => { const z = new Zone(); z.join('a', name); z.last = 1000; return z; };
const still = () => ({ x: 0, z: 0, a: 0, v: 0 });
const go = (p, dx, dz, sprint, seconds, dt = 1 / 60) => { for (let t = 0; t < seconds - 1e-6; t += dt) step(p, dx, dz, sprint, dt); return p; };

test('everyone starts with room around them', () => {
  const z = new Zone(), all = [];
  for (let i = 0; i < MAX_PLAYERS; i++) all.push(z.join(`p${i}`, `player${i}`));
  for (const p of all) for (const q of all) assert.ok(p === q || Math.hypot(p.x - q.x, p.z - q.z) > 0.9);
});

test('walking, running and sprinting reach the right speed, and no push is faster than a full one', () => {
  for (const [dx, dz, sprint, v] of [[0, WALK / RUN, false, WALK], [0, 1, false, RUN], [1, 1, false, RUN], [0, 1, true, SPRINT]]) {
    assert.ok(Math.abs(go(still(), dx, dz, sprint, 2).v - v) < 0.01);
  }
});

test('speed builds up and dies away, quickly but not at once', () => {
  const p = go(still(), 0, 1, false, 0.1);
  assert.ok(p.v > 0.5 && p.v < 1.2);
  go(p, 0, 1, false, 1);
  const z = p.z;
  go(p, 0, 0, false, 1);
  assert.equal(p.v, 0);
  assert.ok(p.z - z > 0.3 && p.z - z < 0.8, `stopped in ${p.z - z} m`);
});

test('turning round takes a moment and ends up facing the right way', () => {
  const p = go(still(), 0, 1, false, 1);
  go(p, 0, -1, false, 0.1);
  assert.ok(Math.abs(p.a) < 1.5);
  go(p, 0, -1, false, 1);
  assert.ok(Math.abs(Math.abs(p.a) - Math.PI) < 0.01 && Math.abs(p.v - RUN) < 0.01);
});

test('the server and a fast screen agree on where you end up', () => {
  const path = (dt) => { const p = still(); go(p, 0, 1, false, 0.99, dt); go(p, 1, 0, true, 0.99, dt); return go(p, 0, 0, false, 0.99, dt); };
  const a = path(0.066), b = path(1 / 144);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.15, `${Math.hypot(a.x - b.x, a.z - b.z)} m apart`);
});

test('nobody can leave the floor, and nobody runs on the spot at its edge', () => {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, z = start();
    z.move('a', Math.cos(a), Math.sin(a), true);
    for (let t = 1; t < 160; t++) z.tick(1000 + t * 100);
    const p = z.players.get('a');
    assert.ok(Math.hypot(p.x, p.z) <= EDGE + 0.01 && p.v < 0.2);
  }
});

test('bad movement input is harmless', () => {
  const z = start();
  for (const v of [NaN, Infinity, '1', null, undefined, {}, 1e9]) z.move('a', v, v, v);
  for (let t = 1; t < 10; t++) z.tick(1000 + t * 66);
  const p = z.players.get('a');
  assert.ok(Number.isFinite(p.x) && p.v <= RUN + 0.01);
});

test('the server rests once everyone has come to a stop', () => {
  const z = start();
  z.move('a', 0, 1, false); assert.ok(z.moving);
  z.tick(1300); z.move('a', 0, 0, false); assert.ok(z.moving, 'still slowing down');
  z.tick(2300); assert.ok(!z.moving);
});

test('feet stay where they land, reach the ground and never go through it', () => {
  const motion = JSON.parse(readFileSync(new URL('../public/motion.json', import.meta.url)));
  const plans = { walk: [[2, 0, 0.47]], run: [[2, 0, 1]], sprint: [[2, 0, 1, true]], stop: [[1.5, 0, 1], [1.5, 0, 0]], turn: [[1.2, 0, 1], [1, 1, 0]], back: [[1.2, 0, 1], [1.2, 0, -1]] };
  for (const [name, plan] of Object.entries(plans)) {
    const body = new Moves(motion), p = still(), dt = 1 / 60, last = [null, null];
    let slid = 0, held = 0, went = 0;
    for (const [seconds, dx, dz, sprint] of plan) for (let i = 0; i < seconds * 60; i++) {
      step(p, dx, dz, !!sprint, dt); body.update(dt, p.x, p.z, p.a, p.v);
      body.feet.forEach((f, j) => {
        const t = body.at[f.toe], c = Math.cos(p.a), s = Math.sin(p.a), at = [p.x + t.x * c + t.z * s, p.z - t.x * s + t.z * c];
        assert.ok(t.y > 0.02 && body.at[f.foot].y > 0.05, `${name}: foot under the floor`);
        const down = f.down && !f.step;
        if (down && last[j]) { slid += Math.hypot(at[0] - last[j][0], at[1] - last[j][1]); went += p.v * dt; held++; }
        last[j] = down ? at : null;
      });
      for (const q of body.local) assert.ok(Number.isFinite(q.w) && Math.abs(q.length() - 1) < 1e-3);
    }
    assert.ok(held > 30 && slid / went < 0.05, `${name}: feet slid ${slid.toFixed(2)} m of ${went.toFixed(2)}`);
  }
});

test('names are cleaned, unique and required', () => {
  const z = start('  Ada\n\u202e  L ');
  assert.equal(z.players.get('a').name, 'Ada L');
  assert.ok(z.join('b', 'ada l').error);
  assert.ok(z.join('b', ' ').error);
  assert.ok(z.join('b', 42).error);
  assert.ok(z.join('a', 'Second').error);
});

test('the world stops at its player limit', () => {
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
