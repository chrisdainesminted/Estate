// Reads and changes a RuneScape file store: main_file_cache.dat2 and its .idx files.
//
// The store is a set of indexes (models, maps, settings...). Each index holds groups, and each
// group holds one or more files. Index 255 describes the others: which groups and files exist.
import { closeSync, existsSync, fstatSync, openSync, readFileSync, readSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { crc32, gunzipSync, gzipSync } from "node:zlib";

const SECTOR = 520;
const META = 255;
const NAMES = 1, WHIRLPOOLS = 2, SIZES = 4, PLAIN_CRCS = 8;

/** Reads a buffer from front to back. */
export class Reader {
  constructor(data, at = 0) { this.data = data; this.at = at; }
  get left() { return this.data.length - this.at; }
  u8() { return this.data[this.at++]; }
  s8() { return this.data.readInt8(this.at++); }
  u16() { this.at += 2; return this.data.readUInt16BE(this.at - 2); }
  s16() { this.at += 2; return this.data.readInt16BE(this.at - 2); }
  u24() { this.at += 3; return this.data.readUIntBE(this.at - 3, 3); }
  s32() { this.at += 4; return this.data.readInt32BE(this.at - 4); }
  /** One byte below 128, two above. */
  smart() { return this.data[this.at] < 128 ? this.u8() : this.u16() - 32768; }
  signedSmart() { return this.data[this.at] < 128 ? this.u8() - 64 : this.u16() - 49152; }
  /** Smart steps that add up, so there is no highest number. */
  bigStep() {
    let total = 0, step;
    while ((step = this.smart()) === 32767) total += 32767;
    return total + step;
  }
  /** Two bytes below 32768, four above. */
  bigSmart() { return this.data[this.at] < 128 ? this.u16() : this.s32() & 0x7fffffff; }
  text() { const end = this.data.indexOf(0, this.at); const out = this.data.toString("latin1", this.at, end); this.at = end + 1; return out; }
  bytes(size) { this.at += size; return this.data.subarray(this.at - size, this.at); }
}

/** Builds a buffer from front to back. */
export class Writer {
  constructor(size = 256) { this.data = Buffer.allocUnsafe(size); this.at = 0; }
  #room(size) {
    if (this.at + size > this.data.length) {
      const bigger = Buffer.allocUnsafe(Math.max(this.data.length * 2, this.at + size));
      this.data.copy(bigger, 0, 0, this.at);
      this.data = bigger;
    }
    this.at += size;
    return this.at - size;
  }
  u8(...values) { for (const value of values) { const at = this.#room(1); this.data[at] = value; } return this; }
  u16(...values) { for (const value of values) { const at = this.#room(2); this.data[at] = value >> 8; this.data[at + 1] = value; } return this; }
  u24(value) { const at = this.#room(3); this.data[at] = value >> 16; this.data[at + 1] = value >> 8; this.data[at + 2] = value; return this; }
  s32(...values) { for (const value of values) { const at = this.#room(4); this.data.writeInt32BE(value | 0, at); } return this; }
  smart(value) { return value < 128 ? this.u8(value) : this.u16(value + 32768); }
  signedSmart(value) { return value >= -64 && value < 64 ? this.u8(value + 64) : this.u16(value + 49152); }
  bigStep(value) { while (value >= 32767) { this.u16(65535); value -= 32767; } return this.smart(value); }
  bigSmart(value) { return value < 32767 ? this.u16(value) : this.s32(value | 0x80000000); }
  text(value) { this.bytes(Buffer.from(value, "latin1")); return this.u8(0); }
  bytes(value) { const at = this.#room(value.length); Buffer.from(value.buffer ?? value, value.byteOffset, value.length).copy(this.data, at); return this; }
  done() { return Buffer.from(this.data.subarray(0, this.at)); }
}

/** Unpacks a stored group: as is, bzip2 or gzip. */
export function unpack(group, bzip2) {
  const size = group.readUInt32BE(1);
  if (group[0] === 0) return group.subarray(5, 5 + size);
  const packed = group.subarray(9, 9 + size);
  if (group[0] === 2) return gunzipSync(packed);
  if (!bzip2) throw new Error("This group is packed with bzip2 and nothing here can unpack it.");
  return Buffer.from(bzip2(Buffer.concat([Buffer.from("BZh1"), packed])));
}

export function pack(data) {
  const packed = gzipSync(data);
  if (packed.length + 4 >= data.length) return Buffer.concat([new Writer(5).u8(0).s32(data.length).done(), data]);
  return Buffer.concat([new Writer(9).u8(2).s32(packed.length, data.length).done(), packed]);
}

/** Splits a group into its files. */
export function split(data, ids) {
  if (ids.length === 1) return new Map([[ids[0], data]]);
  const rounds = data[data.length - 1];
  const sizes = new Reader(data, data.length - 1 - rounds * ids.length * 4);
  const parts = ids.map(() => []);
  let at = 0;
  for (let round = 0; round < rounds; round++) {
    let size = 0;
    for (const part of parts) {
      size += sizes.s32();
      part.push(data.subarray(at, at + size));
      at += size;
    }
  }
  return new Map(ids.map((id, i) => [id, parts[i].length === 1 ? parts[i][0] : Buffer.concat(parts[i])]));
}

export function join1(files) {
  if (files.length === 1) return files[0];
  const sizes = new Writer(files.length * 4 + 1);
  let last = 0;
  for (const file of files) { sizes.s32(file.length - last); last = file.length; }
  return Buffer.concat([...files, sizes.u8(1).done()]);
}

/** The list of an index's groups and their files. */
export function readTable(data) {
  const r = new Reader(data);
  const protocol = r.u8();
  if (protocol < 5 || protocol > 7) throw new Error(`Unknown index format ${protocol}.`);
  const number = () => (protocol === 7 ? r.bigSmart() : r.u16());
  const version = protocol > 5 ? r.s32() : 0;
  const flags = r.u8();
  const groups = new Map();
  const list = [];
  let id = 0;
  for (let i = number(); i > 0; i--) list.push({ id: (id += number()) });
  if (flags & NAMES) for (const group of list) group.name = r.s32();
  // The order is the game's own: names, checksums, then the sizes and whirlpools that some have.
  if (flags & WHIRLPOOLS) for (const group of list) group.whirlpool = r.bytes(64);
  for (const group of list) group.crc = r.s32();
  if (flags & PLAIN_CRCS) for (const group of list) group.plainCrc = r.s32();
  if (flags & SIZES) for (const group of list) { group.size = r.s32(); group.plainSize = r.s32(); }
  for (const group of list) group.version = r.s32();
  for (const group of list) group.files = new Array(number());
  for (const group of list) {
    let file = 0;
    for (let i = 0; i < group.files.length; i++) group.files[i] = file += number();
    groups.set(group.id, group);
  }
  if (flags & NAMES) for (const group of list) group.fileNames = group.files.map(() => r.s32());
  if (r.left) throw new Error(`Index list not read to its end: ${r.left} left.`);
  return { protocol, version, flags, groups };
}

export function writeTable({ protocol, version, flags, groups }) {
  const w = new Writer(1 << 20);
  const number = (value) => {
    if (protocol === 7) w.bigSmart(value);
    else if (value > 65535) throw new Error(`${value} does not fit in this index's format.`);
    else w.u16(value);
  };
  const list = [...groups.values()].sort((a, b) => a.id - b.id);
  w.u8(protocol);
  if (protocol > 5) w.s32(version);
  w.u8(flags);
  number(list.length);
  let last = 0;
  for (const group of list) { number(group.id - last); last = group.id; }
  if (flags & NAMES) for (const group of list) w.s32(group.name ?? 0);
  if (flags & WHIRLPOOLS) for (const group of list) w.bytes(group.whirlpool ?? Buffer.alloc(64));
  for (const group of list) w.s32(group.crc);
  if (flags & PLAIN_CRCS) for (const group of list) w.s32(group.plainCrc ?? 0);
  if (flags & SIZES) for (const group of list) w.s32(group.size, group.plainSize);
  for (const group of list) w.s32(group.version);
  for (const group of list) number(group.files.length);
  for (const group of list) {
    let file = 0;
    for (const id of group.files) { number(id - file); file = id; }
  }
  if (flags & NAMES) for (const group of list) for (const name of group.fileNames ?? group.files.map(() => 0)) w.s32(name);
  return w.done();
}

export class Store {
  #indexes = new Map();
  #tables = new Map();
  #changed = new Set();
  #waiting = [];
  #held = 0;

  /** `options.write` lets it change files; `options.bzip2` unpacks the groups packed that way. */
  constructor(directory, { write = false, bzip2 } = {}) {
    this.directory = directory;
    this.bzip2 = bzip2;
    this.file = openSync(join(directory, "main_file_cache.dat2"), write ? "r+" : "r");
    this.end = Math.ceil(fstatSync(this.file).size / SECTOR);
  }

  #index(index) {
    if (!this.#indexes.has(index)) {
      const path = join(this.directory, `main_file_cache.idx${index}`);
      this.#indexes.set(index, existsSync(path) ? readFileSync(path) : Buffer.alloc(0));
    }
    return this.#indexes.get(index);
  }

  /** Writes what's waiting at the end of the data file, in one go. Thousands of small writes take many times as long. */
  #flush() {
    if (!this.#held) return;
    const data = Buffer.concat(this.#waiting, this.#held);
    for (let done = 0; done < data.length;) done += writeSync(this.file, data, done, data.length - done, this.end * SECTOR - data.length + done);
    this.#waiting = [];
    this.#held = 0;
  }

  /** A group as it is stored: packed. */
  raw(index, group) {
    const at = group * 6;
    const list = this.#index(index);
    if (at + 6 > list.length) return null;
    const size = list.readUIntBE(at, 3);
    let sector = list.readUIntBE(at + 3, 3);
    if (!sector) return null;
    if (sector * SECTOR >= this.end * SECTOR - this.#held) this.#flush();
    const head = group > 65535 ? 10 : 8;
    const out = Buffer.allocUnsafe(size);
    const block = Buffer.allocUnsafe(SECTOR);
    for (let done = 0; done < size; done += SECTOR - head) {
      readSync(this.file, block, 0, SECTOR, sector * SECTOR);
      block.copy(out, done, head, Math.min(SECTOR, head + size - done));
      sector = block.readUIntBE(head - 4, 3);
    }
    return out;
  }

  /** Stores a packed group at the end of the data file. */
  #write(index, group, data) {
    const at = group * 6;
    let list = this.#index(index);
    if (at + 6 > list.length) {
      list = Buffer.concat([list, Buffer.alloc(at + 6 - list.length)]);
      this.#indexes.set(index, list);
    }
    const head = group > 65535 ? 10 : 8;
    const room = SECTOR - head;
    const sectors = Math.ceil(data.length / room);
    const out = Buffer.alloc(sectors * SECTOR);
    for (let i = 0; i < sectors; i++) {
      const to = i * SECTOR;
      if (head === 10) out.writeUInt32BE(group, to);
      else out.writeUInt16BE(group, to);
      out.writeUInt16BE(i & 0xffff, to + head - 6);
      out.writeUIntBE(i + 1 < sectors ? this.end + i + 1 : 0, to + head - 4, 3);
      out[to + head - 1] = index;
      data.copy(out, to + head, i * room, (i + 1) * room);
    }
    this.#waiting.push(out);
    this.#held += out.length;
    list.writeUIntBE(data.length, at, 3);
    list.writeUIntBE(this.end, at + 3, 3);
    this.end += sectors;
    this.#changed.add(index);
    if (this.#held > 16e6) this.#flush();
  }

  table(index) {
    if (!this.#tables.has(index)) this.#tables.set(index, readTable(unpack(this.raw(META, index), this.bzip2)));
    return this.#tables.get(index);
  }

  files(index, group) {
    const entry = this.table(index).groups.get(group);
    return entry && split(unpack(this.raw(index, group), this.bzip2), entry.files);
  }

  /** Adds or replaces a group. `files` is a Map from file number to its contents. */
  put(index, group, files) {
    const table = this.table(index);
    const ids = [...files.keys()].sort((a, b) => a - b);
    const plain = join1(ids.map((id) => files.get(id)));
    const data = pack(plain);
    const before = table.groups.get(group);
    const names = new Map(before?.fileNames ? before.files.map((id, i) => [id, before.fileNames[i]]) : []);
    table.groups.set(group, {
      ...before, id: group, crc: crc32(data) | 0, plainCrc: crc32(plain) | 0, size: data.length, plainSize: plain.length,
      version: (before?.version ?? 0) + 1, files: ids, fileNames: ids.map((id) => names.get(id) ?? 0),
    });
    this.#write(index, group, data);
    table.changed = true;
  }

  /** Writes everything that changed, and the index lists. */
  save() {
    for (const [index, table] of this.#tables) {
      if (!table.changed) continue;
      table.version++;
      table.changed = false;
      this.#write(META, index, pack(writeTable(table)));
    }
    this.#flush();
    for (const index of this.#changed) writeFileSync(join(this.directory, `main_file_cache.idx${index}`), this.#indexes.get(index));
    this.#changed.clear();
  }

  close() { this.#flush(); closeSync(this.file); }
}
