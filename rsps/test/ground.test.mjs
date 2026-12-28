import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { makeCave } from "../completionist/cave.mjs";
import { makeCourt } from "../completionist/court.mjs";
import { FILED, forClient, GRASS, GROUNDS, groundsOf } from "../ground/grounds.mjs";
import { average, cut } from "../ground/pictures.mjs";
import { smooth } from "../ground/smooth.mjs";
import { makeLand } from "../home/land.mjs";

/** Land from rows of letters, north on top. */
const painted = (rows) => {
  const names = { g: "grass", s: "slabs", w: "water" }, tiles = rows.map((row) => [...row].map((letter) => ({ ground: names[letter] })));
  const at = (x, y) => tiles[rows.length - 1 - y]?.[x];
  smooth(at, rows[0].length, rows.length);
  return at;
};

test("every ground has numbers and pictures of its own, and the client knows them all", () => {
  const all = Object.values(FILED), numbers = all.flatMap(({ textures }) => textures);
  assert.equal(new Set(numbers).size, numbers.length);
  assert.equal(new Set(all.map(({ over }) => over)).size, all.length);
  for (const { name, across, textures } of all) assert.equal(textures.length, GROUNDS[name].picture ? across ** 2 : 0);
  for (const { under, across } of all) if (across) assert.ok(forClient().includes(`[${under},{`));
});

test("pictures repeat in squares of 128, with few enough colours for the game", () => {
  for (const { picture, across } of Object.values(GROUNDS)) {
    if (!picture) continue;
    const image = picture();
    assert.equal(image.width, across * 128);
    for (const { data } of cut(image, across)) assert.ok(new Set(Array.from({ length: data.length / 4 }, (_, i) => data.readUInt32BE(i * 4))).size <= 255);
    assert.ok(average(image) > 0);
  }
});

test("a corner of a path is cut off, and its inside stays whole", () => {
  const at = painted(["gggggg", "gggggg", "ssssgg", "ssssgg", "ssssgg", "ssssgg"]);
  assert.deepEqual(groundsOf(at(1, 1)), [undefined, "slabs"]);
  assert.deepEqual(groundsOf(at(5, 5)), [undefined, "grass"]);
  assert.deepEqual(groundsOf(at(3, 3)), ["slabs", "grass"]);
  assert.ok(at(3, 3).shape > 0);
});

test("steps become a slanting line without teeth", () => {
  const at = painted(["sggggggg", "ssgggggg", "sssggggg", "ssssgggg", "sssssggg", "ssssssgg", "sssssssg", "ssssssss"]);
  // Along the slant every tile is either cut, or whole: no whole tile stands out with a corner of its own.
  for (let i = 2; i < 6; i++) assert.ok(at(i, 7 - i).shape > 0, `${i}`);
});

test("a lone tile gets the ground around it, but water stays", () => {
  const at = painted(["sssss", "sssss", "ssgss", "sssss", "sssss"]), wet = painted(["ggggg", "ggggg", "ggwgg", "ggggg", "ggggg"]);
  assert.equal(at(2, 2).ground, "slabs");
  assert.equal(wet(2, 2).ground, "water");
});

test("a tile keeps its ground where it is firm, and a corner in the air stays in the air", () => {
  const tiles = [[{ ground: "slabs", firm: true }, { ground: "grass" }], [{ ground: "grass", cut: 2 }, { ground: "grass" }]];
  smooth((x, y) => tiles[x]?.[y], 2);
  assert.deepEqual(groundsOf(tiles[0][0]), [undefined, "slabs"]);
  assert.equal(tiles[1][0].underlay, undefined);
  assert.equal(tiles[1][0].shape, 4);
});

test("all of our land is painted by name, and every tile of it ends up with that ground on it", () => {
  const { TILES } = createRequire(import.meta.url)("../home/server/Islands.Home.js"), home = makeLand((name) => name), cave = makeCave(() => 1).tiles, court = makeCourt(() => 1).tiles;
  const all = [...cave, ...court];
  for (let x = 0; x < TILES; x++) for (let y = 0; y < TILES; y++) all.push(home.tile(x, y));
  let soft = 0;
  for (const tile of all) {
    assert.equal(Boolean(tile.ground), Boolean(tile.overlay || tile.underlay));
    if (!tile.ground) continue;
    for (const name of groundsOf(tile)) assert.ok(name === undefined || GROUNDS[name]);
    if (tile.overlay && tile.underlay) soft++;
  }
  assert.ok(soft > 800, `${soft} soft edges`);
});

/** ground.ts, with the lists and colour sums it needs from the client. */
async function client(before = "") {
  const { readFileSync } = await import("node:fs"), { stripTypeScriptTypes } = await import("node:module");
  const code = stripTypeScriptTypes(readFileSync(new URL("../ground/ground.ts", import.meta.url), "utf8")).replace(/^import .*$/gm, "");
  return import("data:text/javascript," + encodeURIComponent(before + code));
}

test("mixed ground has no picture and one colour a tile, or one a corner where the game blends them", async () => {
  // Here a colour stays as it is, and light is put above it.
  const { dressGround } = await client(`const UNDER = new Map([[900, { across: 1, textures: [300], mixed: ${JSON.stringify(GRASS)} }]]), OVER = new Map([[1903, { across: 1, textures: [303] }]]), HSL_RGB_MAP = { };
    const rgbToHsl = (rgb) => rgb, adjustUnderlayLight = (colour, light) => colour + light * 2 ** 24, adjustOverlayLight = (_, light) => light;`);
  const corners = () => [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => ({ u, v }));
  const dressed = (x, soft) => {
    const tile = { underlayId: 901, overlayId: 1904, lightSw: 1, lightSe: 2, lightNe: 3, lightNw: 4, faces: [{ isOverlay: false, vertices: corners() }, { isOverlay: true, vertices: corners() }] };
    dressGround(tile, x, 5, [4600, 3900], soft);
    return tile.faces.map(({ vertices }) => vertices);
  };
  let blended = 0;
  for (let x = 0; x < 64; x++) {
    const [grass, path] = dressed(x, false), colours = (all) => new Set(all.map(({ hsl }) => hsl % 2 ** 24)).size;
    assert.ok(grass.every(({ textureId }) => textureId === -1) && path.every(({ textureId }) => textureId === 303));
    assert.equal(colours(grass), 1);
    assert.deepEqual(grass.map(({ hsl }) => Math.floor(hsl / 2 ** 24)), [1, 2, 3, 4], "its light still changes");
    if (colours(dressed(x, true)[0]) > 1) blended++;
  }
  assert.ok(blended > 10, `${blended}`);
});

test("ground with mixed colours is mostly the first one, changes slowly, and has the others in patches", async () => {
  const { mixedAt } = await client();
  const mixed = GRASS, parts = (rgb) => [16, 8, 0].map((by) => (rgb >> by) & 255), far = (a, b) => Math.max(...parts(a).map((part, i) => Math.abs(part - parts(b)[i])));
  const seen = mixed.map(() => 0);
  for (let x = 4480; x < 4800; x++) for (let y = 3840; y < 3900; y++) {
    const here = mixedAt(mixed, x, y);
    assert.ok(far(here, mixedAt(mixed, x + 1, y)) <= 20);
    const near = mixed.map((colour) => far(here, colour));
    seen[near.indexOf(Math.min(...near))]++;
  }
  assert.ok(seen[0] > seen[1] && seen[0] > seen[2] && seen[1] > 1500 && seen[2] > 0, seen.join());
});

test("where grass meets water or a path, it grows on its own part of the tile and nowhere else", async () => {
  const { dressGround, grassPart, within, tileKey } = await client(`const UNDER = new Map([[900, { across: 1, textures: [300], mixed: [1, 1, 1] }]]), OVER = new Map(), HSL_RGB_MAP = { };
    const rgbToHsl = (rgb) => rgb, adjustUnderlayLight = (colour) => colour, adjustOverlayLight = () => 0;`);
  const face = (isOverlay, ...spots) => ({ isOverlay, vertices: spots.map(([u, v]) => ({ u, v })) });
  const make = (faces, hiddenFaces = []) => { const tile = { underlayId: 901, overlayId: 6, faces, hiddenFaces }; dressGround(tile, 0, 0); return tile; };
  const land = face(false, [0, 0], [1, 0], [0, 1]), rest = [[1, 0], [1, 1], [0, 1]], isGrass = (overlay) => !overlay;
  for (const tile of [make([land, face(true, ...rest)]), make([land], [face(true, ...rest)])]) {
    const part = grassPart(tile, isGrass);
    assert.ok(within(part, 0.2, 0.2) && within(part, 0.49, 0.49));
    assert.ok(!within(part, 0.6, 0.6) && !within(part, -0.1, 0.2));
  }
  assert.equal(grassPart(make([land, face(false, ...rest)]), isGrass), undefined, "all grass");
  assert.equal(grassPart(make([land, face(true, ...rest)]), () => false), undefined, "no grass");
  assert.equal(grassPart({ faces: [land], hiddenFaces: [face(true, ...rest)] }, isGrass), undefined, "not ours");
  assert.equal(new Set([[0, 1, 2], [0, 2, 1], [1, 1, 2], [3, 200, 200]].map((place) => tileKey(...place))).size, 4);
});
