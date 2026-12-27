// Writes home, as rsps/home/ builds it, to a file that scene.py reads: node rsps/title/home.mjs <out.json>
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { FLOORS, FOUNTAIN_SIZE, makeLand } from "../home/land.mjs";
import { TILE } from "../home/shape.mjs";
import { pieces } from "../home/store.mjs";

const { TILES, USABLE } = createRequire(import.meta.url)("../home/server/Islands.Home.js");
/** The game's own moving water, and what the ground is counted from. Heights go in steps of a sixteenth of a tile. */
const WATER = 5, GROUND = 220, STEP = 8 / TILE;
const land = makeLand((name) => name), sizes = new Map([["fountain", FOUNTAIN_SIZE], ...USABLE.map(({ piece, size }) => [piece, size])]);
const height = (x, y) => ((land.tile(x, y)?.height ?? GROUND) - GROUND) * STEP;
const corners = (x, y) => [height(x, y), height(x + 1, y), height(x + 1, y + 1), height(x, y + 1)];
const floors = { [FLOORS.moss]: "lawn", [FLOORS.bridge]: "bridge", [WATER]: "water" };

const tiles = [];
for (let x = 0; x < TILES; x++) for (let y = 0; y < TILES; y++) {
  const { overlay, underlay, shape = 0 } = land.tile(x, y);
  if (overlay === undefined && !underlay) continue;
  // A tile with a corner in the air says which one by how it is turned.
  tiles.push([x, y, overlay === undefined ? (underlay - 1 === FLOORS.lawn2 ? "lawn2" : "lawn") : floors[overlay - 1] ?? "slab", shape >> 2 === 1 ? [2, 1, 0, 3].indexOf(shape & 3) : -1, ...corners(x, y)]);
}
const things = land.things.map(([name, x, y, turn]) => {
  const size = sizes.get(name) ?? 1, middle = Math.floor((size - 1) / 2);
  return [name, x + size / 2, y + size / 2, corners(x + middle, y + middle).reduce((sum, z) => sum + z) / 4, turn];
});
const models = Object.fromEntries(Object.entries(pieces(1)).map(([name, { points, faces }]) => [name, {
  points: points.map(({ at: [x, y, z] }) => [x / TILE, z / TILE, -y / TILE]),
  faces: faces.map(({ corners: at, colour, clear = 0, texture }) => [...at, colour, clear, texture === undefined ? 0 : 1]),
}]));
writeFileSync(process.argv[2], JSON.stringify({ tiles, things, models }));
