/** Challenge rooms that take a few different skills: the scout's camp, the two ghosts, the dry fountain, the roots and the maze. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Work = require("./Work.Dungeoneering");
const { Challenge, FLOORING } = require("./Challenge.Dungeoneering");
const { turnTile, STEP } = require("./Rooms.Dungeoneering");

const SMITHING = 898, TAKING = 832, REPAIRING = 14566, REACHING = 833;
const HAMMER = 17883, KNIFE = 17754, TINDERBOX = 17678;

/** A Fremennik scout whose camp needs food, axes and bows before the way on is opened. */
const SCOUT = 11001;
const CRATES = [
  { full: [49522, 49523, 49524, 49524, 49524], done: [49525, 49526, 49527, 49527, 49527], job: { skill: "COOKING", what: "cook these fish", move: 897 } },
  { full: [49528, 49529, 49530, 49530, 49530], done: [49531, 49532, 49533, 49533, 49533], job: { skill: "SMITHING", what: "make these battleaxes", needs: HAMMER, move: SMITHING, gfx: 2123 } },
  { full: [49534, 49535, 49536, 49536, 49536], done: [49537, 49538, 49539, 49539, 49539], job: { skill: "FLETCHING", what: "make these bows", needs: KNIFE, move: 1248 } },
];
Things.alsoUses(CRATES.map(({ full, done }) => [full, done]));
class FremennikCamp extends Challenge {
  get solvedText() { return null; }
  arrive() { this.scout = this.spawn(SCOUT, 8, 5, { still: true }); this.left = 3; }
  click(player, id, object) {
    const crate = CRATES.find(({ full }) => full[this.theme] === id);
    if (!crate) return CRATES.some(({ done }) => done[this.theme] === id) && (Common.message(player, "Those are for the camp."), true);
    this.act(player, { ...crate.job, ticks: 3 }, () => {
      if (this.objectAt(...this.spot(object.getLocation()))?.getId() !== object.getId()) return false;
      this.swap(object, crate.done[this.theme]);
      if (--this.left === 0) { this.solve(); this.thank(player); }
    });
    return true;
  }
  thank(player) { this.say(player, SCOUT, "Wonderful! That was the last of it. As I promised, the door is open."); }
  clickNpc(player, id) {
    if (id !== SCOUT) return false;
    if (this.solved) { this.thank(player); return true; }
    this.say(player, SCOUT, "The camp needs cooked fish, battleaxes and bows. Help me with them and I'll open the door. Take what tools you need.");
    for (const tool of [HAMMER, KNIFE]) if (!Work.has(player, tool)) Work.give(player, tool);
    return true;
  }
}

/** A ghost whose grave has been broken into: put everything back the way it was. */
const COFFIN = { shut: [54582, 54571, 40181, 54593, 55465], open: [54583, 54572, 55451, 54594, 55466], blessed: [40172, 40175, 55452, 55463, 55467] };
const BOX = { empty: [54587, 54576, 55453, 54598, 55468], full: [40173, 40180, 55454, 55464, 55469] };
const POT = { broken: [54588, 54577, 55455, 54599, 55470], mended: [54589, 54578, 55456, 54600, 55471] };
const PILLAR = { broken: [54591, 54580, 55457, 54602, 55472], mended: [54592, 54581, 55458, 54603, 55473] };
const GHOST = 11246, ANTIQUE_RING = 19879;
Things.alsoUses(Object.values(COFFIN), Object.values(BOX), Object.values(POT), Object.values(PILLAR));
class UnhappyGhost extends Challenge {
  get solvedText() { return "The ghost seems to be at peace, and you hear the doors unlock."; }
  arrive() {
    this.floor.populate(this.room);
    this.floor.drop(ANTIQUE_RING, 1, this.tile(5, 9));
    this.ghost = this.spawn(GHOST, 6, 9);
    this.left = 5;
  }
  tick(now) { if (!this.solved && now % 8 === 0) this.ghost.performAnimation(new Common.core.Animation(860)); }
  clickNpc(player, id) { if (id !== GHOST) return false; this.say(player, GHOST, this.solved ? "Woooo! Wooo woo wooooo." : "Woooo wooooo woooooooo wooo..."); return true; }
  click(player, id, object) {
    const here = (row) => row[this.theme] === id;
    const next = (row) => { this.swap(object, row[this.theme]); if (--this.left === 0) this.solve(); };
    const mend = (what, row) => this.act(player, { skill: "CONSTRUCTION", what: `mend this ${what}`, anim: REPAIRING, ticks: 4 }, () => next(row));
    if (here(PILLAR.broken)) mend("pillar", PILLAR.mended);
    else if (here(POT.broken)) mend("pot", POT.mended);
    else if (here(BOX.empty)) this.act(player, { what: "put in here", needs: ANTIQUE_RING, move: REACHING, ticks: 3 }, () => { Work.take(player, ANTIQUE_RING); next(BOX.full); });
    else if (here(COFFIN.shut)) this.act(player, { skill: "THIEVING", what: "unlock this coffin", move: REACHING, ticks: 3 }, () => next(COFFIN.open));
    else if (here(COFFIN.open)) this.act(player, { skill: "PRAYER", what: "bless these remains", move: 645, ticks: 3 }, () => next(COFFIN.blessed));
    else return false;
    return true;
  }
}

/** A poltergeist that only incense of the dead man's own herb drives off his sarcophagus. */
const POLTERGEIST = 11245, HERBS = [19653, 19654, 19655, 19656, 19657, 19658], CONSECRATED = 19659;
const CENSER = { empty: [0, 54095, 54096, 54097, 39847], full: [0, 54099, 54100, 54101, 39850], lit: [0, 54103, 54104, 54105, 39851] };
const TOMB = { shut: [0, 54079, 54080, 54081, 39526], open: [0, 54083, 54084, 54085, 39840] };
Things.alsoUses(Object.values(CENSER), Object.values(TOMB));
class Poltergeist extends Challenge {
  get solvedText() { return "The sarcophagus opens, and with it the doors."; }
  arrive() {
    this.floor.populate(this.room);
    this.ghost = this.spawn(POLTERGEIST, 5, 5, { still: true });
    this.corner = 0;
    this.herb = Common.pick(HERBS);
    this.lit = 0;
  }
  tick() {
    if (this.lit >= 4) return;
    const corners = [[5, 5], [5, 10], [10, 10], [10, 5]], to = this.tile(...corners[this.corner]), at = this.ghost.getLocation();
    if (at.equals(to)) { this.corner = (this.corner + 1) % 4; return; }
    Common.walk(this.ghost, Math.sign(to.getX() - at.getX()), Math.sign(to.getY() - at.getY()));
  }
  click(player, id, object, option) {
    const here = (row) => row[this.theme] === id;
    if (here(TOMB.shut) && option === "Read") Common.message(player, `It says: "Here lies Leif, honoured after his death for the discovery of ${Work.nameOf(this.herb).toLowerCase()}."`);
    else if (here(TOMB.shut)) {
      if (this.lit < 4) { Common.message(player, "The poltergeist won't let you near it."); this.sting(player, 0.1); }
      else this.act(player, { skill: "THIEVING", what: "open the sarcophagus", move: REACHING, ticks: 3 }, () => { this.swap(object, TOMB.open[this.theme]); this.solve(); });
    } else if (here(CENSER.empty)) Common.message(player, "Something could be burned in this censer.");
    else if (here(CENSER.full)) this.act(player, { skill: "FIREMAKING", what: "light this", needs: TINDERBOX, move: 733 }, () => {
      this.swap(object, CENSER.lit[this.theme]);
      if (++this.lit === 4) { this.floor.dismiss(this.ghost); this.tell("With a last howl, the poltergeist is gone."); }
    });
    else if (option === "Harvest") {
      if (!Work.skilled(player, "HERBLORE", this.need("HERBLORE"), "tell these herbs apart")) return true;
      Work.pickItem(player, "Which herb do you pick?", HERBS, (herb) => this.inside(player) && this.act(player, { skill: "HERBLORE", what: "pick these", move: 2282, paid: herb === this.herb }, () => {
        if (herb === this.herb) Work.give(player, herb);
        else { Common.message(player, "The poltergeist doesn't care for this one, and lets you know."); this.sting(player, 0.3); }
      }));
    } else return false;
    return true;
  }
  /** Herbs are blessed in the pack. */
  item(player, id) {
    if (!HERBS.includes(id)) return false;
    this.act(player, { skill: "PRAYER", what: "bless these herbs", move: 645 }, () => { if (!Work.has(player, id)) return false; Work.take(player, id); Work.give(player, CONSECRATED); Common.message(player, "You bless the herbs."); });
    return true;
  }
  useItem(player, item, id, object) {
    if (id !== CENSER.empty[this.theme]) return false;
    if (item !== CONSECRATED) { Common.message(player, "The herbs that go in here have to be blessed first."); return true; }
    this.act(player, { move: REACHING, ticks: 1 }, () => { if (!Work.has(player, item)) return false; Work.take(player, item); this.swap(object, CENSER.full[this.theme]); });
    return true;
  }
}

/** A fountain whose four channels are blocked or broken off. */
const FOUNTAIN = [54114, 54115, 54116, 54117, 37203];
const PILLARS = { whole: [54118, 54119, 54120, 54121, 37204], broken: [54122, 54123, 54124, 54125, 37207], mended: [54126, 54127, 54128, 54129, 37219] };
const RUBBLE = { dry: [54130, 54131, 54132, 54133, 37220], wet: [54138, 54139, 54140, 54141, 37232], clearDry: [54134, 54135, 54136, 54137, 37229], clearWet: [54142, 54143, 54144, 54145, 37249] };
const CHANNEL = { straight: [[54146, 54147, 54148, 54149, 37250], [54150, 54151, 54152, 54153, 37251]], corner: [[54154, 54155, 54156, 54157, 37252], [54158, 54159, 54160, 54161, 37253]] };
Things.alsoUses(FOUNTAIN, Object.values(PILLARS), Object.values(RUBBLE), CHANNEL.straight, CHANNEL.corner);
const [W, N, E, S] = [0, 1, 2, 3];
/** How far a corner piece is turned to join two sides. */
const cornerTurn = (a, b) => [[S, W], [W, N], [N, E], [E, S]].findIndex(([p, q]) => (a === p && b === q) || (a === q && b === p));

/**
 * A channel from the pillar at 5,5 to the fountain in the middle: a wandering way north through a strip
 * two wide and three high, out at its east side. Each piece says which sides it joins.
 */
function drawChannel(random = Common.below) {
  for (;;) {
    const way = [[0, 0]], sides = [], used = new Set(["0,0"]);
    let from = S;
    for (;;) {
      const [x, y] = way.at(-1);
      const ways = [[W, -1, 0], [N, 0, 1], [E, 1, 0], [S, 0, -1]].filter(([side, dx, dy]) => (x + dx === 2 ? side === E && y > 0 : x + dx >= 0 && y + dy >= 0 && y + dy <= 2 && !used.has(`${x + dx},${y + dy}`)));
      if (!ways.length) break;
      const [side, dx, dy] = ways[random(ways.length)];
      sides.push([from, side]);
      if (x + dx === 2) return way.map(([px, py], i) => ({ x: 5 + px, y: 6 + py, joins: sides[i] }));
      way.push([x + dx, y + dy]);
      used.add(`${x + dx},${y + dy}`);
      from = (side + 2) & 3;
    }
  }
}
class ReturnTheFlow extends Challenge {
  get solvedText() { return "Water runs into the fountain again, and you hear the doors unlock."; }
  arrive() {
    for (const rubble of this.find(RUBBLE.dry[this.theme])) this.floor.remove(rubble);
    const mirrored = Common.oneIn(2);
    this.channels = [0, 1, 2, 3].map((turn) => {
      let pieces = drawChannel();
      if (mirrored) pieces = pieces.map(({ x, y, joins }) => ({ x: y, y: x, joins: joins.map((side) => [S, E, N, W][side]) }));
      const [px, py] = turnTile(5, 5, turn);
      const straight = pieces.filter(({ joins: [a, b] }) => ((a - b) & 1) === 0);
      const blocked = straight.length && Common.oneIn(2) ? Common.pick(straight) : null;
      const channel = {
        broken: Common.oneIn(2), at: [px, py],
        pieces: pieces.map((piece) => {
          const [x, y] = turnTile(piece.x, piece.y, turn), joins = piece.joins.map((side) => (side + turn) & 3), corner = ((joins[0] - joins[1]) & 1) === 1;
          return { x, y, corner, face: corner ? cornerTurn(...joins) : joins.includes(N) ? 1 : 0, blocked: piece === blocked, cleared: false, wet: null };
        }),
      };
      const out = pieces[0].joins[0] === S ? N : E;
      this.put(channel.broken ? PILLARS.broken[this.theme] : PILLARS.whole[this.theme], px, py, ([2, 3, 0, 1][out] + turn) & 3);
      return channel;
    });
    if (!this.channels.some((channel) => this.trouble(channel))) this.channels[0].broken = true, this.put(PILLARS.broken[this.theme], ...this.channels[0].at, this.spotFace(this.channels[0]));
    this.draw();
    this.floor.populate(this.room);
  }
  spotFace({ at }) { return (this.objectAt(...at).getFace() - this.room.turn) & 3; }
  trouble({ broken, pieces }) { return broken || pieces.some((piece) => piece.blocked); }
  /** Shows how far the water gets. */
  draw() {
    for (const { broken, pieces } of this.channels) {
      let wet = !broken;
      for (const piece of pieces) {
        const state = `${wet}${piece.blocked}${piece.cleared}`;
        if (piece.wet !== state) {
          piece.wet = state;
          const water = wet && !piece.blocked;
          this.put(CHANNEL[piece.corner ? "corner" : "straight"][water ? 1 : 0][this.theme], piece.x, piece.y, piece.face, FLOORING);
          if (piece.blocked) this.put(RUBBLE[wet ? "wet" : "dry"][this.theme], piece.x, piece.y, piece.face);
          else if (piece.cleared) this.put(RUBBLE[wet ? "clearWet" : "clearDry"][this.theme], piece.x, piece.y, piece.face);
        }
        wet &&= !piece.blocked;
      }
    }
    if (this.channels.every((channel) => !this.trouble(channel))) { this.put(FOUNTAIN[this.theme], 7, 7); this.solve(); }
  }
  click(player, id, object) {
    const [x, y] = this.spot(object.getLocation());
    if (id === RUBBLE.dry[this.theme] || id === RUBBLE.wet[this.theme]) {
      const piece = this.channels.flatMap(({ pieces }) => pieces).find((one) => one.x === x && one.y === y);
      if (piece) this.act(player, { skill: "MINING", what: "clear this rubble", tool: "pickaxe", ticks: 4 }, () => { if (!piece.blocked) return false; piece.blocked = false; piece.cleared = true; this.draw(); });
      return true;
    }
    if (id !== PILLARS.broken[this.theme]) return false;
    const channel = this.channels.find(({ at }) => at[0] === x && at[1] === y);
    if (channel) this.act(player, { skill: "CONSTRUCTION", what: "mend this pillar", anim: REPAIRING, ticks: 3 }, () => { if (!channel.broken) return false; channel.broken = false; this.swap(object, PILLARS.mended[this.theme]); this.draw(); });
    return true;
  }
}

/** Plants that change colour. The small ones only come out while they match the big one, whose roots hold the doors shut. */
const LEAVES = [35838, 35839, 35842, 35847, 35849];
const PLANTS = [
  [[35507, 35520], [35523, 35525], [35562, 35568], [35569, 35576]], // the big one: blue, purple, red, yellow, and each on its way to the next
  [[35577, 35588], [35602, 35604], [35606, 35609], [35611, 35613]], [[35616, 35625], [35655, 35685], [35689, 35708], [35709, 35712]],
  [[35715, 35718], [35719, 35720], [35734, 35739], [35778, 35780]], [[35799, 35800], [35804, 35808], [35809, 35812], [35830, 35835]],
];
Things.alsoUses(LEAVES, PLANTS);
class FlowerRoots extends Challenge {
  get solvedText() { return "The roots let go of the doors."; }
  arrive() {
    this.floor.populate(this.room);
    this.plants = [];
    PLANTS.forEach((colours, kind) => colours.forEach(([id], colour) => { for (const object of this.find(id)) this.plants.push({ object, kind, colour, busy: false }); }));
    this.big = this.plants.find(({ kind }) => kind === 0);
  }
  tick(now) {
    if (this.solved || (now % 6 !== 0 && now % 6 !== 3)) return;
    const odd = Math.floor(now / 6) % 2 === 1;
    for (const plant of this.plants) {
      if (plant.busy || (plant.kind && !odd)) continue;
      if (now % 6 === 0) { plant.object = this.swap(plant.object, PLANTS[plant.kind][plant.colour][1]); plant.colour = (plant.colour + 1) % 4; }
      else plant.object = this.swap(plant.object, PLANTS[plant.kind][plant.colour][0]);
    }
  }
  click(player, id, object) {
    const plant = this.plants.find((one) => one.object.getLocation().equals(object.getLocation()));
    if (!plant || this.solved) return false;
    if (plant === this.big) {
      this.act(player, { skill: "FARMING", what: "pull this plant out", move: 2273, ticks: 3 }, () => {
        for (const one of this.plants) this.floor.remove(one.object);
        for (const leaves of LEAVES.flatMap((one) => this.find(one))) this.floor.remove(leaves);
        this.solve();
      });
      return true;
    }
    if (plant.colour !== this.big.colour) { Common.message(player, "The plant lashes out at you. It isn't the same colour as the big one."); this.sting(player, 0.15); return true; }
    plant.busy = true;
    this.act(player, { skill: "WOODCUTTING", what: "chop this plant", tool: "hatchet", ticks: 4 }, () => { this.plants.splice(this.plants.indexOf(plant), 1); this.floor.remove(plant.object); });
    Common.later(5, () => { plant.busy = false; });
    return true;
  }
}

/** A maze of barriers. The lever starts a clock: get to the chest in the middle before the air goes bad. */
const BARRIER = 49341, SWITCH = [49351, 49352, 49353, 54409, 49353], SWITCHED = [49384, 49385, 49386, 49386, 49386];
const BLOCKS = [[49370, 49371, 49372, 49373, 49374], [49360, 49361, 49362, 49363, 49364], [49365, 49366, 49367, 49368, 49369], [54412, 54413, 54414, 54415, 54416], [55853, 55854, 55855, 55856, 55857]];
const CLOCK = 80, TOXIN_EVERY = 5, DEAD_ENDS = 14;
Things.alsoUses(BLOCKS, BARRIER, SWITCH, SWITCHED);
/** What the map says of a tile that is filled, whatever walls stand along its sides. */
const FILLED = 0x100 | 0x40000 | 0x200000;
class ToxinMaze extends Challenge {
  get solvedText() { return "The chest in the middle and the doors unlock. Something under the floor starts to tick."; }
  arrive() {
    // Which way each barrier lets people through, by the tile it stands on.
    this.gates = new Map(this.find(BARRIER, 0).map((gate) => [this.spot(gate.getLocation()).join(), (gate.getFace() - this.room.turn) & 3]));
    this.chestAt = [8, 8];
    const [chest] = this.find(Things.CHEST[this.theme]);
    if (chest) this.chestAt = this.spot(chest.getLocation());
    this.blocks = new Map();
    const hall = this.reach(false);
    this.entrances = new Set([...this.gates].filter(([key, side]) => { const [x, y] = key.split(",").map(Number); return hall.has(key) || hall.has(`${x + STEP[side][0]},${y + STEP[side][1]}`); }).map(([key]) => key));
    const goals = [this.beside(this.chestAt), ...this.room.doors.map(({ side }) => [this.inward((side - this.room.turn) & 3)])];
    const inner = [];
    for (let x = 1; x < 15; x++) for (let y = 1; y < 15; y++) if (this.open(x, y) && !hall.has(`${x},${y}`) && !this.touchesGate(x, y)) inner.push([x, y]);
    while (inner.length && this.blocks.size < DEAD_ENDS) {
      const [[x, y]] = inner.splice(Common.below(inner.length), 1);
      if ([...this.blocks.keys()].some((key) => { const [bx, by] = key.split(",").map(Number); return Math.max(Math.abs(bx - x), Math.abs(by - y)) < 2; })) continue;
      if (goals.some((tiles) => tiles.some(([gx, gy]) => gx === x && gy === y))) continue;
      this.blocks.set(`${x},${y}`, null);
      const reached = this.reach();
      if (!goals.every((tiles) => tiles.some((tile) => reached.has(tile.join())))) this.blocks.delete(`${x},${y}`);
    }
    for (const key of this.blocks.keys()) this.blocks.set(key, this.put(Common.pick(BLOCKS[this.theme]), ...key.split(",").map(Number)));
  }
  open(x, y) { return !(this.floor.area.getClip(this.tile(x, y)) & FILLED) && !this.objectAt(x, y); }
  inward(side) { return [[1, 7], [7, 14], [14, 7], [7, 1]][side]; }
  beside([x, y]) { return STEP.map(([dx, dy]) => [x + dx, y + dy]); }
  touchesGate(x, y) { return [...this.gates].some(([key, side]) => { const [gx, gy] = key.split(",").map(Number); return (gx === x && gy === y) || (gx + STEP[side][0] === x && gy + STEP[side][1] === y); }); }
  /** Every tile that can be got to from the way in, with or without going through barriers, but not past what blocks the maze. */
  reach(through = true) {
    const { RegionManager } = Common.core, open = [[7, 1]], seen = new Set(["7,1"]);
    const gate = (x, y, side) => this.gates.get(`${x},${y}`) === side || this.gates.get(`${x + STEP[side][0]},${y + STEP[side][1]}`) === ((side + 2) & 3);
    while (open.length) {
      const [x, y] = open.pop();
      STEP.forEach(([dx, dy], side) => {
        const next = [x + dx, y + dy], key = next.join();
        if (seen.has(key) || this.blocks.has(key) || next.some((one) => one < 1 || one > 14)) return;
        if (!(through && gate(x, y, side)) && !RegionManager.canMovestart(this.tile(x, y), this.tile(...next), 1, 1, this.floor.area)) return;
        seen.add(key);
        open.push(next);
      });
    }
    return seen;
  }
  click(player, id, object) {
    if (id === SWITCHED[this.theme]) { Common.message(player, "It's already down."); return true; }
    if (id === SWITCH[this.theme]) {
      this.act(player, { move: 2140, ticks: 1 }, () => {
        if (this.solved) return;
        this.swap(object, SWITCHED[this.theme]);
        this.clock = CLOCK;
        this.solve();
      });
      return true;
    }
    if (object.getType() === 0 && this.gates.has(this.spot(object.getLocation()).join())) { this.pass(player, object); return true; }
    if (id !== Things.CHEST[this.theme] || this.opened) return false;
    if (!this.solved) { Common.message(player, "The chest is locked. There must be a lever somewhere."); return true; }
    this.act(player, { move: 536, ticks: 1 }, () => {
      if (this.opened) return false;
      this.opened = true;
      this.tell(this.clock > 0 ? "The ticking under the floor stops." : "The air clears.");
      for (const block of this.blocks.values()) this.floor.remove(block);
      this.swap(object, Things.OPEN_CHEST[this.theme]);
      if (this.clock > 0) require("./Gathering.Dungeoneering").lootChest(player, this.floor, Common.below(10));
      else Common.message(player, "You open the chest, but there's nothing in it.");
    });
    return true;
  }
  pass(player, object) {
    if (!this.solved && this.entrances.has(this.spot(object.getLocation()).join())) return Common.message(player, "The barrier won't let you through. What could that lever be for?");
    const [dx, dy] = STEP[object.getFace()], here = object.getLocation(), there = here.transform(dx, dy), at = player.getLocation();
    const to = at.equals(here) ? there : at.equals(there) ? here : null;
    if (!to) return;
    this.act(player, { gfx: 2609, ticks: 1 }, () => { player.moveTo(to); });
  }
  tick() {
    if (!this.solved || this.opened) return;
    this.clock--;
    if ([60, 40, 20].includes(this.clock)) this.tell(`The ticking goes on. You have about ${Math.round(this.clock * 0.6)} seconds left.`);
    if (this.clock === 0) this.tell("A toxin starts to fill the room...");
    if (this.clock <= 0 && this.clock % TOXIN_EVERY === 0) for (const player of this.players) { Common.message(player, "The air hurts your lungs."); Common.hurt(player, Math.ceil(Common.fullHealth(player) * 0.1)); }
  }
}

module.exports = { camp: FremennikCamp, ghost: UnhappyGhost, poltergeist: Poltergeist, flow: ReturnTheFlow, roots: FlowerRoots, maze: ToxinMaze, drawChannel };
