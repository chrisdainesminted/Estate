import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { betterTextures, point, printOf, textures } from "../uhd/textures.ts";
import { game, prints } from "../uhd/textures/list.ts";

test("every picture in the list is there, with its bumps", () => {
  const all = [...Object.values(game), ...Object.values(prints)];
  assert.ok(all.length > 60);
  for (const { picture } of all) for (const part of ["", "-bumps"]) assert.ok(existsSync(new URL(`../uhd/textures/${picture}${part}.webp`, import.meta.url)), picture + part);
});

test("a picture's print is the same as the one paint.py makes", () => {
  assert.equal(printOf("a".repeat(200)), "200-" + [0, 97, 194].reduce((sum) => Math.imul(sum ^ 97, 16777619) >>> 0, 2166136261).toString(16).padStart(8, "0"));
});

const WIDE = 1444;
const place = (colour, entry) => ({ colour, bumps: colour + 1, entry: { tiles: 1, ...entry } });
const cells = (lookup, row, slot) => [...lookup.slice((row * WIDE + slot) * 4, (row * WIDE + slot) * 4 + 4)];

test("the game's pictures, those borrowed from it and HD's own all point to ours, and nothing else does", () => {
  const lookup = new Float32Array(WIDE * 12), set = (row, slot, values) => lookup.set(values, (row * WIDE + slot) * 4);
  set(1, 9, [0, 0, 0, 1]); // the game's leaves, which HD has nothing for
  set(1, 1088 + 7, [0, 9 << 8, 0, 1]); // HD's tree, which borrows them
  set(1, 1026, [31, 0, 32, 1]); set(0, 1026, [0, 18, 1, 1]); set(2, 1026, [100, 0.05, 0, 0]); // HD's grass
  set(1, 1027, [40, 0, 41, 1]);
  const found = point(lookup, new Map([[31, place(5, { picture: "ground-1", tiles: 2 })]]), new Map([[9, place(3, { picture: "leaves-green-edge" })]]));
  assert.equal(found, 3);
  assert.deepEqual(cells(lookup, 1, 9), [-3, 524288, -4, 1]);
  assert.deepEqual(cells(lookup, 1, 1095), [-3, (9 << 8) | 524288, -4, 1]);
  assert.deepEqual(cells(lookup, 1, 1026), [-5, 0, -6, 1]);
  assert.deepEqual(cells(lookup, 0, 1026), [0, 18, 2, 2]);
  assert.equal(cells(lookup, 2, 1026)[0], 0);
  assert.deepEqual(cells(lookup, 1, 1027), [40, 0, 41, 1]);
});

test("switched on, HD gets our pictures; switched off, it has its own back", async () => {
  const before = { fetch: globalThis.fetch, createImageBitmap: globalThis.createImageBitmap };
  globalThis.fetch = async () => ({ blob: async () => ({}) });
  globalThis.createImageBitmap = async () => ({ close() {} });
  const picture = (label) => ({ label, usage: 1, createView: () => label, destroy() {} });
  const written = [], place = { binding: 10, resource: "own" }, own = picture("own");
  const materials = {
    device: { createTexture: ({ label }) => picture(label), queue: { writeTexture: () => written.push(1) } }, textures: picture("hd"), detailTextures: own, lookup: {}, lookupData: new Float32Array(WIDE * 12), dirty: true, mapping: "", disposed: false,
    update() { if (this.dirty) { this.lookupData.fill(0); this.dirty = false; } }, uploadMips: () => true,
  };
  const hd = { materials, updateBindings: () => false, materialTextureBinding: { binding: 4 }, layoutEntries: [{ binding: 4, texture: { viewDimension: "2d-array" } }, { binding: 10, texture: { viewDimension: "2d-array" } }], bindGroupEntries: [{ binding: 4 }, place] };
  try {
    betterTextures(hd, new Map([[2, 3]]), { game, prints });
    hd.updateBindings(); materials.update();
    assert.equal(written.length, 0);
    textures.on = true;
    assert.equal(hd.updateBindings(), true);
    assert.equal(place.resource, "uhd textures");
    // The pictures come in one by one: as long as that takes, but not forever.
    for (let i = 0; i < 200 && !(cells(materials.lookupData, 1, 3)[0] < 0); i++) { await new Promise((done) => setTimeout(done, 20)); materials.update(); }
    assert.ok(cells(materials.lookupData, 1, 3)[0] < 0);
    const once = written.length;
    materials.update();
    assert.equal(written.length, once, "nothing new, nothing sent");
    textures.on = false;
    assert.equal(hd.updateBindings(), true);
    assert.equal(place.resource, "own");
    materials.update();
    assert.equal(cells(materials.lookupData, 1, 3)[0], 0);
  } finally { textures.on = false; Object.assign(globalThis, before); }
});
