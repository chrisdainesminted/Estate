// RuneScape as it was on 31 December 2010 (revision 634), read from the OpenRS2 archive.
//
// Everything in it is Jagex's. It is fetched by the PC that plays the game, kept in the TSPS
// folder there, and never added to this repository.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Reader, readTable, split, unpack } from "./store.mjs";

const SITE = "https://archive.openrs2.org/caches/runescape";
const NOW = 1192;
/** The game of May 2013. It no longer locked its maps, and for a few squares nobody kept the key of 2010. */
const LATER = 553;
const META = 255, MAPS = 5;
/** Requests at a time. The archive is run by volunteers. */
const LANES = 12;

export async function download(path, cache = NOW) {
  for (let attempt = 1; ; attempt++) {
    try {
      const answer = await fetch(`${SITE}/${cache}/${path}`, { signal: AbortSignal.timeout(30_000) });
      if (!answer.ok) throw new Error(`the archive answered ${answer.status}`);
      return Buffer.from(await answer.arrayBuffer());
    } catch (error) {
      if (attempt === 4) throw new Error(`Could not get ${path} from archive.openrs2.org: ${error.message}`);
      await new Promise((done) => setTimeout(done, attempt * 1000));
    }
  }
}

/** Undoes the lock on a map's objects. The game sent each player the keys to the maps around them. */
export function unlock(data, key) {
  const out = Buffer.from(data);
  for (let at = 5; at + 8 <= data.length; at += 8) {
    let a = data.readUInt32BE(at), b = data.readUInt32BE(at + 4);
    let sum = (0x9e3779b9 * 32) >>> 0;
    for (let round = 0; round < 32; round++) {
      b = (b - ((((a << 4) ^ (a >>> 5)) + a) ^ (sum + key[(sum >>> 11) & 3]))) >>> 0;
      sum = (sum - 0x9e3779b9) >>> 0;
      a = (a - ((((b << 4) ^ (b >>> 5)) + b) ^ (sum + key[sum & 3]))) >>> 0;
    }
    out.writeUInt32BE(a, at);
    out.writeUInt32BE(b, at + 4);
  }
  return out;
}

export function hash(name) {
  let value = 0;
  for (const letter of name) value = (value * 31 + letter.charCodeAt(0)) | 0;
  return value;
}

export class Archive2010 {
  #tables = new Map();
  #groups = new Map();
  #keys;
  #names;
  #later;

  constructor(folder, { bzip2, get = download, log = () => {} } = {}) {
    mkdirSync(folder, { recursive: true });
    Object.assign(this, { folder, bzip2, get, log });
  }

  /** Something from the archive, from this computer if it was fetched before. */
  async #file(path, name, cache) {
    const file = join(this.folder, name);
    if (existsSync(file)) return readFileSync(file);
    const data = await this.get(path, cache);
    writeFileSync(`${file}.part`, data);
    renameSync(`${file}.part`, file); // never half a file, even if the PC is switched off
    return data;
  }

  #raw(index, group) {
    return this.#file(`archives/${index}/groups/${group}.dat`, `${index}_${group}.dat`);
  }

  async table(index) {
    if (!this.#tables.has(index)) this.#tables.set(index, readTable(unpack(await this.#raw(META, index), this.bzip2)));
    return this.#tables.get(index);
  }

  /** Fetches many groups at once, so asking for each of them later is quick. */
  async fetch(index, groups, what) {
    const { groups: known } = await this.table(index);
    const missing = [...new Set(groups)].filter((group) => known.has(group) && !existsSync(join(this.folder, `${index}_${group}.dat`)));
    if (!missing.length) return;
    this.log(`  ${what}: ${missing.length}`);
    const next = missing.values();
    await Promise.all(Array.from({ length: LANES }, async () => { for (const group of next) await this.#raw(index, group); }));
  }

  /** A group's files, by number. Undefined if the game had no such group. */
  async files(index, group, key) {
    const entry = (await this.table(index)).groups.get(group);
    if (!entry) return undefined;
    const raw = await this.#raw(index, group);
    return split(unpack(key ? unlock(raw, key) : raw, this.bzip2), entry.files);
  }

  /** One file, where a group holds many small ones (settings of monsters, items and so on). */
  async file(index, group, file) {
    const at = `${index}/${group}`;
    if (!this.#groups.has(at)) this.#groups.set(at, await this.files(index, group));
    return this.#groups.get(at)?.get(file);
  }

  /** The ground and the objects of a map square, or null where there was none. */
  async map(x, y) {
    if (!this.#names) this.#names = new Map([...(await this.table(MAPS)).groups.values()].map((group) => [group.name, group.id]));
    if (!this.#keys) this.#keys = new Map(JSON.parse(await this.#file("keys.json", "keys.json")).map((entry) => [entry.name, entry.key]));
    const ground = this.#names.get(hash(`m${x}_${y}`));
    const objects = this.#names.get(hash(`l${x}_${y}`));
    const key = this.#keys.get(`l${x}_${y}`);
    if (ground === undefined || objects === undefined) return null;
    const only = async (group, lock) => [...(await this.files(MAPS, group, lock)).values()][0];
    const placed = key ? await only(objects, key) : await this.#laterObjects(x, y);
    return placed ? { ground: await only(ground), objects: placed } : null;
  }

  /** A whole group of the game of 2013. */
  async later(index, group) {
    return unpack(await this.#file(`archives/${index}/groups/${group}.dat`, `${LATER}_${index}_${group}.dat`, LATER), this.bzip2);
  }

  /** The objects of a square as they stood in 2013, when a square's files sat together under its own number. */
  async #laterObjects(x, y) {
    this.#later ??= readTable(await this.later(META, MAPS));
    const group = x | (y << 7), entry = this.#later.groups.get(group);
    return entry ? split(await this.later(MAPS, group), entry.files).get(0) : null;
  }

  mapGroups(x, y) {
    return ["m", "l"].map((kind) => this.#names?.get(hash(`${kind}${x}_${y}`))).filter((group) => group !== undefined);
  }
}

// ---- reading settings ----

const recolours = (r) => Array.from({ length: r.u8() }, () => [r.u16(), r.u16()]);
const none = (value) => (value === 65535 ? -1 : value);

function settings(data, read, what) {
  const r = new Reader(data);
  const out = {};
  for (let code; (code = r.u8()); ) if (read(out, code, r) === false) throw new Error(`Unknown setting ${code} in ${what}.`);
  if (r.left) throw new Error(`${what} was not read to its end.`);
  return out;
}

/** Extra settings that scripts use. None of them matter here. */
function skipParams(r) {
  for (let i = r.u8(); i > 0; i--) { const text = r.u8(); r.u24(); if (text) r.text(); else r.s32(); }
}

export const readObject = (data, id) => settings(data, (o, code, r) => {
  if (code === 1 || code === 5) {
    const shapes = () => Array.from({ length: r.u8() }, () => ({ shape: r.s8(), models: Array.from({ length: r.u8() }, () => r.u16()) }));
    o.shapes = shapes();
    if (code === 5) shapes(); // simpler models for slow computers
  } else if (code === 2) o.name = r.text();
  else if (code === 14) o.width = r.u8();
  else if (code === 15) o.length = r.u8();
  else if (code === 17) { o.walkThrough = true; }
  else if (code === 18) o.shootOver = true;
  else if (code === 19) o.interactive = r.u8();
  else if (code === 21) o.contour = 0;
  else if (code === 22) o.smooth = true;
  else if (code === 23) o.modelClipped = true;
  else if (code === 24) o.animation = none(r.u16());
  else if (code === 27) o.clip1 = true;
  else if (code === 28) o.displacement = r.u8();
  else if (code === 29) o.ambient = r.s8();
  else if (code === 39) o.contrast = r.s8();
  else if (code >= 30 && code < 35) (o.options ??= [])[code - 30] = r.text();
  else if (code === 40) o.recolours = recolours(r);
  else if (code === 41) o.retextures = recolours(r);
  else if (code === 42) o.palette = Array.from({ length: r.u8() }, () => r.s8());
  else if (code === 44 || code === 45) r.u16();
  else if (code === 62) o.mirrored = true;
  else if (code === 64) o.noShadow = true;
  else if (code === 65) o.scaleX = r.u16();
  else if (code === 66) o.scaleY = r.u16();
  else if (code === 67) o.scaleZ = r.u16();
  else if (code === 69) o.blockedSides = r.u8();
  else if (code === 70) o.offsetX = r.s16() << 2;
  else if (code === 71) o.offsetY = r.s16() << 2;
  else if (code === 72) o.offsetZ = r.s16() << 2;
  else if (code === 73) o.obstructsGround = true;
  else if (code === 74) o.hollow = true;
  else if (code === 75) o.supportsItems = r.u8();
  else if (code === 77 || code === 92) {
    o.varbit = none(r.u16());
    o.varp = none(r.u16());
    const last = code === 92 ? none(r.u16()) : -1;
    o.variants = Array.from({ length: r.u8() + 1 }, () => none(r.u16()));
    o.variants.push(last);
  } else if (code === 78) { r.u16(); r.u8(); }
  else if (code === 79) { r.u16(); r.u16(); r.u8(); for (let i = r.u8(); i > 0; i--) r.u16(); }
  else if (code === 81) o.contour = r.u8() * 256;
  else if (code === 93) { r.u16(); o.contour ??= 0; }
  else if (code === 95) { r.u16(); o.contour ??= 0; }
  else if (code === 94) o.contour ??= 0;
  else if (code === 99 || code === 100) { r.u8(); r.u16(); }
  else if (code === 101 || code === 104 || code === 178) r.u8();
  else if (code === 102 || code === 107 || code === 167) r.u16();
  else if (code === 106) o.randomAnimations = Array.from({ length: r.u8() }, () => [r.u16(), r.u8()]);
  else if (code >= 150 && code < 155) (o.options ??= [])[code - 150] = r.text();
  else if (code === 160) r.bytes(2 * r.u8());
  else if (code === 162) { r.s32(); o.contour ??= 0; }
  else if (code === 163) o.tint = [r.s8(), r.s8(), r.s8(), r.u8()];
  else if (code >= 164 && code <= 166) r.s16();
  else if (code === 170 || code === 171) r.smart();
  else if (code === 173) { r.u16(); r.u16(); }
  else if (code === 249) skipParams(r);
  else return [82, 88, 89, 90, 91, 96, 97, 98, 103, 105, 168, 169, 177].includes(code);
}, `object ${id}`);

/** Which objects stand where in a map square: [object, plane, x, y, shape, rotation]. */
export function readPlacements(data) {
  const r = new Reader(data);
  const out = [];
  let id = -1;
  for (let step; (step = r.bigStep()); ) {
    id += step;
    let place = 0;
    for (let move; (move = r.smart()); ) {
      place += move - 1;
      const how = r.u8();
      out.push([id, place >> 12, (place >> 6) & 63, place & 63, how >> 2, how & 3]);
    }
  }
  return out;
}

export const readMonster = (data, id) => settings(data, (o, code, r) => {
  if (code === 1) o.models = Array.from({ length: r.u8() }, () => none(r.u16())).filter((model) => model >= 0);
  else if (code === 2) o.name = r.text();
  else if (code === 12) o.size = r.u8();
  else if (code >= 30 && code < 35) (o.options ??= [])[code - 30] = r.text();
  else if (code === 40) o.recolours = recolours(r);
  else if (code === 41) recolours(r);
  else if (code === 42) r.bytes(r.u8());
  else if (code === 60) o.heads = Array.from({ length: r.u8() }, () => r.u16());
  else if (code === 93) o.hidden = true;
  else if (code === 95) o.level = r.u16();
  else if (code === 97) o.width = r.u16();
  else if (code === 98) o.height = r.u16();
  else if (code === 99) o.drawnFirst = true;
  else if (code === 100) o.ambient = r.s8();
  else if (code === 101) o.contrast = r.s8();
  else if (code === 102) o.icon = r.u16();
  else if (code === 122 || code === 123 || code === 137 || code === 138 || code === 139 || code === 142) r.u16();
  else if (code === 103) o.turn = r.u16();
  else if (code === 106 || code === 118) { r.u16(); r.u16(); if (code === 118) r.u16(); for (let i = r.u8(); i >= 0; i--) r.u16(); }
  else if (code === 107) o.untouchable = true;
  else if (code === 113) r.s32();
  else if (code === 114) r.u16();
  else if (code === 119 || code === 125 || code === 128 || code === 140 || code === 163 || code === 165 || code === 168) r.u8();
  else if (code === 121) r.bytes(4 * r.u8());
  else if (code === 127) o.stance = r.u16();
  else if (code === 134) r.bytes(9);
  else if (code === 135 || code === 136) r.bytes(3);
  else if (code >= 150 && code < 155) (o.options ??= [])[code - 150] = r.text();
  else if (code === 155 || code === 164) r.s32();
  else if (code === 160) r.bytes(2 * r.u8());
  else if (code === 249) skipParams(r);
  else return [109, 111, 141, 143, 158, 159, 162].includes(code);
}, `monster ${id}`);

/** How something stands and walks: monsters share these. */
export const readStance = (data, id) => settings(data, (o, code, r) => {
  if (code === 1) { const stand = none(r.u16()); if (stand >= 0) o.stand = stand; o.walk = none(r.u16()); }
  else if (code === 6) o.run = none(r.u16());
  else if (code >= 2 && code <= 5) r.u16();
  else if (code >= 7 && code <= 9) r.u16();
  else if (code === 26 || code === 54) r.u16();
  else if (code === 27) r.bytes(13);
  else if (code === 28) r.bytes(12);
  else if ([29, 31, 34, 37, 53].includes(code)) r.u8();
  else if ([30, 32, 33, 35, 36].includes(code)) r.u16();
  else if (code === 40) o.back = none(r.u16());
  else if (code === 41) o.left = none(r.u16());
  else if (code === 42) o.right = none(r.u16());
  else if (code >= 38 && code <= 51) r.u16();
  else if (code === 52) {
    // Several ways to stand, each with how often it's used. Old School knows one: the usual one.
    const ways = Array.from({ length: r.u8() }, () => ({ stand: r.u16(), often: r.u8() }));
    if (!(o.stand >= 0)) o.stand = ways.reduce((a, b) => (b.often > a.often ? b : a)).stand;
  }
  else if (code === 55) r.bytes(3);
  else if (code === 56) r.bytes(7);
  else return false;
}, `stance ${id}`);

const ITEM_MODELS = { 1: "model", 23: "man", 24: "man1", 78: "man2", 25: "woman", 26: "woman1", 79: "woman2", 90: "manHead", 92: "manHead1", 91: "womanHead", 93: "womanHead1" };
const ITEM_NUMBERS = { 4: "zoom", 5: "tilt", 6: "turn", 95: "roll", 110: "scaleX", 111: "scaleY", 112: "scaleZ", 97: "note", 98: "noteTemplate" };

export const readItem = (data, id) => settings(data, (o, code, r) => {
  if (code in ITEM_MODELS) o[ITEM_MODELS[code]] = r.u16();
  else if (code in ITEM_NUMBERS) o[ITEM_NUMBERS[code]] = r.u16();
  else if (code === 2) o.name = r.text();
  else if (code === 7) o.x = r.s16();
  else if (code === 8) o.y = r.s16();
  else if (code === 11) o.stacks = true;
  else if (code === 12) o.price = r.s32();
  else if (code >= 30 && code < 35) (o.groundOptions ??= [])[code - 30] = r.text();
  else if (code >= 35 && code < 40) (o.options ??= [])[code - 35] = r.text();
  else if (code === 40) o.recolours = recolours(r);
  else if (code === 41) recolours(r);
  else if (code === 42) r.bytes(r.u8());
  else if (code >= 100 && code < 110) (o.piles ??= []).push([r.u16(), r.u16()]);
  else if (code === 113) o.ambient = r.s8();
  else if (code === 114) o.contrast = r.s8();
  else if (code === 125) o.manAt = [r.s8(), r.s8(), r.s8()];
  else if (code === 126) o.womanAt = [r.s8(), r.s8(), r.s8()];
  else if (code === 96 || code === 115 || code === 134) r.u8();
  else if (code === 18 || code === 121 || code === 122 || code === 139 || code === 140) r.u16();
  else if (code >= 127 && code <= 130) r.bytes(3);
  else if (code === 132) r.bytes(2 * r.u8());
  else if (code === 249) {
    o.extra = {};
    for (let i = r.u8(); i > 0; i--) { const text = r.u8(), key = r.u24(); o.extra[key] = text ? r.text() : r.s32(); }
  } else if (code === 65) o.trades = true;
  else return code === 16;
}, `item ${id}`);

const frameList = (r, count) => {
  const files = Array.from({ length: count }, () => r.u16());
  return files.map((file) => [r.u16(), file]);
};

export const readAnimation = (data, id) => settings(data, (o, code, r) => {
  if (code === 1) {
    const count = r.u16();
    o.lengths = Array.from({ length: count }, () => r.u16());
    o.frames = frameList(r, count);
  } else if (code === 2) o.repeat = r.u16();
  else if (code === 3) o.mask = Array.from({ length: r.u8() }, () => r.u8());
  else if (code === 5) o.priority = r.u8();
  else if (code === 6) o.offHand = r.u16();
  else if (code === 7) o.mainHand = r.u16();
  else if (code === 8) o.loops = r.u8();
  else if (code === 9) o.whileMoving = r.u8();
  else if (code === 10) o.stops = r.u8();
  else if (code === 11) o.restart = r.u8();
  else if (code === 12) frameList(r, r.u8());
  else if (code === 13) for (let i = r.u16(); i > 0; i--) { const sounds = r.u8(); if (sounds) { r.u24(); r.bytes(2 * (sounds - 1)); } }
  else if (code === 17) r.u8();
  else if (code === 19) r.u16();
  else if (code === 20) r.bytes(5);
  else return [4, 14, 15, 16, 18].includes(code);
}, `animation ${id}`);

export const readEffect = (data, id) => settings(data, (o, code, r) => {
  if (code === 1) o.model = r.u16();
  else if (code === 2) o.animation = none(r.u16());
  else if (code === 4) o.width = r.u16();
  else if (code === 5) o.height = r.u16();
  else if (code === 6) o.turn = r.u16();
  else if (code === 7) o.ambient = r.u8();
  else if (code === 8) o.contrast = r.u8();
  else if (code === 14) r.u8();
  else if (code === 15) r.u16();
  else if (code === 16) r.s32();
  else if (code === 40) o.recolours = recolours(r);
  else if (code === 41) recolours(r);
  else return code >= 9 && code <= 13;
}, `effect ${id}`);

export const readUnderlay = (data, id) => settings(data, (o, code, r) => {
  if (code === 1) o.colour = r.u24();
  else if (code === 2) o.surface = none(r.u16());
  else if (code === 3) r.u16();
  else return code === 4 || code === 5;
}, `floor ${id}`);

export const readOverlay = (data, id) => settings(data, (o, code, r) => {
  if (code === 1) o.colour = r.u24();
  else if (code === 2) o.surface = r.u8();
  else if (code === 3) o.surface = none(r.u16());
  else if (code === 5) o.keepsUnderlay = true;
  else if (code === 7) o.mapColour = r.u24();
  else if (code === 9) r.u16();
  else if (code === 11 || code === 14 || code === 16) r.u8();
  else if (code === 13) r.u24();
  else return [8, 10, 12].includes(code);
}, `floor covering ${id}`);

/** Every surface's average colour, as the game writes colours: hue, saturation, lightness. */
export function readSurfaces(data) {
  const r = new Reader(data);
  const exists = Array.from({ length: r.u16() }, () => r.u8() === 1);
  // The settings stand in columns. Eight columns of one byte come before the colour.
  r.bytes(8 * exists.filter(Boolean).length);
  return exists.map((there) => (there ? r.u16() : 0));
}

/** The ground of a map square: a list of [plane, x, y, the settings of that tile]. */
export function readGround(data) {
  const r = new Reader(data);
  const tiles = [];
  for (let plane = 0; plane < 4; plane++) for (let x = 0; x < 64; x++) for (let y = 0; y < 64; y++) {
    const tile = {};
    for (let code; (code = r.u8()); ) {
      if (code === 1) { tile.height = r.u8(); break; }
      if (code <= 49) { tile.overlay = r.u8(); tile.shape = code - 2; }
      else if (code <= 81) tile.flags = code - 49;
      else tile.underlay = code - 81;
    }
    tiles.push(tile);
  }
  return tiles;
}
