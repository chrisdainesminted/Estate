/** Solgrim's fight: he stands in the middle of the Fallen throne and turns to whoever he is after. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Place = require("./Place.WorldBoss");
const { SOLGRIM } = require("./Rules.WorldBoss");
const { Fight, arena, define, animate, some, same } = require("./Fight.WorldBoss");

const { MIDDLE, NPC, EFFECTS, FLIGHT, SKY, ECLIPSE, far, onRing } = Place;
const CLAW = { anim: 7900, reach: 2, most: 38 }, ROAR = 7914, BOLT = { anim: ROAR, flies: EFFECTS.bolt, lands: EFFECTS.burst, delay: 45, pace: 3, from: 190, to: 24 };
/** What his great attacks do, and how many ticks one has to get away. */
const BREATH = { warning: 5, burns: 4, wide: 2.2, first: [40, 55], after: [12, 18], anim: 7901 };
const STARS = { waves: 3, every: 3, falls: 4, from: 420, starts: 25, hits: [32, 45], more: 3 };
const TAIL = { warning: 5, reach: 8.2, hits: [40, 55], anim: 7912 };
const DARK = { warning: 8, hits: [62, 78] };

const ground = arena(Place), { floor: FLOOR, placeOf, tile } = ground;
/** The strip his breath burns: from him to the edge, past `to`. To the south for somebody right under his middle. */
function strip(to, wide = BREATH.wide) {
  const dx = to[0] - MIDDLE[0], dy = same(to, MIDDLE) ? -1 : to[1] - MIDDLE[1], long = Math.hypot(dx, dy), [ux, uy] = [dx / long, dy / long];
  return FLOOR.filter(([x, y]) => { const px = x - MIDDLE[0], py = y - MIDDLE[1]; return px * ux + py * uy > 0 && Math.abs(px * uy - py * ux) <= wide; });
}
const near = () => FLOOR.filter(([x, y]) => far(x, y) <= TAIL.reach);
const rings = () => FLOOR.filter(([x, y]) => onRing(x, y));

class SolgrimFight extends Fight {
  constructor(how) { super({ boss: SOLGRIM, place: Place, arena: ground, great: ["breath", "stars", "tail", "eclipse"], blows: { close: CLAW, far: BOLT }, comes: FLIGHT.down, says: "Who wakes the sun?" }, how); }
  get leaves() { return "The sun sets..."; }

  /** He breathes in, and then burns everything in front of him, from wall to wall. */
  breath(targets) {
    const tiles = strip(placeOf(Common.pick(targets))), on = (place) => tiles.some((at) => same(at, place)), [x, y] = tiles.reduce(([a, b], [c, d]) => [a + c, b + d], [0, 0]).map((sum) => Math.round(sum / tiles.length));
    this.hold(BREATH.warning + BREATH.burns + 1);
    this.npc.setPositionToFace(tile([x, y]));
    this.say("Burn!");
    this.tell("Solgrim breathes in. Get out of his way!");
    this.mark(some(tiles, 3), EFFECTS.glint);
    this.after(2, () => this.mark(some(tiles, 3), EFFECTS.glint));
    this.after(BREATH.warning - 2, () => animate(this.npc, BREATH.anim));
    for (let i = 0; i < BREATH.burns; i++) this.after(BREATH.warning + i, () => {
      this.mark(tiles.filter(([a, b]) => (a + b + i) % 2 === 0), i % 2 ? EFFECTS.flame : EFFECTS.burst);
      this.burn(on, i ? BREATH.after : BREATH.first, i ? undefined : "The golden fire burns you!");
    });
  }

  /** Dark rounds show where stars will come down, three times over. */
  stars() {
    this.hold(STARS.every * (STARS.waves - 1) + STARS.falls + 1);
    animate(this.npc, ROAR);
    this.say("Fall!");
    this.tell("Stars are falling. Keep off the dark circles!");
    for (let wave = 0; wave < STARS.waves; wave++) this.after(1 + wave * STARS.every, () => {
      const targets = this.alive(), places = targets.map(placeOf);
      for (let i = 0; i < STARS.more + Math.min(8, targets.length); i++) places.push(Common.pick(FLOOR));
      const spots = places.filter((place, i) => places.findIndex((other) => Math.abs(other[0] - place[0]) <= 1 && Math.abs(other[1] - place[1]) <= 1) === i);
      this.mark(spots, EFFECTS.shadow);
      spots.forEach(drop);
      this.after(2, () => this.mark(spots, EFFECTS.shadow));
      this.after(STARS.falls, () => {
        this.mark(spots, EFFECTS.blaze);
        this.burn(([x, y]) => spots.some(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) <= 1), STARS.hits, "A star crashes down on you!");
      });
    });
  }

  /** He lifts his tail, and then sweeps it all the way around. */
  tail() {
    const tiles = near();
    this.hold(TAIL.warning + 3);
    this.tell("Solgrim lifts his tail. Step back!");
    animate(this.npc, CLAW.anim);
    this.mark(some(tiles, 4), EFFECTS.glint);
    this.after(2, () => this.mark(some(tiles, 4), EFFECTS.glint));
    this.after(TAIL.warning - 1, () => animate(this.npc, TAIL.anim));
    this.after(TAIL.warning, () => {
      this.mark(some(tiles.filter(([x, y]) => far(x, y) > TAIL.reach - 1.6), 2), EFFECTS.burst);
      this.burn(([x, y]) => far(x, y) <= TAIL.reach, TAIL.hits, "Solgrim's tail sweeps you off your feet!");
    });
  }

  /** The sky goes black and he with it. When he comes down, only the gold rings are safe. */
  eclipse() {
    const lit = some(rings(), 3);
    this.hold(DARK.warning + 4);
    this.say("Darkness!");
    this.tell("The sun goes out. Stand on the gold rings in the floor!");
    this.sky(ECLIPSE);
    this.npc.setUntargetable(true);
    animate(this.npc, FLIGHT.id);
    this.mark(lit, EFFECTS.glint);
    for (let i = 2; i < DARK.warning; i += 2) this.after(i, () => this.mark(lit, EFFECTS.glint));
    this.after(DARK.warning, () => {
      this.mark(some(FLOOR.filter(([x, y]) => !onRing(x, y)), 5), EFFECTS.blaze);
      this.burn(([x, y]) => !onRing(x, y), DARK.hits, "The dark sun burns you!");
    });
    this.after(DARK.warning + 2, () => { this.npc.setUntargetable(false); this.sky(SKY); });
  }
  sky(id) { this.dark = id === ECLIPSE; for (const player of this.here()) player.getPacketSender().sendCameraSkybox(id); }
  closing() { if (this.dark) this.sky(SKY); }
}

/** A star, straight down on a tile. A tick is 30 of the game's own steps. */
function drop(place) {
  const { Projectile } = Common.core, at = tile(place);
  new Projectile(at, at, null, EFFECTS.star, STARS.starts, STARS.falls * 30 - 4, STARS.from, 0, null).sendProjectile();
}

const attach = (api) => define(api, NPC, { maxHit: CLAW.most, attackAnim: CLAW.anim, deathAnim: 7915, deathTicks: 14 });

module.exports = { Fight: SolgrimFight, attach, strip, near, rings };
