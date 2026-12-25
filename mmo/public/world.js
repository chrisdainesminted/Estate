// The ground and how people move over it, in metres and seconds.
// Server and browser both run this, so they always agree.
export const EDGE = 60; // the floor is a circle this big
export const WALK = 1.7, RUN = 3.6, SPRINT = 5.4;
export const SPAWN = { x: 0, z: 0 };

const SPEED_UP = 9, SLOW_DOWN = 11; // metres per second, per second
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// p is { x, z, a, v }: place, the way they face (radians), and speed. People only
// ever move the way they face, so a turn is a real turn and never a sideways slide.
// (dx, dz) is the way they want to go. Its length is how hard they push: about a
// half is a walk, 1 is a run.
export function step(p, dx, dz, sprint, dt) {
  for (let left = Math.min(dt, 1); left > 1e-6;) {
    const h = Math.min(left, 1 / 60);
    left -= h;
    const push = Math.min(1, Math.hypot(dx, dz));
    let want = push < 0.05 ? 0 : sprint ? SPRINT : RUN * push;
    if (want) {
      const off = wrap(Math.atan2(dx, dz) - p.a), quick = 11 - 5 * Math.min(1, p.v / SPRINT);
      p.a = wrap(p.a + Math.max(-quick * h, Math.min(quick * h, off)));
      want *= Math.max(0.15, Math.cos(off * 0.8)); // slow into sharp turns
    }
    p.v = p.v < want ? Math.min(want, p.v + SPEED_UP * h) : Math.max(want, p.v - SLOW_DOWN * h);
    const x = p.x, z = p.z;
    p.x += Math.sin(p.a) * p.v * h;
    p.z += Math.cos(p.a) * p.v * h;
    const far = Math.hypot(p.x, p.z);
    if (far > EDGE) {
      p.x *= EDGE / far; p.z *= EDGE / far;
      p.v = Math.min(p.v, Math.hypot(p.x - x, p.z - z) / h);
    }
  }
}
