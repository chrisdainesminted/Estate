/**
 * Makes the moving shapes for the website out of the game's own files on this computer. They belong to Jagex: they are
 * made here, stay here, and are never part of our own folder.
 *   shapes.mjs <tsps folder> <our folder> <folder to write in>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { NpcType } from "TSPS/client/rs/config/npctype/NpcType";
import { SeqType } from "TSPS/client/rs/config/seqtype/SeqType";
import { ByteBuffer } from "TSPS/client/rs/io/ByteBuffer";
import { ModelData } from "TSPS/client/rs/model/ModelData";

const [tsps, ours, out] = process.argv.slice(2);
const ourOwn = (file: string) => import(pathToFileURL(join(ours, file)).href);
const { Store, Reader } = await ourOwn("cache/store.mjs"), { bzip2From } = await ourOwn("frame/art.mjs");
const folder = join(tsps, "server/caches", readFileSync(join(tsps, "server/target.txt"), "utf8").trim());
const store = new Store(folder, { bzip2: bzip2From(tsps) }), info = JSON.parse(readFileSync(join(folder, "info.json"), "utf8"));
const FRAMES = 0, RIGS = 1, SETTINGS = 2, MODELS = 7, NPCS = 9, SEQUENCES = 12;
const [npcs, sequences] = [NPCS, SEQUENCES].map((group) => store.files(SETTINGS, group));

function read(Type: any, from: any, id: number): any {
  const type = new Type(id, info);
  type.decode(new ByteBuffer(new Int8Array(from.get(id))));
  return type;
}
function rigOf(id: number) {
  const [data]: any = store.files(RIGS, id).values(), count = data[0], types = [...data.subarray(1, 1 + count)];
  let at = 1 + 2 * count;
  return { types, labels: [...data.subarray(1 + count, 1 + 2 * count)].map((long) => { const part = [...data.subarray(at, at + long)]; at += long; return part; }) };
}
/** One moment of a movement: what each part of the rig does. */
function momentOf([group, file]: number[]) {
  const data = store.files(FRAMES, group).get(file), rig = rigOf(data.readUInt16BE(0)), count = data[2], rest = new Reader(data, 3 + count);
  const moves = [...data.subarray(3, 3 + count)].map((flags, i) => (flags ? [1, 2, 4].map((bit) => (flags & bit ? rest.signedSmart() : rig.types[i] === 3 ? 128 : 0)) : null));
  return { rig, moves };
}
function load(id: number) {
  const npc = read(NpcType, npcs, id), models = npc.modelIds.map((model: number) => ModelData.decode(new Int8Array([...store.files(MODELS, model).values()][0] as any)));
  const model: any = ModelData.merge(models, models.length), from = npc.recolorFrom ?? [], to = npc.recolorTo ?? [];
  return { count: model.verticesCount, clear: [...model.indices1].map((_, i) => ((model.faceAlphas?.[i] ?? 0) & 255) >= 120), at: [model.verticesX, model.verticesY, model.verticesZ].map((one) => Float64Array.from(one)), skins: [...(model.vertexSkins ?? [])],
    faces: [...model.indices1].map((a, i) => [a, model.indices2[i], model.indices3[i]]), colours: [...model.faceColors].map((colour) => { const own = colour & 0xffff, i = from.indexOf(own); return i < 0 ? own : to[i]; }) };
}
/** The game's own way of moving a shape. */
function pose(model: any, { rig, moves }: any) {
  const [x, y, z] = model.at.map((one: any) => one.slice());
  let origin = [0, 0, 0], reset = -1, last = -1;
  const parts = new Map(), pointsOf = (group: number) => {
    if (!parts.has(group)) { const skins = new Set(rig.labels[group]); parts.set(group, model.skins.flatMap((skin: number, i: number) => (skins.has(skin) ? [i] : []))); }
    return parts.get(group);
  };
  const turnAbout = (group: number, move: number[]) => { const points = pointsOf(group), sum = [0, 0, 0]; for (const i of points) { sum[0] += x[i]; sum[1] += y[i]; sum[2] += z[i]; } origin = sum.map((one, k) => one / (points.length || 1) + move[k]); };
  moves.forEach((move: number[] | null, group: number) => {
    const type = rig.types[group];
    if (type === 0) reset = group;
    if (!move) return;
    if (type === 0) { last = group; return turnAbout(group, move); }
    if (type <= 3 && reset > last) { turnAbout(reset, [0, 0, 0]); last = reset; }
    const [sx, sy, sz] = move.map((turn) => Math.sin(turn * Math.PI / 128)), [cx, cy, cz] = move.map((turn) => Math.cos(turn * Math.PI / 128));
    for (const i of type >= 1 && type <= 3 ? pointsOf(group) : []) {
      if (type === 1) { x[i] += move[0]; y[i] += move[1]; z[i] += move[2]; continue; }
      let a = x[i] - origin[0], b = y[i] - origin[1], c = z[i] - origin[2], old;
      if (type === 3) { a *= move[0] / 128; b *= move[1] / 128; c *= move[2] / 128; } else {
        old = a; a = sz * b + cz * old; b = cz * b - sz * old;
        old = b; b = cx * old - sx * c; c = sx * old + cx * c;
        old = c; c = cy * old - sy * a; a = sy * old + cy * a;
      }
      x[i] = a + origin[0]; y[i] = b + origin[1]; z[i] = c + origin[2];
    }
  });
  return [x, y, z];
}
const sizeOf = ([x, y, z]: any, [a, b, c]: number[]) => { const u = [x[b] - x[a], y[b] - y[a], z[b] - z[a]], v = [x[c] - x[a], y[c] - y[a], z[c] - z[a]]; return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); };
/** What belongs to other movements lies about in crumbs. Only what hangs together in every movement here is kept. */
function whole(model: any, moments: any[], crumbs: number, skip: number[]) {
  const keep = new Set<number>();
  for (const at of moments) {
    const up = [...Array(model.count).keys()], root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = new Map();
    const big = model.faces.map((face: number[]) => sizeOf(at, face) > 1);
    for (let i = 0; i < model.count; i++) { const key = at.map((one: any) => Math.round(one[i] / 1.5)).join(); if (seen.has(key)) up[root(i)] = root(seen.get(key)); else seen.set(key, i); }
    model.faces.forEach(([a, b, c]: number[], i: number) => { if (big[i]) { up[root(b)] = root(a); up[root(c)] = root(a); } });
    const many = new Map(); model.faces.forEach(([a]: number[], i: number) => { if (big[i]) many.set(root(a), (many.get(root(a)) ?? 0) + 1); });
    model.faces.forEach(([a]: number[], i: number) => { if (big[i] && many.get(root(a)) > crumbs) keep.add(i); });
  }
  return [...keep].sort((a, b) => a - b).filter((i) => !model.clear[i] && !skip.includes(model.colours[i]));
}

const { COLOURS: GOLD } = await ourOwn("worldboss/solgrim.mjs"), { COLOURS: BONE } = await ourOwn("worldboss/skarn.mjs");
/** `glows`: the colours that shine. `scale`: how much larger the game shows it. */
const CAST = [
  { name: "solgrim", npc: 8094, scale: 227, colours: GOLD, glows: [5056, 7110], crumbs: 12, moves: { stand: 7902, breath: 7901, roar: 7914, claw: 7900, tail: 7912 } },
  { name: "skarn", npc: 11246, scale: 256, colours: BONE, glows: [33604, 20416], crumbs: 12, moves: { stand: 9276, smash: 9277, chain: 9279 } },
  { name: "knight", npc: 1545, scale: 128, moves: { stand: 711 } },
  { name: "captain", npc: 5383, scale: 128, moves: { stand: 711 } },
  { name: "wizard", npc: 2955, scale: 128, moves: { stand: 711 } },
  { name: "ranger", npc: 1576, scale: 128, moves: { stand: 711 } },
];
const SKIP = [953, 706, 898], TICK = 20;
mkdirSync(out, { recursive: true });
for (const { name, npc, scale, colours = [], glows = [], crumbs = 0, moves } of CAST as any[]) {
  const model = load(npc), to = new Map(colours), shown: any = {}, all: any[] = [];
  for (const [move, id] of Object.entries(moves)) {
    const sequence = read(SeqType, sequences, id as number);
    const moments = sequence.frameIds.map((frame: number) => pose(model, momentOf([frame >>> 16, frame & 0xffff])));
    shown[move] = { from: all.length, lengths: [...sequence.frameLengths].slice(0, moments.length).map((long: number) => Math.max(1, long) * TICK) };
    all.push(...moments);
  }
  const faces = whole(model, all, crumbs, SKIP), number = new Map(), used: number[] = [];
  const corners = faces.flatMap((i) => model.faces[i].map((point: number) => { if (!number.has(point)) { number.set(point, used.length); used.push(point); } return number.get(point); }));
  const head = Buffer.from(JSON.stringify({ name, points: used.length, faces: faces.length, moments: all.length, scale: scale / 128 / 128, moves: shown }).padEnd(2048));
  const paint = faces.map((i) => { const own = model.colours[i], colour = (to.get(own) as number) ?? own; return colour | (glows.includes(own) ? 0x10000 : 0); });
  const places = new Int16Array(all.length * used.length * 3);
  all.forEach((at, m) => used.forEach((point, i) => { for (let k = 0; k < 3; k++) places[(m * used.length + i) * 3 + k] = Math.round(at[k][point] * 8 > 32767 ? 32767 : Math.max(-32768, at[k][point] * 8)); }));
  const bytes = Buffer.concat([head, Buffer.from(Uint32Array.from(paint).buffer), Buffer.from(Uint16Array.from([...corners, ...(corners.length % 2 ? [0] : [])]).buffer), Buffer.from(places.buffer)]);
  writeFileSync(join(out, `${name}.shape`), bytes);
  console.log(name, "faces", faces.length, "points", used.length, "moments", all.length, Object.entries(shown).map(([move, one]: any) => `${move} ${one.lengths.length}/${one.lengths.reduce((a: number, b: number) => a + b, 0)}ms`).join(", "), `${Math.round(bytes.length / 1024)} kB`);
}
/** The still things around them: pieces of their two places, which are our own, and lights of their fights as the game has them. */
const Throne = await ourOwn("worldboss/throne.mjs"), Den = await ourOwn("worldboss/den.mjs"), STAR = 1_714_104, SPIKES = 1_714_311;
const flat = (piece: any) => ({ points: piece.points.map(({ at }: any) => at), faces: piece.faces.map((face: any) => [...(face.points ?? face.corners ?? [face.a, face.b, face.c]).slice(0, 3), face.colour]) });
const light = (id: number) => { const m: any = ModelData.decode(new Int8Array([...store.files(MODELS, id).values()][0] as any)); return { points: [...m.verticesX].map((x, i) => [x, m.verticesY[i], m.verticesZ[i]]), faces: [...m.indices1].map((a, i) => [a, m.indices2[i], m.indices3[i], m.faceColors[i] & 0xffff]) }; };
const PIECES = { gold: flat(Throne.column({ tall: 6.4, gold: true }, 41)), broken: flat(Throne.column({ tall: 4.2 }, 44)), low: flat(Throne.column({ tall: 2 }, 46)), shard: flat(Throne.shard(1.6, 58)), inlay: flat(Throne.inlay()), fire: flat(Den.fire()), heap: flat(Den.heap(5)), heap2: flat(Den.heap(9)), star: light(STAR), spikes: light(SPIKES) };
writeFileSync(join(out, "pieces.json"), JSON.stringify(PIECES, (_, value) => (typeof value === "number" ? Math.round(value * 10) / 10 : value)));
store.close();
