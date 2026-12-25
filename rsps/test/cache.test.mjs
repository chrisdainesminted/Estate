// The tools that put 2010 content into the file store. Everything here is made up on the spot:
// nothing comes from the game.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readGround, readObject, readPlacements, readStance, unlock } from "../cache/archive2010.mjs";
import { toRgb, writeFrame, writeGround, writeItem, writeObject, writePlacements, writeRig } from "../cache/convert.mjs";
import { joinModels, readModel, writeModel } from "../cache/model.mjs";
import { Reader, Store, Writer, pack, readTable, writeTable } from "../cache/store.mjs";

const same = (id) => id;
const ids = Object.fromEntries(["model", "animation", "item", "heldItem", "frames", "rig"].map((kind) => [kind, same]));

test("numbers of every size come back as they were written", () => {
  const w = new Writer(1); // so that it has to grow in the middle of everything
  w.u8(1, 2, 255).u16(65535).u24(0xabcdef).s32(-5).smart(5).smart(300).bigStep(70_000).bigSmart(40_000).signedSmart(-64).signedSmart(500).text("Kalphite");
  const r = new Reader(w.done());
  assert.deepEqual([r.u8(), r.u8(), r.u8(), r.u16(), r.u24(), r.s32()], [1, 2, 255, 65535, 0xabcdef, -5]);
  assert.deepEqual([r.smart(), r.smart(), r.bigStep(), r.bigSmart(), r.signedSmart(), r.signedSmart(), r.text(), r.left], [5, 300, 70_000, 40_000, -64, 500, "Kalphite", 0]);
});

function emptyStore(run) {
  const folder = mkdtempSync(join(tmpdir(), "store-"));
  try {
    writeFileSync(join(folder, "main_file_cache.dat2"), Buffer.alloc(520));
    const store = new Store(folder, { write: true });
    // An index with nothing in it yet, as the game would have it.
    const raw = store.raw.bind(store);
    store.raw = (index, group) => raw(index, group) ?? (index === 255 ? pack(writeTable({ protocol: 7, version: 0, flags: 4, groups: new Map() })) : null);
    run(store, folder);
  } finally { rmSync(folder, { recursive: true, force: true }); }
}

test("a store gives back what was put in, also after it is closed", () => {
  emptyStore((store, folder) => {
    const long = Buffer.from(Array.from({ length: 5_000 }, (_, i) => (i * i) & 255));
    store.put(7, 12, new Map([[0, long]]));
    store.put(7, 190_000, new Map([[3, Buffer.from("three")], [9, Buffer.from("nine")]])); // big numbers are stored differently
    store.put(7, 12, new Map([[0, Buffer.concat([long, long])]]));
    store.save();
    store.close();
    const again = new Store(folder);
    assert.deepEqual(again.files(7, 12).get(0), Buffer.concat([long, long]));
    assert.deepEqual([...again.files(7, 190_000)].map(([id, data]) => [id, data.toString()]), [[3, "three"], [9, "nine"]]);
    assert.equal(again.files(7, 13), undefined);
    again.close();
  });
});

test("the list of an index survives being written and read", () => {
  const groups = new Map([[4, { id: 4, name: -77, crc: 1, size: 5, plainSize: 6, version: 7, files: [0, 3], fileNames: [8, 9] }]]);
  assert.deepEqual(readTable(writeTable({ protocol: 7, version: 3, flags: 5, groups })), { protocol: 7, version: 3, flags: 5, groups });
});

const corner = (x, y, z, group = 0) => ({ at: [x, y, z], group });
const face = (corners, more = {}) => ({ shade: 0, order: 0, group: 0, clear: 0, colour: 5000, ...more, corners });
const model = {
  points: [corner(0, 0, 0, 1), corner(500, -20, 3, 2), corner(-90, 0, 70, 1), corner(1, 2, 3, 4)],
  faces: [face([0, 1, 2]), face([2, 1, 3], { shade: 1, order: 7, group: 9, clear: 80, colour: 63_000 })],
  groups: { points: true, faces: true },
};

test("a model survives being written and read", () => assert.deepEqual(readModel(writeModel(model)), model));

test("joined models keep their own corners", () => {
  const both = readModel(writeModel(joinModels([model, model])));
  assert.equal(both.points.length, 8);
  assert.deepEqual(both.faces[3].corners, [6, 5, 7]);
});

test("a pose moves four times and turns sixteen times less than its 2010 numbers", () => {
  const rig = Buffer.from([3, 1, 2, 3]); // moves, turns, grows
  const frame = new Writer().u8(1).u16(5).u8(3).u8(1, 2, 1).signedSmart(28).signedSmart(-528).signedSmart(100).done();
  const r = new Reader(writeFrame(frame, rig, { rig: (id) => id + 1000 }));
  assert.deepEqual([r.u16(), r.u8(), r.u8(), r.u8(), r.u8()], [1005, 3, 1, 2, 1]);
  assert.deepEqual([r.signedSmart(), r.signedSmart(), r.signedSmart(), r.left], [7, -33, 100, 0]);
});

test("a rig loses the two tables that 2010 added", () => {
  assert.deepEqual([...writeRig(Buffer.from([2, 0, 1, 1, 1, 255, 255, 255, 255, 1, 2, 9, 10, 11]))], [2, 0, 1, 1, 2, 9, 10, 11]);
});

test("objects stay where they were, also with numbers above 65,535", () => {
  const places = [[7, 0, 3, 4, 10, 1], [126_000, 3, 63, 63, 22, 3], [126_000, 0, 0, 0, 0, 2]];
  assert.deepEqual(readPlacements(writePlacements(places)).sort((a, b) => a[0] - b[0] || b[1] - a[1]), places);
});

test("ground gets its floors' new numbers", () => {
  const tiles = Array.from({ length: 4 * 64 * 64 }, () => ({}));
  tiles[1] = { overlay: 200, shape: 6, flags: 4, underlay: 100, height: 9 };
  const old = new Writer(1 << 15);
  for (const tile of tiles) { if (tile.overlay) old.u8(8, 200, 53, 181, 1, 9); else old.u8(0); }
  assert.deepEqual(readGround(old.done())[1], tiles[1]);
  const r = new Reader(writeGround(tiles, { overlay: (id) => id + 1000, underlay: (id) => id + 1000 }));
  assert.deepEqual([r.u16(), r.u16(), r.u16(), r.u16(), r.u16(), r.u16(), r.u8(), r.u16()], [0, 8, 1200, 53, 1181, 1, 9, 0]);
});

test("an object's settings can be read again", () => {
  const object = { name: "Door", width: 2, options: ["Enter", null, "Look"], clip1: true, recolours: [[1, 2]] };
  const w = writeObject(object, [{ shape: 10, model: 190_000 }], ids);
  assert.deepEqual([...w.subarray(0, 7)], [6, 1, 0, 2, 0xe6, 0x30, 10]);
  assert.deepEqual(readObject(w.subarray(7), 0), { name: "Door", width: 2, clip1: true, options: ["Enter", , "Look"], recolours: [[1, 2]] });
});

test("an item can carry where it is worn and its bonuses", () => {
  const data = writeItem({ name: "Maul", options: [null, "Wield"], note: 6 }, ids, { worn: [3, 5], extra: { 2: 40 } });
  const text = data.toString("latin1");
  assert.ok(text.includes("Wield") && text.includes("Drop") && text.includes("Take"));
  assert.ok(data.includes(Buffer.from([13, 3, 14, 5])));
  assert.ok(data.includes(Buffer.from([249, 1, 0, 0, 0, 2, 0, 0, 0, 40])));
});

test("a locked map opens with its key", () => {
  const key = [1, -2, 3, -4], data = Buffer.from("12345abcdefghXYZ");
  // Locking is the same steps the other way round.
  let a = data.readUInt32BE(5), b = data.readUInt32BE(9), sum = 0;
  for (let i = 0; i < 32; i++) {
    a = (a + ((((b << 4) ^ (b >>> 5)) + b) ^ (sum + key[sum & 3]))) >>> 0;
    sum = (sum + 0x9e3779b9) >>> 0;
    b = (b + ((((a << 4) ^ (a >>> 5)) + a) ^ (sum + key[(sum >>> 11) & 3]))) >>> 0;
  }
  const locked = Buffer.from(data);
  locked.writeUInt32BE(a, 5);
  locked.writeUInt32BE(b, 9);
  assert.equal(unlock(locked, key).toString(), data.toString());
});

test("the game's colours become ordinary ones", () => {
  assert.equal(toRgb(0) >> 16, 0);
  const red = toRgb((0 << 10) | (7 << 7) | 64);
  assert.ok(red >> 16 > 200 && (red & 255) < 40);
});

test("a monster with several ways to stand gets the usual one", () => {
  const ways = new Writer().u8(52, 2).u16(700).u8(10).u16(701).u8(90).u8(0);
  assert.equal(readStance(ways.done(), 1).stand, 701);
  const plain = new Writer().u8(1).u16(600).u16(601).u8(52, 1).u16(700).u8(90).u8(0);
  assert.deepEqual([readStance(plain.done(), 1).stand, readStance(plain.done(), 1).walk], [600, 601]);
});
