// The rules of one zone: who is here, where they are, what they say.
// It knows nothing about networking; src/server.js connects it to players.
import { SPAWN, step } from './world.js';

export const MAX_PLAYERS = 50;
export const MAX_CHAT = 160;
export const TICK_MS = 66;

const clean = (s, max) => typeof s === 'string'
  ? Array.from(s.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim()).slice(0, max).join('').trim()
  : '';
const axis = (v) => typeof v === 'number' && Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0;
const cm = (v) => Math.round(v * 100) / 100;
// a is the way they face, in radians; v is their speed.
const pub = (p) => ({ id: p.id, name: p.name, x: cm(p.x), z: cm(p.z), a: cm(p.a) });

export class Zone {
  constructor() {
    this.players = new Map();
    this.last = 0;
  }

  // Returns the new player, or { error }.
  join(id, name) {
    if (this.players.has(id)) return { error: 'You have already joined.' };
    if (this.players.size >= MAX_PLAYERS) return { error: 'The world is full right now. Try again soon.' };
    const n = clean(name, 16);
    if (n.length < 2) return { error: 'Pick a name with at least 2 characters.' };
    for (const p of this.players.values()) {
      if (p.name.toLowerCase() === n.toLowerCase()) return { error: 'Someone here already has that name.' };
    }
    // The first stands in the middle, the rest in a widening spiral around them.
    const i = this.players.size, r = 1.3 * Math.sqrt(i);
    return this.restore({ id, name: n, x: SPAWN.x + Math.sin(i * 2.4) * r, z: SPAWN.z + Math.cos(i * 2.4) * r, a: 0 });
  }

  restore(saved) {
    const p = { ...saved, v: 0, dx: 0, dz: 0, sprint: false, said: [] };
    this.players.set(p.id, p);
    return p;
  }

  // The key is a secret only that player's browser knows. It lets someone who
  // lost connection take their own character back before the old one times out.
  byKey(key) {
    if (typeof key !== 'string' || key.length < 16 || key.length > 64) return null;
    for (const p of this.players.values()) if (p.key === key) return p;
    return null;
  }

  leave(id) { return this.players.delete(id); }

  // Players send the direction they want, never a position, so nobody can teleport.
  move(id, dx, dz, sprint) {
    const p = this.players.get(id);
    if (!p) return;
    p.dx = axis(dx);
    p.dz = axis(dz);
    p.sprint = sprint === true;
  }

  // Returns the text to show everyone, or '' if it should be dropped.
  chat(id, text, now) {
    const p = this.players.get(id);
    const t = clean(text, MAX_CHAT);
    if (!p || !t) return '';
    p.said = p.said.filter((at) => now - at < 5000);
    if (p.said.length >= 5) return '';
    p.said.push(now);
    return t;
  }

  get moving() {
    for (const p of this.players.values()) if (p.dx || p.dz || p.v) return true;
    return false;
  }

  tick(now) {
    const dt = this.last ? Math.max(0, now - this.last) / 1000 : TICK_MS / 1000;
    this.last = now;
    for (const p of this.players.values()) step(p, p.dx, p.dz, p.sprint, dt);
  }

  pub(id) { return pub(this.players.get(id)); }
  everyone() { return [...this.players.values()].map(pub); }
  positions() {
    return [...this.players.values()].map((p) => [p.id, cm(p.x), cm(p.z), cm(p.a), cm(p.v)]);
  }
}
