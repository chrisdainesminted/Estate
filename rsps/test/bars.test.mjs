import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeAll, encode, newBars, readBar, stretch, tint } from "../frame/bars.mjs";
import { image } from "../frame/art.mjs";

/** A bar picture in one colour with a dark edge. */
function bar(width, height, colour, edge = 0x101010) {
  const out = image(width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const dark = !x || !y || x === width - 1 || y === height - 1;
    out.data.writeUInt32BE((((dark ? edge : colour) << 8) | 255) >>> 0, (y * width + x) * 4);
  }
  return out;
}
const at = ({ width, data }, x, y) => data.readUIntBE((y * width + x) * 4, 3);

test("a picture reads back as it was stored, and black stays visible", () => {
  const [back] = decodeAll(encode(bar(9, 5, 0x3366cc, 0)));
  assert.deepEqual([back.width, back.height, at(back, 4, 2), at(back, 0, 0), back.data[3]], [9, 5, 0x3366cc, 1, 255]);
});

test("a longer bar keeps its ends", () => {
  const long = stretch(bar(56, 7, 0x00ff00), 170);
  assert.deepEqual([long.width, at(long, 0, 3), at(long, 1, 3), at(long, 85, 3), at(long, 169, 3)], [170, 0x101010, 0x00ff00, 0x00ff00, 0x101010]);
});

test("the white bar takes a colour", () => {
  assert.equal(at(tint(bar(56, 7, 0xd0d0d0), 0x7347cc), 20, 3) >> 16 > 0x50, true);
});

test("every bar gets the new shape, and its other settings stay", async () => {
  // Fades (3 values), left 100, lost 101, and one of 160 long in teal.
  const files = new Map([["2/33", new Map([[0, Buffer.from([2, 250, 3, 250, 5, 1, 44, 7, 0, 100, 8, 0, 101, 0])], [14, Buffer.from([11, 1, 24, 7, 0, 102, 8, 0, 101, 14, 160, 0])]])]]);
  for (const [id, width, colour] of [[100, 30, 0x00ff00], [101, 30, 0xff0000], [102, 160, 0x00d2ac]]) files.set(`8/${id}`, new Map([[0, encode(bar(width, 5, colour, colour))]]));
  const store = { files: (index, group) => files.get(`${index}/${group}`), put: (index, group, made) => files.set(`${index}/${group}`, made) };
  const several = (pictures) => { // as 2010 stored them: some in one group
    const parts = pictures.map(encode).map((one) => one.subarray(0, 1 + 56 * 7));
    const colours = Buffer.from([0x10, 0x10, 0x10, 0xaa, 0xbb, 0xcc]), count = pictures.length, end = Buffer.alloc(5 + count * 8 + 2);
    end.writeUInt16BE(56, 0); end.writeUInt16BE(7, 2); end[4] = 2;
    for (let i = 0; i < count; i++) { end.writeUInt16BE(56, 5 + (count * 2 + i) * 2); end.writeUInt16BE(7, 5 + (count * 3 + i) * 2); }
    end.writeUInt16BE(count, 5 + count * 8);
    return Buffer.concat([...parts, colours, end]);
  };
  const old = { files: async (_, group) => new Map([[0, several(Array.from({ length: group === 493 ? 2 : 4 }, () => bar(56, 7, 0xaabbcc)))]]) };
  assert.equal(await newBars(store, old), 3);
  const [plain, long] = [0, 14].map((id) => readBar(files.get("2/33").get(id)));
  assert.deepEqual(plain.rest, Buffer.from([2, 250, 3, 250, 5, 1, 44]));
  assert.deepEqual(long.rest, Buffer.from([11, 1, 24, 14, 160]));
  assert.deepEqual([plain, long].map(({ front }) => decodeAll(files.get(`8/${front}`).get(0))[0]).map(({ width, height }) => [width, height]), [[56, 7], [170, 7]]);
});
