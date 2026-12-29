/** Skarn's fight: he stands in the middle of his cave, and nobody is out of reach of his chains. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Den = require("./Den.WorldBoss");
const { SKARN } = require("./Rules.WorldBoss");
const { Fight, arena, define, animate, fling, some, same, PACE } = require("./Fight.WorldBoss");

const { MIDDLE, NPC, RAGING, SIZE, EFFECTS, CRACKS } = Den;
/** His movements: he rears up, his chains lie on the floor and come back to him, and he falls. */
const REARS = 9277, CHAINS = 9281, FALLS = 9280;
const BLOW = { anim: 9278, reach: 3, most: 40 }, BOLT = { anim: 9282, flies: EFFECTS.bolt, lands: EFFECTS.burst, delay: 45, pace: 3, from: 160, to: 24 };
/** What his great attacks do, and how many ticks one has to get away. */
const PULL = { links: 7, apart: 4, delay: 20, pace: 2, lands: 2, hits: [25, 35] };
const SMASH = { rays: 7, wide: 0.95, shows: 2, warning: 4, hits: [45, 60] };
const MARK = { warning: 7, wide: 3, hits: [40, 55], own: [12, 18] };
/** Nearly dead: from so much of his health on he waits less between attacks, gives less warning and hits so much harder. */
const RAGE = { below: 0.25, pace: 4, sooner: 1, harder: 1.25 };

const ground = arena(Den), { floor: FLOOR, placeOf, tile } = ground, TURN = Math.PI * 2;
const between = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
/** The tiles right beside him, all around. */
const beside = FLOOR.filter((at) => between(at, MIDDLE) === (SIZE + 1) / 2);
/** The middle of a crack at `far` tiles from his: it winds a little. */
const winds = (turn, i, far) => { const angle = turn + (i / SMASH.rays) * TURN + 0.13 * Math.sin(far * 0.8 + i * 2); return [MIDDLE[0] + Math.cos(angle) * far, MIDDLE[1] + Math.sin(angle) * far]; };
/**
 * The cracks that run out from him, starting at `turn`: { pieces, spots, tiles }. A piece is [x, y, way], from that tile to the one `way` of CRACKS further on,
 * so that each begins where the last one ends. The floor breaks open at the spots, and hurts on the tiles.
 */
function cracks(turn) {
  const line = [], pieces = [], spots = [];
  for (let i = 0; i < SMASH.rays; i++) {
    let at = winds(turn, i, SIZE / 2).map(Math.round);
    for (let far = SIZE / 2; far <= Den.EDGE + 1; far += 0.1) {
      const to = winds(turn, i, far).map(Math.round), [dx, dy] = [to[0] - at[0], to[1] - at[1]], way = CRACKS.findIndex(([x, y]) => (x === dx && y === dy) || (x === -dx && y === -dy));
      if (way < 0) continue;
      const half = [at[0] + dx / 2, at[1] + dy / 2];
      if (!Den.walkable(...half.map(Math.round))) break;
      pieces.push([...(same(CRACKS[way], [dx, dy]) ? at : to), way]);
      spots.push(at, half.map(Math.round));
      for (let k = 0; k <= 8; k++) line.push([at[0] + (dx * k) / 8, at[1] + (dy * k) / 8]);
      at = to;
    }
  }
  return { pieces, spots: spots.filter((spot, i) => Den.walkable(...spot) && spots.findIndex((other) => same(other, spot)) === i), tiles: FLOOR.filter(([x, y]) => line.some(([a, b]) => Math.hypot(a - x, b - y) <= SMASH.wide)) };
}

class SkarnFight extends Fight {
  constructor(how) { super({ boss: SKARN, place: Den, arena: ground, great: ["pull", "smash", "bleed"], blows: { close: BLOW, far: BOLT }, comes: REARS, says: "Fresh meat!" }, how); }
  get leaves() { return "Bones... I have enough bones..."; }
  get looks() { return this.raging ? RAGING : NPC; }
  get pace() { return this.raging ? RAGE.pace : PACE; }
  /** How long a warning is, and how hard he hits: both worse once he rages. */
  warned(ticks) { return ticks - (this.raging ? RAGE.sooner : 0); }
  hard(range) { return range.map((hit) => Math.round(hit * (this.raging ? RAGE.harder : 1))); }

  /** Blood rage: he turns red, and stays it. */
  first() {
    if (this.raging || this.left >= RAGE.below) return false;
    this.raging = true;
    this.npc.setNpcTransformationId(RAGING);
    animate(this.npc, REARS);
    this.say("BLOOD!");
    this.tell("Skarn is in a blood rage! He hits faster and harder now.");
    this.next = this.ticks + PACE;
    return true;
  }

  /** His chains take hold of whoever is furthest away and drag them to him. */
  pull(targets) {
    const { npc } = this, gap = (player) => Common.gapBetween(npc, player), taken = targets.reduce((best, player) => (gap(player) > gap(best) ? player : best));
    this.hold(PULL.lands + 1);
    this.face(taken);
    animate(npc, CHAINS);
    this.say("Come here!");
    this.tell(`Skarn's chains reach for ${taken.getDisplayName()}!`);
    const { Projectile } = Common.core, arrives = PULL.delay + PULL.pace * Math.max(1, gap(taken)) + 10;
    for (let i = 0; i < PULL.links; i++) new Projectile(Projectile.centreOf ? Projectile.centreOf(npc) : npc.getLocation(), taken.getLocation(), taken, EFFECTS.chain, PULL.delay + i * PULL.apart, arrives + i * PULL.apart, 120, 90, null).sendProjectile();
    this.after(PULL.lands, () => {
      if (!taken.isRegistered() || taken.getHitpoints() <= 0 || !ground.inside(taken)) return;
      this.drag(taken);
      Common.hurt(taken, Common.between(...this.hard(PULL.hits)));
      taken.sendMessage("His chains drag you to him!");
    });
  }
  drag(player) {
    const at = placeOf(player), to = beside.reduce((best, one) => (Math.hypot(one[0] - at[0], one[1] - at[1]) < Math.hypot(best[0] - at[0], best[1] - at[1]) ? one : best));
    if (between(at, MIDDLE) <= (SIZE + 1) / 2) return;
    const { ForceMovement, Location } = Common.core, from = player.getLocation().clone(), [dx, dy] = [to[0] - at[0], to[1] - at[1]];
    // They look at him: north, east, south and west are 0 to 3.
    const looks = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 0 : 2;
    player.getMovementQueue().reset();
    player.moveTo(tile(to));
    const slide = new ForceMovement(from, new Location(dx, dy), 0, 30, looks, -1);
    player.setForceMovement(slide);
    Common.later(1, () => { if (player.getForceMovement() === slide) player.setForceMovement(null); });
  }

  /** He rears up and slams down. Cracks run out over the floor, and then they break open. */
  smash() {
    const { pieces, spots, tiles } = cracks(Math.random() * TURN), on = (place) => tiles.some((at) => same(at, place)), open = SMASH.shows + this.warned(SMASH.warning), hits = this.hard(SMASH.hits);
    this.hold(open + 1);
    animate(this.npc, REARS);
    this.say("Break!");
    this.tell("Skarn slams down. Step off the cracks!");
    for (let i = SMASH.shows; i < open; i += 2) this.after(i, () => CRACKS.forEach((_, way) => this.mark(pieces.filter(([, , one]) => one === way), EFFECTS[`crack:${way}`])));
    this.after(open, () => {
      this.mark(spots, EFFECTS.erupt);
      this.burn(on, hits, "The floor breaks open under you!");
    });
  }

  /** He marks one, who has to be away from the others when it bursts. */
  bleed(targets) {
    const { Graphic } = Common.core, marked = Common.pick(targets), warning = this.warned(MARK.warning), [hits, own] = [MARK.hits, MARK.own].map((range) => this.hard(range));
    const there = () => marked.isRegistered() && marked.getHitpoints() > 0 && ground.inside(marked);
    this.hold(warning + 1);
    this.face(marked);
    animate(this.npc, BOLT.anim);
    this.say("Bleed!");
    marked.sendMessage(`<col=${SKARN.colour}>Skarn's blood mark is on you! Run away from the others before it bursts.</col>`);
    for (const player of this.here()) if (player !== marked) player.sendMessage(`<col=${SKARN.colour}>Skarn's blood mark is on ${marked.getDisplayName()}. Stay away from them!</col>`);
    for (let i = 0; i < warning; i += 2) { const show = () => { if (there()) marked.performGraphicInSlot(2, Graphic.atHeight(EFFECTS.mark, 0)); }; if (i) this.after(i, show); else show(); }
    this.after(warning, () => {
      if (!there()) return;
      const middle = placeOf(marked);
      this.mark(some(FLOOR.filter((at) => between(at, middle) <= MARK.wide), 3), EFFECTS.burst);
      for (const player of this.alive()) {
        if (player === marked) Common.hurt(player, Common.between(...own));
        else if (between(placeOf(player), middle) <= MARK.wide) { Common.hurt(player, Common.between(...hits)); player.sendMessage("The blood mark bursts over you!"); }
      }
    });
  }
}

function attach(api) {
  const dies = { attackAnim: BLOW.anim, deathAnim: FALLS, deathTicks: 4 };
  define(api, NPC, { maxHit: BLOW.most, ...dies });
  define(api, RAGING, { maxHit: Math.round(BLOW.most * RAGE.harder), ...dies });
}

module.exports = { Fight: SkarnFight, attach, cracks, beside, SMASH, RAGE };
