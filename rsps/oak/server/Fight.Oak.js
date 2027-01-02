/** One Hollow Oak: it sleeps until somebody chops it, then its bark is cut and its roots are burnt in turn while branches fall, and at the end it is down. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Board = require("./Board.Oak");
const Rules = require("./Rules.Oak");
const { TREE, SIZE, NPCS, WAY_OUT, MOVES, EFFECTS, middle, away } = require("./Place.Oak");

const GOLD = "a87800", TINDERBOXES = [590, 2946], LIGHTS = 733;
/** Ticks it takes to wake, to fall, and for a root to burn down; the sounds of a fire that is lit and of a tree that falls. */
const WAKES = 5, LIES = 6, BURNS = 4, LIT = 2597, DOWN = 2734;
/** How far from the oak roots come up, and from how high a branch comes down. */
const ROOTS = [2, 4], HIGH = 220;

const animate = (mobile, id) => mobile.performAnimation(new Common.core.Animation(id));
const sound = (player, id) => player.getPacketSender().sendSoundEffect(id, 1, 0, 1);
/** What somebody chops with, as the game's own trees count it: in the hand, in the pack or kept by their pet. */
function axeOf(player) {
  const query = { player, axe: null };
  Common.api.emitCustomEvent("woodcutting:axe", query);
  return query.axe;
}
const hasFire = (player) => TINDERBOXES.some((id) => player.getInventory().contains(id));

class Fight {
  /** `area`: the copy it stands in (Area.Oak.js). `done(tally)`: it is down, and this is who did how much. */
  constructor(area, done) {
    Object.assign(this, { area, done, part: -1, ticks: 0, left: 0, count: 0, roots: [], jobs: new Map(), tally: new Map(), waking: false, over: false });
    this.tree = area.spawn(NPCS.asleep, TREE);
    area.spawn(NPCS.wayOut, WAY_OUT);
  }
  get asleep() { return !this.waking; }
  get going() { return this.part >= 0 && !this.over && !this.area.isDestroyed(); }
  get now() { return Rules.PARTS[this.part]; }
  here() { return this.area.everybody(); }
  alive() { return this.here().filter((player) => player.getHitpoints() > 0); }
  tell(text) { for (const player of this.here()) player.sendMessage(`<col=${GOLD}>${text}</col>`); }
  after(ticks, action) { Common.later(ticks, () => { if (!this.over && !this.area.isDestroyed()) action(); }); }
  mark(places, id) {
    const light = new Common.core.Graphic(id);
    for (const player of this.here()) for (const [x, y] of places) player.getPacketSender().sendGraphic(light, this.area.at(x, y));
  }

  /** Somebody chops it while it sleeps: from now on nobody else can come in. */
  wake(player) {
    this.waking = true;
    this.count = this.here().length;
    this.tell(`${player.getDisplayName()} wakes the Hollow Oak!`);
    this.tree.setNpcTransformationId(NPCS.tree[0]);
    animate(this.tree, MOVES.wakes);
    this.after(WAKES, () => this.begin(0));
  }
  begin(part) {
    Object.assign(this, { part, left: Rules.amount(part, this.count), falls: this.ticks + 5 });
    for (const player of [...this.jobs.keys()]) this.stop(player);
    if (this.now.job === "burn") this.grow(this.left);
    else if (part) this.tree.setNpcTransformationId(NPCS.tree[part / 2]);
    this.tell(this.now.says);
  }
  next() { if (this.part + 1 < Rules.PARTS.length) this.begin(this.part + 1); else this.fall(); }

  // ---- its roots ----

  /** Where a root has room: near the oak but not behind it, where nobody would see it, on a tile one can stand on, and not beside another one or under somebody. */
  grow(count) {
    const taken = this.here().map((player) => this.area.placeOf(player)), free = [], far = ROOTS[1] + SIZE;
    for (let x = middle[0] - far; x <= middle[0] + far; x++) for (let y = middle[1] - far; y < TREE[1] + SIZE; y++) {
      const from = away([x, y]);
      if (from >= ROOTS[0] && from <= ROOTS[1] && this.area.open(x, y)) free.push([x, y]);
    }
    const apart = (one, other, least) => Math.max(Math.abs(one[0] - other[0]), Math.abs(one[1] - other[1])) >= least;
    for (let i = 0; i < count && free.length; i++) {
      const roomy = free.filter((at) => taken.every((other) => apart(at, other, 3))), at = Common.pick(roomy.length ? roomy : free);
      free.splice(free.indexOf(at), 1);
      taken.push(at);
      const npc = this.area.spawn(NPCS.root, at);
      this.roots.push({ npc, at, burning: false });
      animate(npc, MOVES.rises);
    }
    // However little room there is, there are never more to burn than stand there.
    this.left = this.roots.length;
  }
  /** One burns, and is gone a little later. */
  light(root) {
    root.burning = true;
    const { flame } = require("../worldboss/Place.WorldBoss").EFFECTS;
    for (const tick of [0, 2]) { if (tick) this.after(tick, () => this.mark([root.at], flame)); else this.mark([root.at], flame); }
    this.after(BURNS, () => { this.mark([root.at], EFFECTS.root); this.clear(root); });
  }
  clear(root) {
    this.roots = this.roots.filter((one) => one !== root);
    this.area.dismiss(root.npc);
  }

  // ---- who does what ----

  click(player, npc) {
    if (this.over || !this.area.counts(player)) return;
    if (this.asleep) {
      if (!axeOf(player)) return void player.sendMessage("You need an axe that you can use.");
      return void this.wake(player);
    }
    if (this.part < 0) return;
    const root = this.roots.find((one) => one.npc === npc), job = root ? "burn" : "chop";
    if (job !== this.now.job) return void player.sendMessage("The bark is as hard as iron while it has roots. Burn them first.");
    if (root?.burning) return void player.sendMessage("That root is burning already.");
    const [x, y] = this.area.placeOf(player);
    this.jobs.set(player, { job, root, x, y, wait: Rules.TRY[job] });
    this.move(player, job);
  }
  /** The movement of their work, or the word that they have nothing to do it with. */
  move(player, job) {
    const axe = job === "chop" && axeOf(player);
    if (job === "chop" ? !axe : !hasFire(player)) { this.stop(player); player.sendMessage(job === "chop" ? "You need an axe that you can use." : "You need a tinderbox."); return null; }
    animate(player, axe ? axe.animationId : LIGHTS);
    return axe || true;
  }
  stop(player) {
    if (!this.jobs.delete(player) || !player.isRegistered()) return;
    player.performAnimation(Common.core.Animation.DEFAULT_RESET_ANIMATION);
  }
  toil() {
    for (const [player, mine] of [...this.jobs]) {
      if (!this.going) return;
      if (this.jobs.get(player) !== mine) continue; // the part is over, and with it the work of all
      const [x, y] = this.area.placeOf(player);
      if (!player.isRegistered() || player.getPrivateArea() !== this.area || x !== mine.x || y !== mine.y || player.getHitpoints() <= 0) { this.jobs.delete(player); continue; }
      if (mine.root?.burning) { this.stop(player); continue; }
      if (--mine.wait > 0) continue;
      mine.wait = Rules.TRY[mine.job];
      const tool = this.move(player, mine.job);
      if (!tool) continue;
      const chance = mine.job === "chop" ? Rules.chopChance(Common.levelNow(player, "WOODCUTTING"), tool.tier) : Rules.burnChance(Common.levelNow(player, "FIREMAKING"));
      if (Math.random() < chance) this.did(player, mine);
    }
  }
  did(player, { job, root, x, y }) {
    const name = player.getUsername();
    this.tally.set(name, (this.tally.get(name) ?? 0) + Rules.WORK[job]);
    this.left--;
    Common.xp(player, job === "chop" ? "WOODCUTTING" : "FIREMAKING", Rules.XP[job]);
    if (root) { this.light(root); sound(player, LIT); this.stop(player); } else this.mark([[x, y]], EFFECTS.chips);
    if (this.left <= 0) this.next();
  }

  // ---- its branches ----

  /** One comes down where each of them stands, and one more somewhere beside the oak. */
  shake() {
    this.falls = this.ticks + Rules.FALLS[this.part];
    const places = this.alive().map((player) => this.area.placeOf(player)), more = [Common.between(-4, 4), Common.between(-4, 4)].map((n, i) => middle[i] + n);
    if (!places.length) return;
    if (away(more) > 0 && this.area.open(...more)) places.push(more);
    const { shadow } = require("../worldboss/Place.WorldBoss").EFFECTS, { Projectile } = Common.core, from = this.area.at(...middle);
    animate(this.tree, MOVES.heaves);
    this.mark(places, shadow);
    this.after(2, () => {
      this.mark(places, shadow);
      for (const [x, y] of places) new Projectile(from, this.area.at(x, y), null, EFFECTS.branch, 0, (Rules.WARNING - 2) * 30 - 4, HIGH, 0, this.area).sendProjectile();
    });
    this.after(Rules.WARNING, () => {
      this.mark(places, EFFECTS.crash);
      for (const player of this.alive()) {
        const [x, y] = this.area.placeOf(player);
        if (!places.some((at) => Math.max(Math.abs(at[0] - x), Math.abs(at[1] - y)) <= Rules.REACH)) continue;
        this.stop(player);
        const full = Common.fullHealth(player);
        Common.hurt(player, Common.between(...Rules.HURTS.map((part) => Math.max(1, Math.round(full * part)))));
        player.sendMessage("A branch hits you! Step out of the dark circles.");
      }
    });
  }

  // ---- how it goes on ----

  /** Somebody is gone, in whatever way: what is left is for those who are still here. */
  gone(player) {
    this.jobs.delete(player);
    Board.hide(player);
    const now = this.here().length;
    if (this.asleep || this.over || !now || now >= this.count) return;
    const before = this.count;
    this.count = now;
    if (this.part < 0) return;
    const left = Math.max(1, Rules.fewer(this.left, before, now));
    if (this.now.job === "burn") for (const root of this.roots.filter(({ burning }) => !burning).slice(left)) this.clear(root);
    this.left = Math.min(this.left, left);
  }
  board() {
    const chop = this.now.job === "chop", part = Rules.health(this.part, Math.min(this.left, Rules.amount(this.part, this.count)), this.count);
    const shown = { part, count: `${Math.max(1, Math.round(part * 100))}%`, line: `Part ${this.part + 1} of ${Rules.PARTS.length}: ${chop ? "chop the bark" : `burn the roots, ${this.left} left`}` };
    for (const player of this.here()) Board.show(player, shown);
  }
  tick() {
    this.ticks++;
    if (!this.going) return;
    this.toil();
    if (!this.going) return;
    if (this.ticks >= this.falls) this.shake();
    this.board();
  }
  fall() {
    this.over = true;
    for (const player of [...this.jobs.keys()]) this.stop(player);
    for (const root of [...this.roots]) this.clear(root);
    animate(this.tree, MOVES.falls);
    for (const player of this.here()) { Board.hide(player); sound(player, DOWN); }
    Common.later(LIES, () => { if (!this.area.isDestroyed()) this.tree.setNpcTransformationId(NPCS.fallen); });
    this.tell("The Hollow Oak is down! The hollow trunk leads back out.");
    this.done(this.tally);
  }
}

module.exports = { Fight, axeOf, hasFire };
