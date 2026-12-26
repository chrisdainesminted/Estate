// Makes the pictures for the 2010 frame, on the PC that plays the game.
//
// The pictures are Jagex's. They come from the OpenRS2 archive, the same place TSPS gets
// its game files, and are written into the TSPS folder. Nothing here is ever added to this
// repository. The result is one file: picture number -> the image drawn in its place.
import { createRequire } from "node:module";
import { crc32, deflateSync, gunzipSync } from "node:zlib";

/** RuneScape 2 as it was on 31 December 2010, revision 634. */
const CACHE = "https://archive.openrs2.org/caches/runescape/1192/archives/8/groups/";
/** Raise this when the recipe below changes, so installs make the file again. */
export const VERSION = 4;

// ---- reading ----

/** Unpacks one downloaded group: stored as is, bzip2 or gzip. */
export function unpack(group, bzip2) {
  const size = group.readUInt32BE(1);
  if (group[0] === 0) return group.subarray(5, 5 + size);
  const packed = group.subarray(9, 9 + size);
  if (group[0] === 2) return gunzipSync(packed);
  return Buffer.from(bzip2(Buffer.concat([Buffer.from("BZh1"), packed])));
}

/** The first picture of a sprite group, on its full canvas. */
export function decodeSprite(d) {
  const count = d.readUInt16BE(d.length - 2);
  const head = d.length - 7 - count * 8;
  const canvas = image(d.readUInt16BE(head), d.readUInt16BE(head + 2));
  const colours = d[head + 4]; // colour 0 is see-through and not stored
  const at = (row) => d.readUInt16BE(head + 5 + row * count * 2);
  const [left, top, width, height] = [at(0), at(1), at(2), at(3)];
  const palette = head - colours * 3;
  const size = width * height;
  const byColumn = (d[0] & 1) !== 0;
  const hasAlpha = (d[0] & 2) !== 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = 1 + (byColumn ? x * height + y : y * width + x);
      const colour = d[i];
      const to = ((top + y) * canvas.width + left + x) * 4;
      if (colour) d.copy(canvas.data, to, palette + (colour - 1) * 3, palette + colour * 3);
      canvas.data[to + 3] = hasAlpha ? d[i + size] : colour ? 255 : 0;
    }
  }
  return canvas;
}

// ---- drawing ----

export function image(width, height) {
  return { width, height, data: Buffer.alloc(width * height * 4) };
}

/** Draws `top` over `base` at x, y. */
export function draw(base, top, x = 0, y = 0) {
  for (let sy = Math.max(0, -y); sy < Math.min(top.height, base.height - y); sy++) {
    for (let sx = Math.max(0, -x); sx < Math.min(top.width, base.width - x); sx++) {
      const s = (sy * top.width + sx) * 4;
      const b = ((y + sy) * base.width + x + sx) * 4;
      const over = top.data[s + 3] / 255;
      const under = (base.data[b + 3] / 255) * (1 - over);
      const alpha = over + under;
      if (!alpha) continue;
      for (let c = 0; c < 3; c++) base.data[b + c] = Math.round((top.data[s + c] * over + base.data[b + c] * under) / alpha);
      base.data[b + 3] = Math.round(alpha * 255);
    }
  }
  return base;
}

function cut(source, x, y, width, height) {
  return draw(image(width, height), source, -x, -y);
}

function tile(base, source, x, y, width, height) {
  const area = image(width, height);
  for (let ty = 0; ty < height; ty += source.height)
    for (let tx = 0; tx < width; tx += source.width) draw(area, source, tx, ty);
  return draw(base, area, x, y);
}

/** The same picture with each colour multiplied; [1.2, 1.2, 1.2] is a lit-up button. */
function tint(source, [r, g, b]) {
  const out = { ...source, data: Buffer.from(source.data) };
  for (let i = 0; i < out.data.length; i += 4) {
    out.data[i] = Math.min(255, out.data[i] * r);
    out.data[i + 1] = Math.min(255, out.data[i + 1] * g);
    out.data[i + 2] = Math.min(255, out.data[i + 2] * b);
  }
  return out;
}
const lit = (source) => tint(source, [1.22, 1.22, 1.22]);

/** Shortens a button by taking columns out of its middle, so both ends stay round. */
function shorten(source, width) {
  const half = width >> 1;
  const out = cut(source, 0, 0, width, source.height);
  const right = cut(source, source.width - (width - half), 0, width - half, source.height);
  for (let y = 0; y < out.height; y++) right.data.copy(out.data, (y * width + half) * 4, y * right.width * 4, (y + 1) * right.width * 4);
  return out;
}

export function png({ width, height, data }) {
  const rows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) data.copy(rows, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  const chunk = (type, body) => {
    const out = Buffer.alloc(body.length + 12);
    out.writeUInt32BE(body.length, 0);
    out.write(type, 4, "latin1");
    body.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6], 8); // 8 bits a channel, with transparency
  return Buffer.concat([
    Buffer.from("\x89PNG\r\n\x1a\n", "latin1"),
    chunk("IHDR", header), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- the recipe ----

/** Pictures that have the same number and meaning in both games, but nicer 2010 art. */
const SAME = [
  [15, 154], // spells, prayers and combat bonuses
  [170, 182], // combat styles
  [197, 221], // skills
  [319, 358], [369, 408], // Ancient and Lunar spells
  [502, 509], [523, 526], // prayers and skulls over heads
  [535, 542], // close buttons
  [544, 583], [594, 633], // Lunar spells
  [660, 677], // settings
  [679, 686], // sliders
  [697, 737], [740, 757], // emotes
  [773, 773], [788, 792], // scrollbars
  [820, 832], [839, 859], // window borders
  [941, 942], [987, 1003], // tick boxes and slim borders
  [1017, 1018], // chatbox
];

/** Side tab icons: today's numbers (normal, small) -> the 2010 one. */
const TABS = [
  [1817, 774, 881], // combat
  [1818, 775, 898], // skills
  [1819, 776, 899, 2309], // quests
  [1821, 777, 900], // inventory
  [1822, 778, 901], // equipment
  [1823, 779, 902], // prayer
  [1824, 780, 903], // magic
  [1828, 781, 904], // chat channel
  [1826, 782, 905], // friends
  [1827, 783, 906], // ignore list
  [1829, 785, 908], // settings
  [1830, 786, 909], // emotes
  [1831, 787, 910], // music
];

/** Pictures only our frame uses. The client plugin knows them by these numbers. */
export const PANEL = -20101;
export const RINGS = -20102;
export const SUMMONING_DISC = -20103;
export const WOLF = -20104;

export function recipe(rs) {
  const out = {};
  for (const [from, to] of SAME) for (let id = from; id <= to; id++) out[id] = rs(id);

  // Today's game puts a glow behind maxed skills, cut to the shape of its own icons.
  for (let id = 7431; id <= 7453; id++) out[id] = image(25, 25);

  // Tabs: a 30 by 37 stone, lighter when chosen.
  out[1180] = rs(1836);
  out[1181] = rs(1835);
  for (const [icon, ...ids] of TABS) for (const id of ids) out[id] = draw(image(30, 37), rs(icon), 4, 8);
  out[542] = rs(2201); // log out, by the minimap

  // Chatbox buttons: normal, pointed at, chosen, chosen and pointed at, new message.
  [1019, 1020, 1022, 1023, 1021].forEach((id, i) => (out[3051 + i] = rs(id)));
  out[3056] = shorten(rs(1024), 56);
  out[3057] = rs(1024); // report
  out[3058] = rs(1025);

  // Orbs. The disc sits 2 pixels inside its 31 pixel picture.
  const disc = (id) => cut(rs(id), 2, 2, 27, 27);
  out[1071] = rs(1207);
  out[1072] = lit(rs(1207));
  out[1059] = disc(1245); // the part that has run out
  out[1060] = disc(1208); // hitpoints
  out[1061] = tint(disc(1210), [0.25, 0.72, 0.2]); // poisoned
  out[1063] = disc(1209); // prayer
  out[1066] = tint(disc(1209), [1.5, 1.5, 1.5]); // quick prayers on
  out[1064] = disc(1210); // run off
  out[1065] = tint(disc(1210), [1.15, 0.92, 0.3]); // run on
  out[1062] = out[1065];
  // Special attack had no orb in 2010, so it gets a disc like theirs in a colour of its own.
  out[1607] = tint(disc(1210), [0.3, 0.6, 0.85]);
  out[1608] = tint(disc(1210), [0.5, 0.9, 1.2]);
  out[SUMMONING_DISC] = disc(1244);
  const icon = (id) => draw(image(26, 26), rs(id), 3, 3);
  out[1067] = icon(1197);
  out[WOLF] = icon(1200);
  out[1068] = icon(1198);
  out[1069] = icon(1199);
  out[1070] = lit(icon(1199));
  out[1196] = rs(2730); // XP
  out[1197] = lit(rs(2730));
  out[1438] = rs(1129); // world map
  out[1439] = rs(1776);
  out[1440] = lit(rs(1776));

  // Minimap and compass rings.
  out[RINGS] = draw(draw(image(172, 164), rs(1130), 5, 0), rs(1129), 0, 0);

  // The side panel: the stone surface inside the slim bronze border.
  const [w, h] = [200, 271];
  const panel = tile(image(w, h), rs(1031), 5, 5, w - 10, h - 10);
  tile(panel, rs(2722), 6, 0, w - 12, 6);
  tile(panel, rs(2728), 6, h - 6, w - 12, 6);
  tile(panel, rs(2724), 0, 6, 6, h - 12);
  tile(panel, rs(2726), w - 6, 6, 6, h - 12);
  draw(panel, rs(2721), 0, 0);
  draw(panel, rs(2723), w - 6, 0);
  draw(panel, rs(2727), 0, h - 6);
  draw(panel, rs(2729), w - 6, h - 6);
  out[PANEL] = panel;
  return out;
}

/** A one pixel wide line, given by its two ends. */
function line(base, x1, y1, x2, y2, colour) {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x1 + ((x2 - x1) * i) / steps);
    const y = Math.round(y1 + ((y2 - y1) * i) / steps);
    base.data.set([...colour, 255], (y * base.width + x) * 4);
  }
  return base;
}

/** The skills panel, with the two skills today's game does not have. Drawn in every frame. */
export function skillsRecipe(rs) {
  const cell = draw(image(60, 27), rs(3030));
  const groove = [0x37, 0x32, 0x28];
  line(line(cell, 30, 22, 50, 3, groove), 31, 22, 50, 4, groove);
  return {
    [-20111]: cell,
    [-20112]: rs(222), // Summoning
    [-20113]: rs(3028), // Dungeoneering
    [-20114]: draw(image(55, 55), grow(rs(222), 2), 2, 2),
    [-20115]: rs(3032),
  };
}

/** The same picture, each pixel `n` by `n`. */
function grow(source, n) {
  const out = image(source.width * n, source.height * n);
  for (let y = 0; y < out.height; y++)
    for (let x = 0; x < out.width; x++) {
      const from = (Math.floor(y / n) * source.width + Math.floor(x / n)) * 4;
      source.data.copy(out.data, (y * out.width + x) * 4, from, from + 4);
    }
  return out;
}

/** The numbers of every 2010 picture the recipes draw with. */
export function ingredients() {
  const ids = new Set();
  for (const make of [recipe, skillsRecipe]) make((id) => (ids.add(id), image(200, 271)));
  return [...ids];
}

// ---- fetching ----

async function download(id) {
  for (let attempt = 1; ; attempt++) {
    try {
      const answer = await fetch(`${CACHE}${id}.dat`, { signal: AbortSignal.timeout(30_000) });
      if (!answer.ok) throw new Error(`the archive answered ${answer.status}`);
      return Buffer.from(await answer.arrayBuffer());
    } catch (error) {
      if (attempt === 3) throw new Error(`Could not get picture ${id} from archive.openrs2.org: ${error.message}`);
      await new Promise((done) => setTimeout(done, attempt * 1000));
    }
  }
}

/** TSPS's own bzip2 reader; Node has none. */
export function bzip2From(tsps) {
  const bzip2 = createRequire(`${tsps}/server/package.json`)("bzip2");
  return (bytes) => bzip2.simple(bzip2.array(bytes));
}

export async function makeArt(tsps, { get = download, bzip2 = bzip2From(tsps) } = {}) {
  const ids = ingredients();
  const sprites = new Map();
  const next = ids.values();
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (const id of next) sprites.set(id, decodeSprite(unpack(await get(id), bzip2)));
  }));
  const made = (make) => Object.fromEntries(Object.entries(make((id) => sprites.get(id)))
    .map(([id, picture]) => [id, "data:image/png;base64," + png(picture).toString("base64")]));
  return { version: VERSION, images: made(recipe), skills: made(skillsRecipe) };
}
