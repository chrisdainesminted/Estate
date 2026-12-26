// The land of home: what every tile is made of, what stands on it, and where one can walk.
import { createRequire } from "node:module";
import { random } from "./shape.mjs";
import { BRIDGE_WIDTH, cornersOn } from "./pieces.mjs";

const Islands = createRequire(import.meta.url)("./server/Islands.Home.js");
const { TILES, SQUARES, MAIN, TEMPLE, WEST, EAST, SOUTH, ISLANDS, FACING, turned, STANDS, HALL, HALL_AT } = Islands;

/** The ground lies this high, and the temple's floor as high as ground can (steps of a sixteenth of a tile). */
const GROUND = 220, HIGH = 255;
export const RISE = (HIGH - GROUND) * 8;
/** Our floors, by the number the game files them under, and the game's own moving water. */
export const FLOORS = { lawn: 900, lawn2: 901, moss: 1900, bridge: 1901, slabs: [1902, 1903, 1904, 1905] };
const WATER = 5;
/** How wide and deep the game's own things are, where that isn't one tile. */
const SIZE = { 630: [2, 2], 36568: [2, 2], 409: [2, 1], 31858: [2, 2], 29241: [2, 2], 11730: [2, 2], 11729: [2, 2], 11734: [2, 2], 11731: [2, 2], 10822: [3, 3], 1276: [2, 2], 51772: [4, 4], 36681: [2, 2], [Islands.PORTAL]: [4, 2] };
const SHOP_STALLS = [630, 36568], TREES = [10822, 1276, 51772, 36681], FLOWERS = [1193, 1196, 1198, 1187, 3904, 3906, 4735, 4736, 4738];
export const FOUNTAIN_SIZE = 7;

/** Streams: [island, where it springs, which way it runs]. Each ends in a waterfall. */
const STREAMS = [
  ...[-1, 1].flatMap((side) => [[MAIN, -20, side * 7, "W"], [MAIN, 20, side * 7, "E"], [MAIN, side * 9, -20, "S"], [MAIN, side * 9, 20, "N"]]),
  [TEMPLE, -18, 3, "W"], [TEMPLE, 18, 3, "E"], [TEMPLE, -13, -15, "S"], [TEMPLE, 13, -15, "S"],
  [WEST, 6, -10, "S"], [WEST, 6, 9, "N"], [EAST, -6, -10, "S"], [EAST, -6, 9, "N"], [SOUTH, -7, -7, "S"], [SOUTH, 7, -7, "S"],
];
export const FALLS = [[3.6, 26], [3.6, 21], [3.6, 23]];
export const CLOUDS = [[4, 13], [5, 16], [6, 20], [7, 15], [8, 18]];
export const ISLETS = [[3, -5, "tree"], [4, 2, "arch"], [2.4, -10, "tree"], [3.4, 5, "tower"]];
const CLOUDS_AT = [[57, 79], [114, 86], [207, 89], [260, 109], [55, 185], [117, 184], [204, 185], [263, 193], [84, 232], [238, 234], [122, 47], [200, 45], [49, 123], [271, 153], [111, 254], [213, 257], [69, 51], [256, 59]];
const ISLETS_AT = [[57, 216, 0], [263, 219, 1], [61, 97, 2], [260, 79, 3], [111, 258, 2], [210, 260, 0], [111, 98, 2], [213, 106, 0], [113, 188, 3], [210, 178, 1]];

/** A stone bridge between two islands: the tiles it covers, from land to land. */
function bridgeBetween(from, to, along) {
  const across = along === "y" ? "x" : "y", reach = (island, way) => {
    let far = 0;
    const wide = (d) => [-2, -1, 0, 1, 2].every((side) => cornersOn(island, ...(along === "y" ? [from.x + side, island.y + way * d] : [island.x + way * d, from.y + side])).every(Boolean));
    while (wide(far + 1)) far++;
    return island[along] + way * far;
  };
  const first = reach(from, 1) - 1;
  let last = reach(to, -1) + 1;
  if ((last - first) % 2) last++;
  return { along, [across]: from[across], first, last, length: last - first + 1 };
}
export const BRIDGES = [bridgeBetween(MAIN, TEMPLE, "y"), bridgeBetween(SOUTH, MAIN, "y"), bridgeBetween(WEST, MAIN, "x"), bridgeBetween(MAIN, EAST, "x")];

/** `piece` gives the number of one of our own things by its name. */
export function makeLand(piece) {
  const next = random(11), pick = (list) => list[Math.floor(next() * list.length)], key = (x, y) => x * TILES + y;
  const tiles = Array.from({ length: TILES * TILES }, () => ({ height: GROUND }));
  const tile = (x, y) => (x >= 0 && y >= 0 && x < TILES && y < TILES ? tiles[key(x, y)] : undefined);
  const land = new Set(), paved = new Set(), water = new Set(), bridged = new Set(), taken = new Set(), solid = new Set();
  const things = [];
  const mark = (set, x1, y1, x2, y2) => { for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) set.add(key(x, y)); };
  const every = (x1, y1, x2, y2, act) => { for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) act(x, y); };
  const isLand = (x, y) => land.has(key(x, y));

  /** Puts one of the game's things down by its south-west corner; `centre` does by its middle tile. */
  const put = (id, x, y, turn = 0) => {
    const [wide, deep] = SIZE[id] ?? [1, 1], [w, d] = turn & 1 ? [deep, wide] : [wide, deep];
    things.push([id, x, y, turn]);
    mark(taken, x, y, x + w - 1, y + d - 1);
  };
  const centre = (id, [x, y], facing = "S") => {
    const { turn } = FACING[facing], [wide, deep] = SIZE[id] ?? [1, 1], [w, d] = turn & 1 ? [deep, wide] : [wide, deep];
    put(id, x - Math.floor((w - 1) / 2), y - Math.floor((d - 1) / 2), turn);
  };
  /** Puts one of ours down. It takes no room by itself. */
  const own = (name, x, y, turn = 0) => things.push([piece(name), x, y, turn]);

  const paint = (at, overlay, shape = 0, rotation = 0) => Object.assign(at, { overlay: overlay + 1, shape: shape * 4 + rotation, underlay: undefined });
  const lay = (x, y) => { paint(tile(x, y), FLOORS.slabs[(x & 1) + 2 * (1 - (y & 1))]); paved.add(key(x, y)); water.delete(key(x, y)); };
  /** Slabs over a rectangle of land; some are missing along its sides. */
  const pave = (x1, y1, x2, y2, worn = 0) => every(x1, y1, x2, y2, (x, y) => { if (isLand(x, y) && !((x === x1 || x === x2 || y === y1 || y === y2) && next() < worn)) lay(x, y); });

  for (const island of ISLANDS) {
    const size = Math.ceil(island.r * 1.15) + 1;
    every(island.x - size, island.y - size, island.x + size, island.y + size, (x, y) => {
      const on = cornersOn(island, x, y), count = on.filter(Boolean).length;
      if (count === 4) { tile(x, y).underlay = (next() < 0.35 ? FLOORS.lawn2 : FLOORS.lawn) + 1; land.add(key(x, y)); }
      // A corner cut off: half a tile, turned so that the missing corner is the one in the air.
      if (count === 3) paint(tile(x, y), FLOORS.moss, 1, [2, 1, 0, 3][on.indexOf(false)]);
    });
    for (let quarter = 0; quarter < 4; quarter++) own(`under:${island.name}:${quarter}`, island.x, island.y);
  }

  STREAMS.forEach(([island, dx, dy, way], i) => {
    const [sx, sy] = FACING[way].step, [x0, y0] = [island.x + dx, island.y + dy];
    const wet = (x, y) => { if (isLand(x, y)) { paint(tile(x, y), WATER); water.add(key(x, y)); } };
    every(x0 - 2, y0 - 2, x0 + 2, y0 + 2, (x, y) => { if (Math.hypot(x - x0, y - y0) < 2.6) wet(x, y); });
    let far = 0;
    for (; [-1, 0, 1].some((side) => isLand(x0 + sx * far + sy * side, y0 + sy * far + sx * side)); far++) for (const side of [-1, 0, 1]) wet(x0 + sx * far + sy * side, y0 + sy * far + sx * side);
    // The sheet of water starts past the last place where all three tiles of the stream still have ground under them.
    while (![-1, 0, 1].every((side) => isLand(x0 + sx * far + sy * side, y0 + sy * far + sx * side))) far--;
    // The cut-off corners beyond it are water too, and the sheet lies over them.
    for (const out of [1, 2]) for (const side of [-1, 0, 1]) { const at = tile(x0 + sx * (far + out) + sy * side, y0 + sy * (far + out) + sx * side); if (at.overlay === FLOORS.moss + 1) at.overlay = WATER + 1; }
    own(`fall:${i % FALLS.length}`, x0 + sx * (far + 1), y0 + sy * (far + 1), FACING[way].turn);
  });

  // Paths: a cross through everything, a worn round square in the middle of each island and a ring further out.
  const half = (BRIDGE_WIDTH - 1) / 2;
  pave(MAIN.x - half, SOUTH.y, MAIN.x + half, HALL_AT[1] + HALL.floor.south - HALL.steps.long - 1, 0.3);
  pave(WEST.x, MAIN.y - half, EAST.x, MAIN.y + half, 0.3);
  for (const island of ISLANDS) {
    const size = Math.ceil(island.r);
    every(island.x - size, island.y - size, island.x + size, island.y + size, (x, y) => {
      const d = Math.hypot(x - island.x, y - island.y), square = island === TEMPLE ? 0 : island.r * 0.42;
      if (isLand(x, y) && ((d < square && next() > (d > square * 0.86 ? 0.3 : 0)) || Math.abs(d - island.r * 0.84) < 1.5)) lay(x, y);
    });
  }

  BRIDGES.forEach((bridge, i) => {
    const middle = (bridge.first + bridge.last) / 2, upright = bridge.along === "y";
    own(`bridge:${i}`, upright ? bridge.x : middle, upright ? middle : bridge.y, upright ? 0 : 1);
    for (let along = bridge.first; along <= bridge.last; along++) for (let side = -half - 1; side <= half + 1; side++) {
      const [x, y] = upright ? [bridge.x + side, along] : [along, bridge.y + side];
      if (Math.abs(side) > half) { solid.add(key(x, y)); continue; }
      if (isLand(x, y)) { lay(x, y); continue; }
      paint(tile(x, y), FLOORS.bridge);
      bridged.add(key(x, y));
    }
  });

  // The temple's raised floor, and the slope that its steps lie on.
  {
    const [x0, y0] = HALL_AT, { floor, steps, walls, door, columns, tree } = HALL;
    pave(x0 - floor.x - 4, y0 + floor.south - steps.long - 2, x0 + floor.x + 4, y0 + floor.north + 4, 0.4);
    every(x0 - floor.x - 1, y0 + floor.south - 1, x0 + floor.x + 1, y0 + floor.north + 1, (x, y) => { delete tile(x, y).overlay; solid.add(key(x, y)); });
    every(x0 - floor.x, y0 + floor.south, x0 + floor.x, y0 + floor.north, (x, y) => { lay(x, y); solid.delete(key(x, y)); });
    // Heights belong to corners, so each goes one further than the tiles do.
    every(x0 - floor.x, y0 + floor.south, x0 + floor.x + 1, y0 + floor.north + 1, (x, y) => { tile(x, y).height = HIGH; });
    for (let down = 1; down <= steps.long; down++) {
      const y = y0 + floor.south - down;
      every(x0 - steps.x, y, x0 + steps.x + 1, y, (x) => { tile(x, y).height = HIGH - ((HIGH - GROUND) / steps.long) * down; });
      every(x0 - steps.x, y, x0 + steps.x, y, (x) => { paint(tile(x, y), FLOORS.bridge); paved.add(key(x, y)); solid.delete(key(x, y)); });
      for (const x of [x0 - steps.x - 1, x0 + steps.x + 1]) { delete tile(x, y).overlay; solid.add(key(x, y)); }
    }
    for (let x = -walls.x; x <= walls.x; x++) { solid.add(key(x0 + x, y0 + walls.north)); if (Math.abs(x) > door) solid.add(key(x0 + x, y0 + walls.south)); }
    for (let y = walls.south; y <= walls.north; y++) for (const x of [-walls.x, walls.x]) solid.add(key(x0 + x, y0 + y));
    for (const [x, y] of columns) solid.add(key(x0 + x, y0 + y));
    mark(solid, x0 + tree[0] - 1, y0 + tree[1] - 1, x0 + tree[0] + 1, y0 + tree[1] + 1);
    mark(taken, x0 - floor.x - 1, y0 + floor.south - steps.long - 1, x0 + floor.x + 1, y0 + floor.north + 1);
    for (const part of [0, 1, 2]) own(`temple:${part}`, x0, y0);
  }

  // The square: the fountain in the middle, a stand in each corner, and a path to each.
  own("fountain", MAIN.x - (FOUNTAIN_SIZE - 1) / 2, MAIN.y - (FOUNTAIN_SIZE - 1) / 2);
  mark(taken, MAIN.x - 3, MAIN.y - 3, MAIN.x + 3, MAIN.y + 3);
  STANDS.forEach(({ at: [x, y], facing }, i) => {
    const place = (step) => { const [dx, dy] = turned(step, facing); return [x + dx, y + dy]; };
    pave(x - 4, y - 4, x + 4, y + 4, 0.35);
    for (let t = 0; t < 1; t += 0.03) { const px = Math.round(MAIN.x + (x - MAIN.x) * t), py = Math.round(MAIN.y + (y - MAIN.y) * t); pave(px - 1, py - 1, px + 1, py + 1); }
    own(`stand:${i}`, x, y, FACING[facing].turn);
    every(-3, -1, 3, 2, (dx, dy) => solid.add(key(...place([dx, dy]))));
    for (const [[dx], booth] of [[Islands.CLERK, Islands.BOOTHS.exchange], [Islands.BANKER, Islands.BOOTHS.bank]]) {
      const [bx, by] = place([dx, Islands.COUNTER]);
      solid.delete(key(bx, by));
      put(booth, bx, by, FACING[facing].turn);
    }
  });

  Islands.SHOPS.forEach(({ at, facing, keeperAt }, i) => { put(SHOP_STALLS[i % 2], ...at, FACING[facing].turn); taken.add(key(...keeperAt)); });
  for (const { id, at, facing } of Islands.STALLS) put(id, ...at, FACING[facing].turn);
  for (const { id, at, facing } of [Islands.POOL, Islands.ALTAR, Islands.OCCULT]) centre(id, at, facing);
  centre(Islands.PORTAL, Islands.PORTAL_AT);
  mark(taken, Islands.OBELISK[0], Islands.OBELISK[1], Islands.OBELISK[0] + 1, Islands.OBELISK[1] + 1);
  for (const [x, y] of [Islands.PIKKUPSTIX, Islands.TUTOR, Islands.ARRIVAL, Islands.TURAEL, Islands.DURADEL, Islands.JON]) mark(taken, x - 1, y - 1, x + 1, y + 1);

  const pillar = (x, y, broken) => { if (!isLand(x, y) || water.has(key(x, y)) || taken.has(key(x, y)) || solid.has(key(x, y))) return; own(`pillar:${broken}`, x, y); solid.add(key(x, y)); };
  // What is left of an avenue along each path of the main island.
  for (const far of [16, 21, 26]) for (const side of [-4, 4]) for (const way of [-1, 1]) for (const [x, y] of [[side, way * far], [way * far, side]]) pillar(MAIN.x + x, MAIN.y + y, Math.floor(next() * 4));

  const inland = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => isLand(x + dx, y + dy));
  const free = (x, y) => !paved.has(key(x, y)) && !water.has(key(x, y)) && !taken.has(key(x, y)) && !solid.has(key(x, y));
  const scatter = (count, act) => { for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) if (act(Math.floor(next() * TILES), Math.floor(next() * TILES))) i++; };
  const distance = (x, y) => Math.min(...ISLANDS.map((island) => Math.hypot(x - island.x, y - island.y) / island.r));
  scatter(54, (x, y) => {
    const id = pick(TREES), [size] = SIZE[id];
    if (distance(x, y) < 0.55) return false;
    for (let dx = -1; dx <= size; dx++) for (let dy = -1; dy <= size; dy++) if (!inland(x + dx, y + dy) || !free(x + dx, y + dy)) return false;
    put(id, x, y, Math.floor(next() * 4));
    return true;
  });
  scatter(24, (x, y) => { if (!inland(x, y) || !free(x, y)) return false; if (next() < 0.4) pillar(x, y, Math.floor(next() * 3)); else { own(`rubble:${Math.floor(next() * 3)}`, x, y, Math.floor(next() * 4)); solid.add(key(x, y)); } return true; });
  scatter(950, (x, y) => { if (!inland(x, y) || !free(x, y)) return false; put(pick(FLOWERS), x, y, Math.floor(next() * 4)); return true; });

  CLOUDS_AT.forEach(([x, y], i) => own(`cloud:${i % CLOUDS.length}`, x, y, i & 3));
  ISLETS_AT.forEach(([x, y, which]) => own(`islet:${which}`, x, y));

  const walkable = (x, y) => (land.has(key(x, y)) || bridged.has(key(x, y))) && !solid.has(key(x, y)) && !water.has(key(x, y));
  every(0, 0, TILES - 1, TILES - 1, (x, y) => { if (!walkable(x, y)) tile(x, y).flags = 1; });
  return { tiles, things, walkable, tile };
}

/** The land as the game's map squares: [number, ground, placements]. */
export function squares({ tiles, things }) {
  const out = [];
  for (let sx = 0; sx < SQUARES.size; sx++) for (let sy = 0; sy < SQUARES.size; sy++) {
    const ground = [];
    for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) ground.push(tiles[(sx * 64 + x) * TILES + sy * 64 + y]);
    // The three floors above are empty.
    while (ground.length < 4 * 4096) ground.push({});
    const places = things.filter(([, x, y]) => x >> 6 === sx && y >> 6 === sy).map(([id, x, y, turn]) => [id, 0, x & 63, y & 63, 10, turn]);
    out.push([((SQUARES.x + sx) << 8) | (SQUARES.y + sy), ground, places]);
  }
  return out;
}
