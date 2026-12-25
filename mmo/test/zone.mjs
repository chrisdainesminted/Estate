// Named without ".test." so the Squarely site's own test run never picks it up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Zone, MAX_PLAYERS, MAX_CHAT } from '../public/zone.js';
import { SPAWN, SPEED, W, H, TILE, MAP, blocked, step } from '../public/world.js';

const start = (name = 'Ada') => { const z = new Zone(); z.join('a', name); z.last = 1000; return z; };

test('every walkable tile can be reached from the spawn', () => {
  const key = (x, y) => y * W + x;
  const todo = [[SPAWN.x / TILE, SPAWN.y / TILE]];
  const seen = new Set([key(...todo[0])]);
  while (todo.length) {
    const [x, y] = todo.pop();
    for (const [i, j] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if ('.*,='.includes(MAP[j]?.[i] ?? 'T') && !seen.has(key(i, j))) { seen.add(key(i, j)); todo.push([i, j]); }
    }
  }
  assert.ok(seen.has(key(44, 17)), 'the bridge leads across the river');
  assert.ok(seen.size > 700, `only ${seen.size} tiles reachable`);
});

test('everyone spawns on open ground', () => {
  const z = new Zone();
  for (let i = 0; i < 14; i++) { const p = z.join(`p${i}`, `player${i}`); assert.ok(!blocked(p.x, p.y)); }
});

test('walking covers the right distance, and diagonals are no faster', () => {
  const a = { x: 21 * TILE, y: 15.5 * TILE }, b = { ...a };
  step(a, 1, 0, 0.2);
  step(b, 1, 1, 0.2);
  assert.ok(Math.abs(a.x - 21 * TILE - SPEED * 0.2) < 0.01);
  assert.ok(Math.abs(Math.hypot(b.x - 21 * TILE, b.y - 15.5 * TILE) - SPEED * 0.2) < 0.01);
});

test('nobody can walk through walls or off the map', () => {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
    const z = start();
    z.move('a', dx, dy);
    for (let t = 1; t < 400; t++) {
      z.tick(1000 + t * 250);
      const p = z.players.get('a');
      assert.ok(!blocked(p.x, p.y) && p.x > 0 && p.y > 0 && p.x < W * TILE && p.y < H * TILE);
    }
  }
});

test('bad movement input is harmless', () => {
  const z = start();
  const from = { ...z.players.get('a') };
  for (const v of [NaN, Infinity, '1', null, undefined, {}, 1e9]) z.move('a', v, v);
  z.tick(1066);
  const p = z.players.get('a');
  assert.ok(Number.isFinite(p.x) && Math.hypot(p.x - from.x, p.y - from.y) < 10);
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
