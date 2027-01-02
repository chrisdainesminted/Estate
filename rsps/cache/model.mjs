// Reads 2010 models and writes them the way today's client reads them.
//
// 2010 laid a stone, wood or metal surface over a coloured face. Those surfaces don't exist in
// Old School, but each face still has its own colour under them, which is what a player with low
// detail saw. So the surfaces go and the colours stay.
import { Reader, Writer } from "./store.mjs";

/** Below this, a colour is a plain grey: often just a stand-in under a surface. */
const GREY = 128;

/** The three corners of every face, stored as steps from the last corner. */
export function readFaces(data, kindsAt, at, faces) {
  const r = new Reader(data, at);
  let a = 0, b = 0, c = 0, last = 0;
  for (let i = 0; i < faces.length; i++) {
    const kind = data[kindsAt + i];
    if (kind === 1) { a = last + r.signedSmart(); b = a + r.signedSmart(); c = b + r.signedSmart(); }
    else {
      if (kind === 2) b = c;
      else if (kind === 3) a = c;
      else if (kind === 4) [a, b] = [b, a];
      else throw new Error(`Unknown kind of face ${kind}.`);
      c = last + r.signedSmart();
    }
    last = c;
    faces[i].corners = [a, b, c];
  }
}

function readPoints(data, flagsAt, xAt, yAt, zAt, count) {
  const x = new Reader(data, xAt), y = new Reader(data, yAt), z = new Reader(data, zAt);
  const at = [0, 0, 0];
  return Array.from({ length: count }, (_, i) => {
    const flags = data[flagsAt + i];
    if (flags & 1) at[0] += x.signedSmart();
    if (flags & 2) at[1] += y.signedSmart();
    if (flags & 4) at[2] += z.signedSmart();
    return { at: [...at], group: 0 };
  });
}

/** `averages[surface]` is a surface's average colour, for faces that have no colour of their own. */
export function readModel(data, averages = []) {
  const plain = (colour, surface) => (surface >= 0 && colour < GREY && averages[surface] >= GREY ? averages[surface] : colour);
  const newer = data[data.length - 1] === 255 && data[data.length - 2] === 255;
  const end = new Reader(data, data.length - (newer ? 23 : 18));
  const pointCount = end.u16(), faceCount = end.u16(), surfaces = end.u8(), flags = end.u8();
  const order = end.u8(), clear = end.u8(), faceGroups = end.u8();
  const textured = newer ? end.u8() : 0;
  const pointGroups = end.u8();
  const xSize = end.u16(), ySize = end.u16(); end.u16();
  const cornerSize = end.u16();
  const mapSize = newer ? end.u16() : 0;
  const version = newer && flags & 8 ? data[data.length - 24] : 12;
  if (newer && version >= 100) throw new Error(`Unknown model version ${version}.`);

  let at = newer ? surfaces : 0;
  const take = (size) => (at += size) - size;
  const pointFlags = take(pointCount);
  const shadesAt = newer && flags & 1 ? take(faceCount) : -1;
  const kindsAt = take(faceCount);
  const orderAt = order === 255 ? take(faceCount) : -1;
  const faceGroupsAt = faceGroups === 1 ? take(faceCount) : -1;
  const oldShadesAt = !newer && flags === 1 ? take(faceCount) : -1;
  const pointGroupsAt = pointGroups === 1 ? take(pointCount) : -1;
  const clearAt = clear === 1 ? take(faceCount) : -1;
  const cornersAt = take(cornerSize);
  const surfacesAt = textured === 1 ? take(faceCount * 2) : -1;
  take(mapSize);
  const coloursAt = take(faceCount * 2);
  if (!newer) take(surfaces * 6);
  const xAt = take(xSize), yAt = take(ySize), zAt = at;

  const points = readPoints(data, pointFlags, xAt, yAt, zAt, pointCount);
  if (pointGroupsAt >= 0) points.forEach((point, i) => { point.group = data[pointGroupsAt + i]; });
  if (version >= 13) for (const point of points) point.at = point.at.map((value) => value >> 2); // four times finer
  const faces = Array.from({ length: faceCount }, (_, i) => {
    const face = { shade: 0, order: orderAt >= 0 ? data[orderAt + i] : order, group: 0, clear: 0, colour: data.readUInt16BE(coloursAt + 2 * i) };
    if (shadesAt >= 0) face.shade = data[shadesAt + i];
    if (faceGroupsAt >= 0) face.group = data[faceGroupsAt + i];
    if (clearAt >= 0) face.clear = data[clearAt + i];
    if (surfacesAt >= 0) face.colour = plain(face.colour, data.readUInt16BE(surfacesAt + 2 * i) - 1);
    if (oldShadesAt >= 0) {
      const shade = data[oldShadesAt + i];
      face.shade = shade & 1;
      if (shade & 2) face.colour = averages[face.colour] ?? 127; // the old way: the colour is the surface's number
    }
    return face;
  });
  readFaces(data, kindsAt, cornersAt, faces);
  return { points, faces, groups: { points: pointGroups === 1, faces: faceGroups === 1 } };
}

/** The same, as it is stored when it has been in the game from long ago. */
function readOlder(data, whole) {
  const end = new Reader(data, data.length - 23), pointCount = end.u16(), faceCount = end.u16();
  const [maps, looks, order, clear, faceGroups] = Array.from({ length: 7 }, () => end.u8()), [xSize, ySize, , cornerSize, groupSize] = Array.from({ length: 5 }, () => end.u16());
  let at = 0;
  const take = (size) => (at += size) - size, flagsAt = take(pointCount), kindsAt = take(faceCount);
  const orderAt = order === 255 ? take(faceCount) : -1;
  if (faceGroups === 1) take(faceCount);
  const looksAt = looks === 1 ? take(faceCount) : -1;
  take(groupSize);
  const clearAt = clear === 1 ? take(faceCount) : -1, cornersAt = take(cornerSize), coloursAt = take(faceCount * 2);
  take(maps * 6);
  const xAt = take(xSize), yAt = take(ySize), points = readPoints(data, flagsAt, xAt, yAt, at, pointCount);
  // A face that shows a picture has the picture's number where others have their colour.
  const faces = Array.from({ length: faceCount }, (_, i) => ({ shade: whole && looksAt >= 0 ? data[looksAt + i] & 1 : 0, order: whole ? (orderAt >= 0 ? data[orderAt + i] : order) : 0, group: 0, clear: clearAt >= 0 ? data[clearAt + i] : 0, colour: looksAt >= 0 && data[looksAt + i] & 2 ? 0 : data.readUInt16BE(coloursAt + 2 * i) }));
  readFaces(data, kindsAt, cornersAt, faces);
  return { points, faces, groups: { points: false, faces: false } };
}

/**
 * One of the game's own of today, without its pictures and what moves it: its points, and each face with its colour.
 * `whole` also keeps which faces are drawn over others, and which are one flat colour.
 */
export function readTodays(data, { whole = false } = {}) {
  if (data[data.length - 2] === 255 && data[data.length - 1] === 254) return readOlder(data, whole);
  if (data[data.length - 1] !== 253 || data[data.length - 2] !== 255) throw new Error("This model is stored in another way.");
  const end = new Reader(data, data.length - 26), pointCount = end.u16(), faceCount = end.u16();
  const [maps, shades, order, clear, faceGroups, textured] = Array.from({ length: 8 }, () => end.u8()), [xSize, ySize, , cornerSize, mapSize, groupSize] = Array.from({ length: 6 }, () => end.u16());
  let at = maps;
  const take = (size) => (at += size) - size, flagsAt = take(pointCount);
  const shadesAt = shades === 1 ? take(faceCount) : -1, kindsAt = take(faceCount), orderAt = order === 255 ? take(faceCount) : -1;
  if (faceGroups === 1) take(faceCount);
  take(groupSize);
  const clearAt = clear === 1 ? take(faceCount) : -1, cornersAt = take(cornerSize);
  if (textured === 1) take(faceCount * 2);
  take(mapSize);
  const coloursAt = take(faceCount * 2), xAt = take(xSize), yAt = take(ySize);
  const points = readPoints(data, flagsAt, xAt, yAt, at, pointCount);
  const faces = Array.from({ length: faceCount }, (_, i) => ({ shade: whole && shadesAt >= 0 ? data[shadesAt + i] : 0, order: whole ? (orderAt >= 0 ? data[orderAt + i] : order) : 0, group: 0, clear: clearAt >= 0 ? data[clearAt + i] : 0, colour: data.readUInt16BE(coloursAt + 2 * i) }));
  readFaces(data, kindsAt, cornersAt, faces);
  return { points, faces, groups: { points: false, faces: false } };
}

/** Several models as one. */
export function joinModels(models) {
  const points = [], faces = [];
  for (const model of models) {
    const from = points.length;
    points.push(...model.points);
    faces.push(...model.faces.map((face) => ({ ...face, corners: face.corners.map((corner) => corner + from) })));
  }
  const any = (kind) => models.some((model) => model.groups[kind]);
  return { points, faces, groups: { points: any("points"), faces: any("faces") } };
}

/**
 * A face with a `texture` shows that picture instead of its colour. `maps` says how pictures lie on
 * the model: each entry is three points, where a picture's corner is, its right end and its lower
 * end, and a face's `map` names the entry it uses.
 */
export function writeModel({ points, faces, groups, maps = [] }) {
  const flags = new Writer(points.length), x = new Writer(), y = new Writer(), z = new Writer(), corners = new Writer();
  const step = (w, value) => {
    if (value < -16384 || value >= 16384) throw new Error("This model is too large to store.");
    w.signedSmart(value);
  };
  let last = [0, 0, 0];
  for (const { at } of points) {
    let flag = 0;
    [x, y, z].forEach((w, i) => { if (at[i] !== last[i]) { flag |= 1 << i; step(w, at[i] - last[i]); } });
    flags.u8(flag);
    last = at;
  }
  let from = 0;
  for (const { corners: [a, b, c] } of faces) { step(corners, a - from); step(corners, b - a); step(corners, c - b); from = c; }
  const column = (of, read) => Buffer.from(of.map(read));
  const some = (read) => faces.some(read);
  const oneOrder = !some((face) => face.order !== faces[0].order) && (faces[0]?.order ?? 0) !== 255;
  const shaded = some((face) => face.shade), clear = some((face) => face.clear), textured = some((face) => face.texture !== undefined);
  const w = new Writer(points.length * 8 + faces.length * 8);
  w.bytes(Buffer.alloc(maps.length));
  w.bytes(flags.done());
  if (shaded) w.bytes(column(faces, (face) => face.shade));
  w.bytes(Buffer.alloc(faces.length, 1));
  if (!oneOrder) w.bytes(column(faces, (face) => face.order));
  if (groups.faces) w.bytes(column(faces, (face) => face.group));
  if (groups.points) w.bytes(column(points, (point) => point.group));
  if (clear) w.bytes(column(faces, (face) => face.clear));
  w.bytes(corners.done());
  if (textured) for (const face of faces) w.u16((face.texture ?? -1) + 1);
  const mapped = textured && maps.length ? faces.filter((face) => face.texture !== undefined) : [];
  for (const face of mapped) w.u8((face.map ?? -1) + 1);
  for (const face of faces) w.u16(face.colour);
  w.bytes(x.done()).bytes(y.done()).bytes(z.done());
  for (const map of maps) w.u16(...map);
  if (points.length > 65535 || faces.length > 65535 || corners.at > 65535) throw new Error("This model is too large to store.");
  w.u16(points.length, faces.length).u8(maps.length, shaded ? 1 : 0, oneOrder ? faces[0]?.order ?? 0 : 255, clear ? 1 : 0, groups.faces ? 1 : 0, textured ? 1 : 0, groups.points ? 1 : 0);
  return w.u16(x.at, y.at, z.at, corners.at, mapped.length).u8(255, 255).done();
}
