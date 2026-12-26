/** Challenge rooms about moving things to where they belong: tiles, blocks, statues, light and a hungry ferret. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Work = require("./Work.Dungeoneering");
const { Challenge, FLOORING } = require("./Challenge.Dungeoneering");

const around = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];

/** Twenty-five tiles, green or yellow; pressing one turns it and its neighbours over. They have to match. */
const GREEN = 49638, YELLOW = 49642;
Things.alsoUses(GREEN, YELLOW);
class FlipTiles extends Challenge {
  get solvedText() { return "The last tile turns over and you hear a click. The doors are unlocked."; }
  arrive() {
    this.floor.populate(this.room);
    // Turning over some of them from the end backwards means there's always a way.
    this.green = Array.from({ length: 5 }, () => Array(5).fill(true));
    do for (let i = 0; i < 12; i++) this.turn(Common.below(5), Common.below(5), true, false); while (this.even());
    this.tiles = this.green.map((column, x) => column.map((green, y) => this.put(green ? GREEN : YELLOW, 5 + x, 5 + y, 0, FLOORING)));
  }
  even() { return this.green.flat().every((one) => one === this.green[0][0]); }
  turn(x, y, neighbours, show = true) {
    for (const [dx, dy] of neighbours ? around : [[0, 0]]) {
      const tx = x + dx, ty = y + dy;
      if (tx < 0 || ty < 0 || tx > 4 || ty > 4) continue;
      const now = this.green[tx][ty] = !this.green[tx][ty];
      if (!show) continue;
      this.floor.animateObject(this.tiles[tx][ty], now ? 13781 : 13782);
      Common.later(1, () => { if (!this.floor.ended) this.tiles[tx][ty] = this.put(this.green[tx][ty] ? GREEN : YELLOW, 5 + tx, 5 + ty, 0, FLOORING); });
    }
  }
  click(player, id, object, option) {
    if (id !== GREEN && id !== YELLOW) return false;
    const [x, y] = this.spot(object.getLocation()), force = /force/i.test(option ?? "");
    this.act(player, force ? { anim: 13695, ticks: 1 } : { move: 7660, ticks: 1 }, () => {
      this.turn(x - 5, y - 5, !force);
      if (force) { Common.message(player, "You force the tile over by itself, and the energy it lets go hurts you."); this.sting(player, 0.2); }
      if (this.even()) this.solve();
    });
    return true;
  }
}

/** Five levers that have to be down together, a few seconds from the first to the last. */
const LEVERS = [49381, 49382, 49383, 54333, 33675], PULLED = [49384, 49385, 49386, 49386, 49386];
Things.alsoUses(LEVERS, PULLED);
class Levers extends Challenge {
  get solvedText() { return "As the last lever goes down you hear a click. The doors are unlocked."; }
  arrive() { this.floor.populate(this.room); this.down = new Map(); this.left = 0; }
  click(player, id, object) {
    if (id === PULLED[this.theme]) { Common.message(player, "This one is already down."); return true; }
    if (id !== LEVERS[this.theme]) return false;
    if (this.solved) { Common.message(player, "The lever doesn't do anything any more."); return true; }
    this.act(player, { move: 2140, ticks: 1 }, () => {
      const key = object.getLocation().toString();
      if (this.down.has(key)) return;
      // One player gets the time to run all the way round; a party has to spread out.
      if (!this.down.size) { const people = Math.max(1, this.floor.players.length); this.left = 6 - people + Math.floor((people === 1 ? 23 : 20) / people); }
      this.down.set(key, object);
      this.swap(object, PULLED[this.theme]);
      if (this.down.size === 5) this.solve();
    });
    return true;
  }
  tick() {
    if (this.solved || !this.down.size || --this.left > 0) return;
    for (const lever of this.down.values()) this.swap(lever, LEVERS[this.theme]);
    this.down.clear();
    this.tell("You hear a loud noise, and all the levers go back up.");
    const middle = this.tile(7, 8);
    for (const player of this.players) {
      if (Common.gap(player.getLocation(), 1, middle, 1) <= 2) continue;
      Common.show(player, 2759);
      Common.animate(player, 13694);
      this.sting(player, 0.3);
    }
  }
}

/** Four plain blocks to colour and push, each into the recess of its colour. */
const SHELVES = [35243, 35242, 35241, 35245, 35246], BLOCKS = [13024, 13029, 13034, 13039, 13044];
const RECESSES = [[5, 10], [10, 10], [10, 5], [5, 5]], COLOURS = ["Blue", "Green", "Yellow", "Violet"], VIAL = 19869;
Things.alsoUses(SHELVES);
class ColouredRecess extends Challenge {
  arrive() {
    this.floor.populate(this.room);
    this.blocks = [];
    while (this.blocks.length < 4) {
      const [x, y] = [Common.between(5, 10), Common.between(5, 10)];
      if (RECESSES.some(([rx, ry]) => rx === x && ry === y) || !this.floor.free(this.tile(x, y)) || this.blocks.some((block) => block.getLocation().equals(this.tile(x, y)))) continue;
      const block = this.spawn(BLOCKS[this.theme], x, y, { still: true });
      block.dungeonColour = null;
      this.blocks.push(block);
    }
  }
  click(player, id) {
    if (id !== SHELVES[this.theme]) return false;
    Work.ask(player, "Which vial do you take?", COLOURS.map((colour, i) => [`The ${colour.toLowerCase()} one`, () => {
      if (!this.inside(player)) return;
      if (Common.oneIn(5)) { Common.message(player, "The vial blows up in your hand."); return this.sting(player, 0.25); }
      Work.move(player, 832);
      Work.give(player, VIAL + 2 * i);
    }]));
    return true;
  }
  clickNpc(player, id, npc, option) {
    if (!this.blocks.includes(npc)) return false;
    this.shove(player, npc, option === "Pull", (x, y) => x >= 4 && x <= 11 && y >= 4 && y <= 11);
    return true;
  }
  useItemOnNpc(player, item, npc) {
    const colour = (item - VIAL) / 2;
    if (!this.blocks.includes(npc) || !COLOURS[colour]) return false;
    if (npc.dungeonColour !== null) Common.message(player, "This block already has a colour.");
    else if (this.blocks.some((block) => block.dungeonColour === colour)) Common.message(player, "There's already a block of that colour.");
    else {
      Work.take(player, item);
      Work.move(player, 832);
      npc.dungeonColour = colour;
      npc.setNpcTransformationId(Things.npc(BLOCKS[this.theme] + 1 + colour));
      this.moved();
    }
    return true;
  }
  moved() {
    const home = (block) => { const [x, y] = this.spot(block.getLocation()); return block.dungeonColour !== null && RECESSES[block.dungeonColour][0] === x && RECESSES[block.dungeonColour][1] === y; };
    if (this.blocks.every(home)) this.solve();
  }
}

/** Four statues that can be moved, to stand the way the four across the room do. */
const FIXED = [10942, 10946, 10950, 12117, 12952], MOVABLE = [10954, 10958, 10962, 12121, 12956], ACROSS = 7;
class SlidingStatues extends Challenge {
  get solvedText() { return "The statues stand like their twins, and you hear the doors unlock."; }
  arrive() {
    this.floor.populate(this.room);
    this.pairs = [];
    const used = new Set(), pick = (left, bottom) => { let x, y; do { x = left + Common.below(5); y = bottom + Common.below(5); } while (used.has(`${x},${y}`) || !this.floor.free(this.tile(x, y))); used.add(`${x},${y}`); return [x, y]; };
    for (let i = 0; i < 4; i++) {
      const left = i < 2 ? 2 : 9, target = pick(left, 9);
      let start;
      do start = pick(left, 2); while (start[0] === target[0] && start[1] + ACROSS === target[1]);
      this.spawn(FIXED[this.theme] + i, ...target, { still: true });
      this.pairs.push({ target, left, statue: this.spawn(MOVABLE[this.theme] + i, ...start, { still: true }) });
    }
  }
  clickNpc(player, id, npc, option) {
    const pair = this.pairs.find(({ statue }) => statue === npc);
    if (!pair) return false;
    this.shove(player, npc, option === "Pull", (x, y) => x >= pair.left && x <= pair.left + 4 && y >= 2 && y <= 6);
    return true;
  }
  moved() {
    if (this.pairs.every(({ target, statue }) => { const [x, y] = this.spot(statue.getLocation()); return x === target[0] && y + ACROSS === target[1]; })) this.solve();
  }
}

/** A picture in eight sliding pieces. They only go back the way they came. */
const PIECES = [12125, 12133, 12141, 12149, 12963], PLACES = [[5, 9], [7, 9], [9, 9], [5, 7], [7, 7], [9, 7], [5, 5], [7, 5], [9, 5]];
const NEXT_TO = [[1, 3], [0, 2, 4], [1, 5], [0, 4, 6], [1, 3, 5, 7], [2, 4, 8], [3, 7], [4, 6, 8], [5, 7]];
class SlidingTiles extends Challenge {
  get solvedText() { return "The picture is whole again, and you hear a door unlock."; }
  arrive() {
    this.floor.populate(this.room);
    const pieces = [0, 1, 2, 3, 4, 5, 6, 7, null];
    this.gap = 8;
    this.way = []; // where the gap has been
    const seen = new Set([8]);
    for (;;) {
      const options = NEXT_TO[this.gap].filter((one) => !seen.has(one));
      if (!options.length) break;
      const next = Common.pick(options);
      this.way.push(this.gap);
      [pieces[this.gap], pieces[next]] = [pieces[next], null];
      seen.add(this.gap = next);
    }
    this.pieces = pieces.map((piece, place) => (piece === null ? null : this.spawn(PIECES[this.theme] + piece, ...PLACES[place], { still: true, reach: 15, face: this.tile(PLACES[place][0], PLACES[place][1] - 3, 2) })));
  }
  clickNpc(player, id, npc) {
    const place = this.pieces.indexOf(npc);
    if (place < 0) return false;
    if (this.solved) { Common.message(player, "The picture is already whole."); return true; }
    this.act(player, { anim: 14521, ticks: 1 }, () => {
      if (this.pieces[place] !== npc) return;
      if (place !== this.way.at(-1)) { Common.message(player, "You try with all your mind, but the tile doesn't want to go there."); return this.sting(player, 0.2); }
      const [x, y] = PLACES[this.gap], to = this.tile(x, y, 2), at = npc.getLocation();
      Common.walk(npc, Math.sign(to.getX() - at.getX()), Math.sign(to.getY() - at.getY()), 2);
      this.pieces[this.gap] = npc;
      this.pieces[place] = null;
      this.gap = this.way.pop();
      if (!this.way.length) this.solve();
    });
    return true;
  }
}

/** Four lights that run to the middle again and again. They have to get there together: standing on a pad holds one back. */
const PADS = [[2, 8], [7, 13], [12, 8], [7, 3]], RUNS = [[1, 0], [0, -1], [-1, 0], [0, 1]], MIDDLE = [7, 8];
const CRYSTAL = { off: [49507, 49508, 49509, 54275, 34866], flash: [49510, 49511, 49512, 54276, 35070], on: [49513, 49514, 49515, 54277, 35231] };
const DARK = [49465, 49466, 49467, 54261, 34317];
const LIT = [[49468, 49469, 49470, 54262, 34319], [49477, 49478, 49479, 54265, 34848], [49486, 49487, 49488, 54268, 34856], [49495, 49496, 49497, 54271, 34862]];
const LODESTONE_ON = [[49474, 49475, 49476, 54264, 34847], [49483, 49484, 49485, 54267, 34855], [49492, 49493, 49494, 54270, 34861], [49501, 49502, 49503, 54273, 34864]];
const LODESTONE_OFF = [[49471, 49472, 49473, 54263, 34320], [49480, 49481, 49482, 54266, 34852], [49489, 49490, 49491, 54269, 34860], [49498, 49499, 49500, 54272, 34863]];
Things.alsoUses(CRYSTAL.off, CRYSTAL.flash, CRYSTAL.on, DARK, LIT, LODESTONE_ON, LODESTONE_OFF);
class CrystalLights extends Challenge {
  get solvedText() { return "The four lights meet, and the crystal shines. The doors are unlocked."; }
  arrive() {
    this.floor.populate(this.room);
    this.runs = [null, null, null, null];
    let on = 0;
    for (let colour = 0; colour < 4; colour++) {
      const lit = on < 3 && Common.oneIn(3);
      if (lit) { on++; this.runs[colour] = { at: 0 }; }
      this.put((lit ? LODESTONE_ON : LODESTONE_OFF)[colour][this.theme], 10 + colour, 1 + colour);
    }
  }
  click(player, id, object) {
    const colour = LODESTONE_OFF.findIndex((row) => row[this.theme] === id);
    if (colour < 0) return false;
    this.act(player, { skill: "MAGIC", what: "power this lodestone", move: 833, ticks: 1 }, () => {
      if (this.runs[colour]) return false;
      this.swap(object, LODESTONE_ON[colour][this.theme]);
      this.runs[colour] = { at: 0 };
      Common.message(player, "You find where the lodestone's power comes from, and spark it into life.");
    });
    return true;
  }
  place(colour, at) { return [PADS[colour][0] + RUNS[colour][0] * at, PADS[colour][1] + RUNS[colour][1] * at]; }
  light(colour, at, id) { if (at > 0) this.put(id, ...this.place(colour, at), 0, FLOORING); }
  tick() {
    if (this.solved) return;
    const people = this.players.map((player) => this.spot(player.getLocation()).join());
    let there = 0;
    this.runs.forEach((run, colour) => {
      if (!run) return;
      if (!people.includes(PADS[colour].join())) {
        if (run.at > 0) this.light(colour, run.at, DARK[this.theme]);
        run.at = run.at === 5 ? 1 : run.at + 1;
        if (run.at < 5) this.light(colour, run.at, LIT[colour][this.theme]);
      }
      if (run.at === 5) there++;
    });
    const look = there === 4 ? "on" : there ? "flash" : "off";
    if (look !== this.look) this.put(CRYSTAL[this.look = look][this.theme], ...MIDDLE, 1);
    if (there === 4) this.solve();
  }
}

/** A ferret that runs straight to the nearest smell of fish, over a floor full of holes. */
const PLATE = [49555, 49557, 49559, 54296, 54297], BARE = [49546, 49547, 49548, 54293, 35293];
const FERRET = 11007, RAW_VILE = 17374, VILE = 17375, GRID = 7;
Things.alsoUses(PLATE, BARE);
class FishingFerret extends Challenge {
  get solvedText() { return "The ferret steps on the pressure plate, and you hear a click. The doors are unlocked."; }
  arrive() {
    // The seven by seven tiles lie somewhere else in each of the rooms.
    const [left, bottom] = this.corner(), [px, py] = [Common.below(2), Common.below(2)], far = GRID - 1;
    this.plate = [left + px * far, bottom + py * far];
    this.start = [left + (1 - px) * far, bottom + (1 - py) * far];
    this.put(PLATE[this.theme], ...this.plate, 0, FLOORING);
    this.put(BARE[this.theme], ...this.start, 0, FLOORING);
    this.ferret = this.spawn(FERRET, ...this.start, { still: true });
    this.ferret.setFlag(Common.core.MovementQueue?.IGNORE_CLIPPING_FLAG ?? "movement:ignore-clipping", true); // the tiles only hold people back
    this.fish = [];
  }
  corner() {
    for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) if (/^(Tile|Hole)$/.test(this.nameAt(x, y))) return [x, y];
    return [5, 5];
  }
  isHole([x, y]) { return /^Hole$/.test(this.nameAt(x, y)); }
  nameAt(x, y) { const object = this.objectAt(x, y, FLOORING); return object ? Common.core.CacheDefinitions.getObject(object.getId())?.name ?? "" : ""; }
  click(player, id, object) {
    if (Common.core.CacheDefinitions.getObject(object.getId())?.name !== "Fishing spot") return false;
    if (this.solved) { Common.message(player, "Nothing here smells worth catching any more."); return true; }
    if (!Work.skilled(player, "FISHING", this.need("FISHING"), "catch these")) return true;
    if (!Work.has(player, 17794)) { Common.message(player, "You need a fly fishing rod to fish here."); return true; }
    Work.work(player, { every: 4, still: true, swing: () => Work.move(player, 623), step: () => {
      if (this.solved || !player.getInventory().getFreeSlots()) return false;
      Work.give(player, RAW_VILE);
      this.pay(player, "FISHING");
      return true;
    } });
    return true;
  }
  useItem(player, item, id, object) {
    const name = Common.core.CacheDefinitions.getObject(object.getId())?.name;
    if (item === RAW_VILE && name === "Fire") {
      this.act(player, { skill: "COOKING", what: "cook this fish", move: 897, ticks: 2 }, () => { if (!Work.has(player, item)) return false; Work.take(player, item); Work.give(player, VILE); });
      return true;
    }
    if (item !== VILE || !/^(Tile|Pressure plate|Hole)$/.test(name ?? "")) return false;
    if (this.solved) { Common.message(player, "It's done its job. Leave the poor thing alone."); return true; }
    const tile = object.getLocation().clone();
    this.act(player, { skill: "RANGED", what: "throw the fish that well", anim: 13325, gfx: 2521, ticks: 2, paid: false }, () => {
      if (!Work.has(player, VILE)) return false;
      Work.take(player, VILE);
      Common.showAt(this.floor.area, tile, 2523);
      this.floor.drop(VILE, 1, tile);
      this.fish.push(tile);
    });
    return true;
  }
  tick() {
    if (this.solved || this.falling || !this.fish.length) return;
    const at = this.ferret.getLocation(), here = this.spot(at), to = this.fish[0];
    if (this.isHole(here)) {
      this.falling = true;
      Common.animate(this.ferret, 13797);
      Common.later(2, () => { if (this.floor.ended) return; this.falling = false; this.ferret.moveTo(this.tile(...this.start)); this.clearFish(); });
      return;
    }
    if (at.equals(to)) {
      this.clearFish(1);
      if (here.join() === this.plate.join()) this.solve();
      return;
    }
    Common.walk(this.ferret, Math.sign(to.getX() - at.getX()), Math.sign(to.getY() - at.getY()));
  }
  clearFish(count = this.fish.length) {
    const { World, ItemOnGroundManager } = Common.core;
    for (const tile of this.fish.splice(0, count)) {
      const lying = World.getItems().find((one) => one.getPrivateArea?.() === this.floor.area && one.getItem().getId() === Things.item(VILE) && one.getPosition().equals(tile));
      if (lying) ItemOnGroundManager.deregister(lying);
    }
  }
}

module.exports = { tiles: FlipTiles, levers: Levers, recess: ColouredRecess, statues: SlidingStatues, sliding: SlidingTiles, crystals: CrystalLights, ferret: FishingFerret };
