// The 3rd age longsword hangs in front of the hand that should hold it, and between its guard and the end of its hilt there
// is nothing: the fist is meant to hide that. Ours is a copy with a handle, held by it. The copy is made from the game's
// own file on the computer it is installed on.
import { readFaces, writeModel } from "../cache/model.mjs";
import { Reader } from "../cache/store.mjs";

/** The game's sword as it is worn. */
export const WORN = 28618;
/** What moves a sword with the hand: longswords go by this. */
const LONGSWORD = 27;
/** The middle of the handle: across, down (up is less) and back. */
const GRIP = [-29.5, -98.5, 1];
/** How far down and back the sword goes, and how much its blade goes up, in degrees. */
const MOVE = [2, 6], TILT = 5;
/** Half as long as the handle is, how thick it is, and its colour: the dark one of the hilt. */
const HALF = 5, THICK = [1.6, 2.2], DARK = 43146, SIDES = 6;

/** The game's newest kind of file, as far as this sword needs: no pictures, one order for all faces. */
export function readWorn(data) {
  const footer = data.length - 26, byte = (at) => data[footer + at], size = (at) => data.readUInt16BE(footer + at);
  const count = size(0), faceCount = size(2), maps = byte(4);
  if (data.readUInt16BE(data.length - 2) !== 0xfffd || byte(5) || byte(6) === 255 || byte(7) || byte(8) !== 1 || byte(9) || byte(10) !== 1 || size(22) !== count) throw new Error("The 3rd age longsword's shape is not what it was.");
  let at = maps;
  const take = (bytes) => (at += bytes) - bytes;
  const flags = take(count), kinds = take(faceCount), faceGroups = take(faceCount), pointGroups = take(count), corners = take(size(18));
  take(size(20));
  const colours = take(faceCount * 2), ways = [12, 14, 16].map((way) => new Reader(data, take(size(way)))), here = [0, 0, 0];
  const points = Array.from({ length: count }, (_, i) => {
    ways.forEach((r, way) => { if (data[flags + i] & 1 << way) here[way] += r.signedSmart(); });
    return { at: [...here], group: data[pointGroups + i] };
  });
  const faces = Array.from({ length: faceCount }, (_, i) => ({ shade: 0, order: byte(6), group: data[faceGroups + i], clear: 0, colour: data.readUInt16BE(colours + 2 * i) }));
  readFaces(data, kinds, corners, faces);
  return { points, faces, groups: { points: true, faces: true } };
}

/** Where a point of the game's sword is on ours. */
export function inHand([x, y, z]) {
  const turn = TILT * Math.PI / 180, down = y - GRIP[1], back = z - GRIP[2];
  return [x, Math.round(GRIP[1] + MOVE[0] + down * Math.cos(turn) + back * Math.sin(turn)), Math.round(GRIP[2] + MOVE[1] + back * Math.cos(turn) - down * Math.sin(turn))];
}

/** The file of the worn sword, with a handle, in the hand. */
export function holdSword(data) {
  const { points, faces, groups } = readWorn(data), first = points.length, like = faces[0];
  for (const end of [-HALF, HALF]) for (let i = 0; i < SIDES; i++) {
    const turn = i / SIDES * 2 * Math.PI;
    points.push({ at: [Math.round(GRIP[0] + Math.cos(turn) * THICK[0]), GRIP[1] + Math.sin(turn) * THICK[1], GRIP[2] + end], group: 0 });
  }
  for (let i = 0; i < SIDES; i++) {
    const next = (i + 1) % SIDES, [a, b, c, d] = [i, next, i + SIDES, next + SIDES].map((n) => first + n);
    faces.push({ ...like, colour: DARK, corners: [a, c, b] }, { ...like, colour: DARK, corners: [b, c, d] });
  }
  return writeModel({ points: points.map(({ at }) => ({ at: inHand(at), group: LONGSWORD })), faces, groups });
}
