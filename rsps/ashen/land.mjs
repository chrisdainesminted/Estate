/**
 * The Ashen Outposts in the game's files. Each stands on land of the Wilderness that was open: ash and water are painted
 * on the map that is there, and the game's own ruins, rubble, dead trees and fires are stood on it. The skeletons are the
 * game's, charred. Nothing of the map that is there is taken away.
 */
import { createRequire } from "node:module";
import { writeGround, writePlacements } from "../cache/convert.mjs";
import { Reader } from "../cache/store.mjs";
import { readPlacements } from "../cache/archive2010.mjs";
import { FILED } from "../ground/grounds.mjs";
import { smooth } from "../ground/smooth.mjs";
import { hsl, random } from "../home/shape.mjs";

const { SITES, WIDE, DEEP, THINGS, SCORCH, WALLS, FISHING_SPOT, inPool, poolCorner, world } = createRequire(import.meta.url)("./server/Rules.Ashen.js");
const SETTINGS = 2, MAPS = 5, MONSTER = 9;

/** The ground of a map square as today's game stores it. What stands after the last tile is kept in `rest`. */
export function readToday(data) {
  const r = new Reader(data);
  const tiles = Array.from({ length: 4 * 4096 }, () => {
    const tile = {};
    for (let code; (code = r.u16()); ) {
      if (code === 1) { tile.height = r.u8(); break; }
      if (code <= 49) { tile.overlay = r.u16(); tile.shape = code - 2; }
      else if (code <= 81) tile.flags = code - 49;
      else tile.underlay = code - 81;
    }
    return tile;
  });
  return Object.assign(tiles, { rest: data.subarray(r.at) });
}

/** How far the ash reaches past an outpost, in tiles, with a ragged edge. */
const AROUND = 1.6;

/** What goes on the map for one outpost: which ground each tile of the world gets, and what stands where. */
export function layOut(site, seed) {
  const roll = random(seed), ground = new Map(), places = [], key = (x, y) => `${x},${y}`, taken = new Set();
  const [cx, cy] = [(WIDE - 1) / 2, (DEEP - 1) / 2];
  for (let x = -3; x < WIDE + 3; x++) for (let y = -3; y < DEEP + 3; y++) {
    const out = Math.hypot((x - cx) / (WIDE / 2 + AROUND), (y - cy) / (DEEP / 2 + AROUND));
    if (out < 1 + Math.sin(Math.atan2(y - cy, x - cx) * 7 + seed) * 0.08) ground.set(key(x, y), "ash");
  }
  const [fx, fy, wide, deep] = site.floor ?? [0, 0, 0, 0];
  for (let x = fx; x < fx + wide; x++) for (let y = fy; y < fy + deep; y++) if (roll() > 0.12) ground.set(key(x, y), "rock");
  const corners = new Map();
  for (let x = 0; x < WIDE; x++) for (let y = 0; y < DEEP; y++) if (inPool(site, x, y)) {
    ground.set(key(x, y), "water");
    taken.add(key(x, y));
    if (poolCorner(site, x, y) !== undefined) corners.set(key(x, y), poolCorner(site, x, y));
  }
  // The ash itself ends in slants, not in steps.
  for (const [at, name] of ground) {
    if (name !== "ash") continue;
    const [x, y] = at.split(",").map(Number), out = (i, j) => !ground.has(key(x + i, y + j));
    const [w, e, s, n] = [out(-1, 0), out(1, 0), out(0, -1), out(0, 1)];
    const cut = s && w && !n && !e ? 0 : s && e && !n && !w ? 1 : n && e && !s && !w ? 2 : n && w && !s && !e ? 3 : undefined;
    if (cut !== undefined) corners.set(at, cut);
  }

  const put = (id, [x, y], shape, rotation, size = 1) => {
    places.push([id, 0, ...world(site, [x, y]), shape, rotation]);
    for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) taken.add(key(x + i, y + j));
  };
  const SIZE = { yew: 3, cart: 3, table: 2 };
  for (const [name, spots] of Object.entries(site.things)) for (const spot of spots) {
    // The yews are stood there by the server, which can name their option (server/Ashen.plugin.js).
    if (name === "yew") { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) taken.add(key(spot[0] + i, spot[1] + j)); continue; }
    put(THINGS[name], spot, 10, name === "chest" ? site.face : Math.floor(roll() * 4), SIZE[name]);
  }
  for (const { x, y, kind, rotation } of site.wall) places.push([WALLS[site.walls][kind], 0, ...world(site, [x, y]), 0, rotation]);
  // Burnt grass and scorch marks where nothing else is.
  for (let x = -1; x <= WIDE; x++) for (let y = -1; y <= DEEP; y++) {
    if (ground.get(key(x, y)) === "ash" && !taken.has(key(x, y)) && roll() < 0.13) places.push([SCORCH[Math.floor(roll() * SCORCH.length)], 0, ...world(site, [x, y]), 22, Math.floor(roll() * 4)]);
  }
  return { ground: [...ground].map(([at, name]) => [...world(site, at.split(",").map(Number)), name, corners.get(at)]), places };
}

/** Paints one outpost onto the map that is there. */
function addSite(store, site, seed) {
  const { ground, places } = layOut(site, seed), squares = new Map();
  const square = (x, y) => {
    const id = ((x >> 6) << 8) | (y >> 6);
    if (!squares.has(id)) {
      const files = store.files(MAPS, id);
      squares.set(id, { files, tiles: readToday(files.get(0)), things: readPlacements(files.get(1)) });
    }
    return squares.get(id);
  };
  const painted = new Map();
  for (const [x, y, name, cut] of ground) {
    const tile = square(x, y).tiles[(x & 63) * 64 + (y & 63)];
    // The mud that lay on top goes, or it would cover the ash.
    delete tile.overlay;
    delete tile.shape;
    painted.set(`${x},${y}`, Object.assign(tile, { ground: name }, cut === undefined ? {} : { cut }, name === "water" ? { firm: true } : {}));
    // The slant of a pool's corner lies on ash, not on the mud.
    if (name === "water") tile.underlay = FILED.ash.under + 1;
    // One can't walk on water. A corner that is cut off is half land, and stays open.
    if (name === "water" && cut === undefined) tile.flags = (tile.flags ?? 0) | 1;
  }
  const [ax, ay] = site.at;
  smooth((x, y) => painted.get(`${ax - 8 + x},${ay - 8 + y}`), WIDE + 16, DEEP + 16);
  // What the game has there stays: ours that would stand on a thing of the game is left out, and the game's flat decorations give way to ours.
  for (const [id, plane, x, y, shape, rotation] of places) {
    const { things } = square(x, y), there = things.filter(([, p, tx, ty]) => p === plane && tx === (x & 63) && ty === (y & 63));
    if (there.some(([, , , , other]) => (shape === 22 ? other === 22 : shape === 0 ? other < 4 : other === 10 || other === 11))) continue;
    things.push([id, plane, x & 63, y & 63, shape, rotation]);
  }
  for (const [id, { files, tiles, things }] of squares) {
    const same = { underlay: (floor) => floor, overlay: (floor) => floor };
    store.put(MAPS, id, new Map([...files, [0, Buffer.concat([writeGround(tiles, same), tiles.rest])], [1, writePlacements(things)]]));
  }
}

/** Their skeletons: the game's of levels 45, 63 and 87, and the numbers of ours (Rules.Ashen.js). */
export const SKELETONS = [[82, 40_030], [6447, 40_031], [6468, 40_032]];
/** The game's shark spot, which ours is a copy of with the harpoon only. */
const SHARK_SPOT = 1511;
/** Bone becomes charcoal, and the little that was brown or iron glows. */
export const CHARRED = [
  ...[10262, 10279, 10287, 10291, 10295, 10299, 10304, 10308].map((from) => [from, hsl(0, 0, Math.round((from & 127) * 0.68))]),
  ...[5268, 5272, 5276, 5388, 5392].map((from) => [from, hsl(4, 7, 46)]),
  ...[43030, 43034, 43043, 43059, 43146].map((from) => [from, hsl(0, 0, 14)]),
];
/** Settings added to the end of a thing's settings, where they win over those before. */
const added = (settings, ...more) => Buffer.concat([settings.subarray(0, settings.length - 1), ...more, Buffer.from([0])]);
const text = (code, words) => Buffer.concat([Buffer.from([code]), Buffer.from(`${words}\0`, "latin1")]);
const recolour = (list) => Buffer.from([40, list.length, ...list.flatMap(([from, to]) => [from >> 8, from & 255, to >> 8, to & 255])]);

export function addAshen(store) {
  const monsters = store.files(SETTINGS, MONSTER);
  const add = (id, settings) => { if (monsters.has(id)) throw new Error(`The game already has a monster ${id}.`); monsters.set(id, settings); };
  for (const [old, id] of SKELETONS) add(id, added(monsters.get(old), text(2, "Ash skeleton"), recolour(CHARRED)));
  add(FISHING_SPOT, added(monsters.get(SHARK_SPOT), text(30, "Harpoon"), text(31, "Hidden"), text(32, "Hidden")));
  store.put(SETTINGS, MONSTER, monsters);
  SITES.forEach((site, i) => addSite(store, site, i + 11));
}
