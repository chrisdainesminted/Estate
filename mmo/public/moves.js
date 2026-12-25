// Turns "this person is here, facing this way, going this fast" into a body pose.
// It blends recordings of a real person standing, walking, jogging and running
// (motion.json), then fixes the feet: a foot that is down stays where it landed.
import { Quaternion, Vector3 } from 'three';
import { wrap } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const near = (rate, dt) => 1 - Math.exp(-rate * dt);
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const HEEL = new Vector3(0, -0.09, -0.075), BALL = new Vector3(0, -0.03, 0), TIP = new Vector3(0, -0.03, 0.085);

export class Moves {
  constructor(motion) {
    this.names = motion.bones.map((b) => b[0]);
    const n = this.names.length, i = (k) => this.names.indexOf(k);
    this.parent = motion.bones.map((b) => (b[1] ? i(b[1]) : -1));
    this.rest = motion.bones.map((b) => new Vector3(...b[2]));
    this.offset = this.rest.map((r, k) => (this.parent[k] < 0 ? r.clone() : r.clone().sub(this.rest[this.parent[k]])));
    this.clips = Object.fromEntries(Object.entries(motion.clips).map(([name, c]) => [name, {
      ...c, n: c.root.length,
      turn: Float32Array.from(this.names.flatMap((b) => (c.turn[b] ?? c.root.map(() => [1, 0, 0, 0])).flatMap(([w, x, y, z]) => [x, y, z, w]))),
    }]));
    const all = () => Array.from({ length: n }, () => new Quaternion());
    this.local = all(); this.world = all(); // each bone's turn: from its parent, and from the body
    this.at = Array.from({ length: n }, () => new Vector3());
    this.root = new Vector3();
    this.i = Object.fromEntries(this.names.map((k, j) => [k, j]));
    this.feet = ['L', 'R'].map((s) => ({
      s, thigh: i('thigh' + s), shin: i('shin' + s), foot: i('foot' + s), toe: i('toe' + s),
      down: true, lock: null, face: 0, slip: new Vector3(), twist: 0, step: null, lift: 0, press: 1, target: new Vector3(), turn: new Quaternion(),
    }));
    this.thighLength = this.offset[i('shinL')].length(); this.shinLength = this.offset[i('footL')].length();
    this.phase = 0; this.clock = 0; this.v = 0; this.a = null; this.going = false;
    this.push = 0; this.swing = 0; this.drop = 0; this.fist = 0;
  }

  // Mix a moment of a recording into the pose: much = 1 replaces it.
  mix(name, moment, much) {
    const c = this.clips[name], f = (moment - Math.floor(moment)) * c.n, a = Math.floor(f) % c.n, b = (a + 1) % c.n, t = f - Math.floor(f);
    for (let k = 0; k < this.local.length; k++) {
      p.fromArray(c.turn, (k * c.n + a) * 4); q.fromArray(c.turn, (k * c.n + b) * 4);
      blend(p, q, t);
      if (much === 1) this.local[k].copy(p); else blend(this.local[k], p, much);
    }
    u.fromArray(c.root[a]).lerp(w.fromArray(c.root[b]), t);
    this.root.lerp(u, much);
  }

  chain() { // from bone turns to places
    for (let k = 0; k < this.local.length; k++) {
      const up = this.parent[k];
      if (up < 0) { this.world[k].copy(this.local[k]); this.at[k].copy(this.offset[k]).add(this.root); continue; }
      this.world[k].multiplyQuaternions(this.world[up], this.local[k]);
      this.at[k].copy(this.offset[k]).applyQuaternion(this.world[up]).add(this.at[up]);
    }
  }

  update(dt, x, z, a, v) {
    if (this.a === null) { this.a = a; this.v = v; }
    const { walk, jog, run } = this.clips, h = Math.max(dt, 1e-3);
    const spin = clamp(wrap(a - this.a) / h, -12, 12), gain = clamp((v - this.v) / h, -14, 14);
    this.a = a; this.v = v; this.clock += dt;
    this.push += (gain - this.push) * near(9, dt);
    this.swing += (spin - this.swing) * near(9, dt);

    // ---- How far through a stride, and which recordings ----
    const long = (c) => c.speed * c.time;
    const wj = ease((v - walk.speed) / (jog.speed - walk.speed)), jr = clamp((v - jog.speed) / (run.speed - jog.speed), 0, 1.25);
    let stride = v < jog.speed ? long(walk) + (long(jog) - long(walk)) * wj : long(jog) + (long(run) - long(jog)) * Math.min(1, jr);
    if (v < walk.speed) stride *= 0.5 + 0.5 * (v / walk.speed);
    if (v > run.speed) stride *= Math.sqrt(v / run.speed);
    const was = this.going;
    this.going = v > 0.15;
    if (this.going && !was) this.phase = this.feet[0].lock && this.feet[1].lock && this.behind(x, z, a) === 0 ? 0.72 : 0.22; // the foot further back goes first
    if (this.going) this.phase = (this.phase + ((v + Math.abs(this.swing) * 0.3) * dt) / stride) % 1; // turning takes quick little steps
    const moving = ease(v / 1.1);
    this.mix('idle', this.clock / this.clips.idle.time, 1);
    if (moving > 0) {
      this.mix('walk', this.phase, moving);
      if (wj > 0) this.mix('jog', this.phase, wj);
      if (jr > 0) this.mix('run', this.phase, jr);
    }
    this.chain();

    // ---- Feet: where the recording puts them, then where they must stay ----
    const from = lerp3(walk.downL[0], jog.downL[0], run.downL[0], wj, jr), hold = lerp3(span(walk), span(jog), span(run), wj, jr) * Math.min(1, (run.speed / v) ** 1.3); // the faster, the briefer
    const cos = Math.cos(a), sin = Math.sin(a);
    const out = (p, o) => o.set(x + p.x * cos + p.z * sin, 0, z - p.x * sin + p.z * cos);
    const back = (p, o) => { const dx = p.x - x, dz = p.z - z; return o.set(dx * cos - dz * sin, 0, dx * sin + dz * cos); };
    for (const f of this.feet) {
      const toe = this.at[f.toe], ankle = this.at[f.foot], other = this.feet[f.s === 'L' ? 1 : 0];
      const part = (((this.phase - from - (f.s === 'R' ? 0.5 : 0)) % 1) + 1) % 1;
      const down = !this.going || part < hold;
      if (!f.lock) { f.lock = new Vector3(); out(toe, f.lock); f.face = a; }
      if (down && !f.down) { out(u.copy(toe).add(f.slip), f.lock); f.face = a + f.twist; }
      f.down = down;
      f.lift = 0;
      if (!down) f.step = null;
      else {
        // A foot left somewhere awkward, after a stop or a sharp turn, takes a small step to fix it.
        out(toe, u);
        const off = (g) => (g.step ? 0 : Math.hypot(...((o) => [o.x - g.lock.x, o.z - g.lock.z])(out(this.at[g.toe], w))) + (this.going ? 0 : 0.3 * Math.abs(wrap(a - g.face))));
        const mine = off(f), free = other.down && !(other.step && other.step.t < 0.75);
        if (!f.step && free && mine > (this.going ? 0.26 : 0.055) && mine >= off(other)) f.step = { t: 0, x: f.lock.x, z: f.lock.z, face: f.face, time: this.going ? 0.2 : 0.3 };
        if (f.step) {
          const s = f.step, k = ease((s.t = Math.min(1, s.t + dt / s.time)));
          f.lock.set(s.x + (u.x - s.x) * k, 0, s.z + (u.z - s.z) * k);
          f.face = s.face + wrap(a - s.face) * k;
          f.lift = Math.sin(Math.PI * s.t) * 0.06;
          if (s.t >= 1) f.step = null;
        }
      }
      if (down) {
        back(f.lock, w); f.slip.set(w.x - toe.x, 0, w.z - toe.z);
        if (f.slip.length() > 0.42) { f.slip.setLength(0.42); out(w.copy(toe).add(f.slip), f.lock); }
        f.twist = clamp(wrap(f.face - a), -0.8, 0.8);
        f.face = a + f.twist;
      } else {
        const k = 1 - near(12, dt);
        f.slip.multiplyScalar(k); f.twist *= k;
      }
      f.press += ((down && !f.step ? 1 : 0) - f.press) * near(22, dt);
      q.setFromAxisAngle(Y, f.twist);
      f.target.copy(ankle).sub(toe).applyQuaternion(q).add(toe).add(f.slip);
      f.target.y += f.lift;
      f.turn.multiplyQuaternions(q, this.world[f.foot]);
      p.multiplyQuaternions(q, this.world[f.toe]);
      const low = Math.min(u.copy(HEEL).applyQuaternion(f.turn).y + ankle.y, u.copy(BALL).applyQuaternion(p).y + toe.y, u.copy(TIP).applyQuaternion(p).y + toe.y) + f.lift;
      f.target.y -= low < 0 ? low : low * f.press; // never under the floor, never hovering
    }

    // ---- Weight: lean into speeding up, slowing down and turning ----
    const tip = clamp(this.push * 0.017, -0.17, 0.15), bank = clamp(v * this.swing * 0.016, -0.24, 0.24);
    lean.setFromAxisAngle(X, tip).multiply(q.setFromAxisAngle(Z, -bank));
    u.copy(this.offset[0]).add(this.root).applyQuaternion(lean); this.root.copy(u).sub(this.offset[0]);
    this.local[0].premultiply(lean);
    const look = clamp(this.swing * 0.09, -0.55, 0.55);
    this.local[this.i.chest].multiply(q.setFromAxisAngle(Y, look * 0.3));
    this.local[this.i.neck].multiply(q.setFromAxisAngle(Y, look * 0.35));
    this.local[this.i.head].multiply(q.setFromAxisAngle(Y, look * 0.5)).multiply(q.setFromAxisAngle(X, -tip * 0.7)).multiply(q.setFromAxisAngle(Z, bank * 0.7));
    this.fist += (ease((v - 2) / 1.5) - this.fist) * near(6, dt);
    this.local[this.i.fingersL].setFromAxisAngle(Z, -0.15 - this.fist * 1.1);
    this.local[this.i.fingersR].setFromAxisAngle(Z, 0.15 + this.fist * 1.1);
    this.chain();

    // ---- Bend the knees so every foot reaches its place; sink the hips if it can't ----
    const most = (this.thighLength + this.shinLength) * 0.997;
    let sink = 0;
    for (const f of this.feet) {
      if (!f.down) continue;
      const hip = this.at[f.thigh], flat = Math.hypot(f.target.x - hip.x, f.target.z - hip.z);
      sink = Math.max(sink, hip.y - f.target.y - Math.sqrt(Math.max(0, most * most - flat * flat)));
    }
    this.drop += (clamp(sink, 0, 0.2) - this.drop) * near(sink > this.drop ? 40 : 10, dt);
    this.root.y -= this.drop;
    this.chain();
    for (const f of this.feet) this.reach(f, most);
    this.chain();
  }

  // Which foot (0 left, 1 right) is further back?
  behind(x, z, a) {
    const along = (f) => (f.lock.x - x) * Math.sin(a) + (f.lock.z - z) * Math.cos(a);
    return along(this.feet[0]) < along(this.feet[1]) - 0.02 ? 0 : 1;
  }

  reach(f, most) {
    const hip = this.at[f.thigh], A = this.thighLength, B = this.shinLength;
    const to = u.copy(f.target).sub(hip), far = clamp(to.length(), 0.3, most);
    to.normalize();
    // The knee points the way the front of the thigh does, or a little toward the foot.
    const front = w.set(0, 0, 1).applyQuaternion(this.world[f.thigh]).applyAxisAngle(Y, f.twist * 0.5);
    front.addScaledVector(to, -front.dot(to)).normalize();
    const c = clamp((A * A + far * far - B * B) / (2 * A * far), -1, 1);
    const knee = n1.copy(to).multiplyScalar(A * c).addScaledVector(front, A * Math.sqrt(1 - c * c));
    const shin = n2.copy(to).multiplyScalar(far).sub(knee).normalize();
    knee.normalize();
    n3.copy(this.offset[f.shin]).normalize().applyQuaternion(this.world[f.thigh]);
    this.world[f.thigh].premultiply(q.setFromUnitVectors(n3, knee));
    p.multiplyQuaternions(this.world[f.thigh], this.local[f.shin]);
    n3.copy(this.offset[f.foot]).normalize().applyQuaternion(p);
    p.premultiply(q.setFromUnitVectors(n3, shin));
    this.local[f.thigh].copy(this.world[this.parent[f.thigh]]).invert().multiply(this.world[f.thigh]);
    this.local[f.shin].copy(this.world[f.thigh]).invert().multiply(p);
    this.local[f.foot].copy(p).invert().multiply(f.turn);
  }
}

const p = new Quaternion(), q = new Quaternion(), lean = new Quaternion();
const u = new Vector3(), w = new Vector3(), n1 = new Vector3(), n2 = new Vector3(), n3 = new Vector3();
const span = (c) => (((c.downL[1] - c.downL[0]) % 1) + 1) % 1;
const lerp3 = (a, b, c, ab, bc) => { const m = a + (b - a) * ab; return bc > 0 ? m + (c - m) * Math.min(1, bc) : m; };
function blend(a, b, t) {
  const s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -t : t, r = 1 - t;
  a.set(a.x * r + b.x * s, a.y * r + b.y * s, a.z * r + b.z * s, a.w * r + b.w * s).normalize();
}
