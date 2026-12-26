// The bars over heads (health, shields, charges) in the shape they had from the end of 2010 on: rounded, glossy
// and with a dark edge. Health takes RuneScape's own two pictures. Today's game has many more, in other lengths
// and colours, which are drawn here in the same shape. The pictures are fetched by the PC that plays the game.
import { image } from "./art.mjs";

const SETTINGS = 2, BARS = 33, PICTURES = 8;
/** 2010's pictures: health (lost, left) and a timer, whose fourth is white and so can take any colour. */
const HEALTH = 493, TIMER = 2243, WHITE = 3;
/** Ours are numbered from here on, so the game's own stay as they are. */
const FIRST = 30201;
const GREEN = 0x00ff00, RED = 0xff0000;
/** The end of a bar that is edge, and that is never stretched. */
const EDGE = 2, END = 4;
/** What a bar of today's length measures in the new shape: 30 becomes 2010's own 56. */
const lengthOf = (width, own) => Math.max(own, width + 10);

/** Every picture of a group. */
export function decodeAll(d) {
  const count = d.readUInt16BE(d.length - 2), head = d.length - 7 - count * 8;
  const width = d.readUInt16BE(head), height = d.readUInt16BE(head + 2), palette = head - d[head + 4] * 3;
  const at = (row, i) => d.readUInt16BE(head + 5 + (row * count + i) * 2);
  let from = 0;
  return Array.from({ length: count }, (_, i) => {
    const out = image(width, height), [left, top, w, h] = [at(0, i), at(1, i), at(2, i), at(3, i)];
    const flags = d[from++];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const place = from + (flags & 1 ? x * h + y : y * w + x), colour = d[place], to = ((top + y) * width + left + x) * 4;
      if (colour) d.copy(out.data, to, palette + (colour - 1) * 3, palette + colour * 3);
      out.data[to + 3] = flags & 2 ? d[place + w * h] : colour ? 255 : 0;
    }
    from += w * h * (flags & 2 ? 2 : 1);
    return out;
  });
}

/** One picture as the game stores it. */
export function encode({ width, height, data }) {
  const colours = [], pixels = Buffer.alloc(1 + width * height);
  for (let i = 0; i < width * height; i++) {
    if (!data[i * 4 + 3]) continue;
    const colour = data.readUIntBE(i * 4, 3) || 1; // plain black would be see-through
    let known = colours.indexOf(colour);
    if (known < 0) known = colours.push(colour) - 1;
    pixels[1 + i] = known + 1;
  }
  if (colours.length > 255) throw new Error("A bar has too many colours to store.");
  const palette = Buffer.alloc(colours.length * 3), end = Buffer.alloc(15);
  colours.forEach((colour, i) => palette.writeUIntBE(colour, i * 3, 3));
  end.writeUInt16BE(width, 0);
  end.writeUInt16BE(height, 2);
  end[4] = colours.length;
  end.writeUInt16BE(width, 9);
  end.writeUInt16BE(height, 11);
  end.writeUInt16BE(1, 13);
  return Buffer.concat([pixels, palette, end]);
}

/** Longer, with its rounded ends as they were. */
export function stretch(bar, width) {
  const out = image(width, bar.height), inner = bar.width - END * 2;
  for (let y = 0; y < bar.height; y++) for (let x = 0; x < width; x++) {
    const from = x < END ? x : x >= width - END ? bar.width - (width - x) : END + Math.floor(((x - END) * inner) / (width - END * 2));
    bar.data.copy(out.data, (y * width + x) * 4, (y * bar.width + from) * 4, (y * bar.width + from + 1) * 4);
  }
  return out;
}

/** The white bar in a colour. */
export function tint(bar, colour) {
  const out = image(bar.width, bar.height);
  const parts = [16, 8, 0].map((shift) => (colour >> shift) & 255);
  for (let i = 0; i < bar.width * bar.height * 4; i += 4) {
    const light = bar.data[i] / 255;
    // The gloss is a little lighter than the colour itself, the edge almost black.
    parts.forEach((part, k) => { out.data[i + k] = Math.min(255, Math.round(part * light + 60 * Math.max(0, light - 0.85))); });
    out.data[i + 3] = bar.data[i + 3];
  }
  return out;
}

/** A bar's settings: every value with the place it stands at. */
export function readBar(data) {
  const bar = { front: -1, back: -1 }, rest = [];
  for (let at = 0; at < data.length && data[at];) {
    const what = data[at], from = at++;
    if (what === 7 || what === 8) {
      const long = data[at] & 128;
      bar[what === 7 ? "front" : "back"] = long ? data.readUInt32BE(at) & 0x7fffffff : data.readUInt16BE(at);
      at += long ? 4 : 2;
      continue;
    }
    if (what === 15) { at++; continue; }
    if (what === 1 || what === 5 || what === 11) at += 2;
    else if (what === 2 || what === 3 || what === 6 || what === 14) at++;
    else if (what !== 4) throw new Error(`A bar over heads has a setting we don't know: ${what}.`);
    rest.push(data.subarray(from, at));
  }
  return { ...bar, rest: Buffer.concat(rest) };
}

const writeBar = ({ rest }, front, back) => Buffer.concat([rest, Buffer.from([7, front >> 8, front & 255, 8, back >> 8, back & 255, 15, EDGE, 0])]);

/** Gives every bar in the store the new shape. `old` reads the files of 2010. */
export async function newBars(store, old) {
  const [lost, left] = decodeAll((await old.files(PICTURES, HEALTH)).get(0));
  const white = decodeAll((await old.files(PICTURES, TIMER)).get(0))[WHITE];
  const made = new Map();
  const ours = (id) => {
    if (!made.has(id)) {
      const [today] = decodeAll(store.files(PICTURES, id).get(0));
      const colour = today.data.readUIntBE(((today.height >> 1) * today.width + (today.width >> 1)) * 4, 3);
      const shape = colour === GREEN ? left : colour === RED ? lost : tint(white, colour);
      store.put(PICTURES, FIRST + made.size, new Map([[0, encode(stretch(shape, lengthOf(today.width, shape.width)))]]));
      made.set(id, FIRST + made.size);
    }
    return made.get(id);
  };
  const bars = store.files(SETTINGS, BARS);
  for (const [id, data] of bars) {
    const bar = readBar(data);
    if (bar.front >= 0 && bar.back >= 0) bars.set(id, writeBar(bar, ours(bar.front), ours(bar.back)));
  }
  store.put(SETTINGS, BARS, bars);
  return made.size;
}
