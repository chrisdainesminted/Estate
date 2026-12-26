// Writes things from 2010 in the format of Old School revision 243.
//
// `ids` gives each kind of thing its new number: ids.model(12) is where 2010's model 12 went.
import { Reader, Writer } from "./store.mjs";

/** Never leave a lone "nothing" option. */
const options = (w, first, list = []) => list.forEach((option, i) => { if (option) w.u8(first + i).text(option); });

function recolours(w, list = []) {
  if (!list.length) return;
  w.u8(40, list.length);
  for (const [from, to] of list) w.u16(from, to);
}

/** Extra settings that the server reads, such as an item's bonuses. */
function extras(w, list) {
  const entries = Object.entries(list ?? {});
  if (!entries.length) return;
  w.u8(249, entries.length);
  for (const [key, value] of entries) {
    w.u8(typeof value === "string" ? 1 : 0).u24(Number(key));
    if (typeof value === "string") w.text(value); else w.s32(value);
  }
}

/** `shapes` is a list of { shape, model }, one model for each. */
export function writeObject(o, shapes, ids) {
  const w = new Writer();
  if (shapes.length) {
    w.u8(6, shapes.length);
    for (const { shape, model } of shapes) w.s32(model).u8(shape);
  }
  if (o.name && o.name !== "null") w.u8(2).text(o.name);
  if (o.width) w.u8(14, o.width);
  if (o.length) w.u8(15, o.length);
  if (o.walkThrough) w.u8(17);
  if (o.shootOver) w.u8(18);
  if (o.interactive !== undefined) w.u8(19, o.interactive);
  if (o.contour === 0) w.u8(21);
  else if (o.contour) w.u8(81, o.contour / 256);
  if (o.smooth) w.u8(22);
  if (o.modelClipped) w.u8(23);
  if (o.animation >= 0) w.u8(24).u16(ids.animation(o.animation));
  else if (o.randomAnimations?.length) w.u8(24).u16(ids.animation(o.randomAnimations[0][0]));
  if (o.clip1) w.u8(27);
  if (o.displacement !== undefined) w.u8(28, o.displacement);
  if (o.ambient) w.u8(29, o.ambient);
  if (o.contrast) w.u8(39, o.contrast);
  options(w, 30, o.options);
  recolours(w, o.recolours);
  if (o.mirrored) w.u8(62);
  if (o.noShadow) w.u8(64);
  if (o.scaleX) w.u8(65).u16(o.scaleX);
  if (o.scaleY) w.u8(66).u16(o.scaleY);
  if (o.scaleZ) w.u8(67).u16(o.scaleZ);
  if (o.blockedSides) w.u8(69, o.blockedSides);
  if (o.offsetX) w.u8(70).u16(o.offsetX);
  if (o.offsetY) w.u8(71).u16(o.offsetY);
  if (o.offsetZ) w.u8(72).u16(o.offsetZ);
  if (o.obstructsGround) w.u8(73);
  if (o.hollow) w.u8(74);
  if (o.supportsItems !== undefined) w.u8(75, o.supportsItems);
  return w.u8(0).done();
}

/** Icons over a head: Old School keeps them in one set of pictures, and has the same pairs elsewhere in it. */
const ICONS = 440;
const ICON = { 0: 0, 1: 1, 2: 2, 6: 6, 22: 7, 23: 8, 24: 9 };

export function writeMonster(o, stance, ids) {
  const w = new Writer();
  if (o.models?.length) { w.u8(61, o.models.length); w.s32(...o.models.map(ids.model)); }
  if (o.name) w.u8(2).text(o.name);
  if (o.size) w.u8(12, o.size);
  if (stance?.stand >= 0) w.u8(13).u16(ids.animation(stance.stand));
  if (stance?.walk >= 0) w.u8(14).u16(ids.animation(stance.walk));
  options(w, 30, o.options);
  recolours(w, o.recolours);
  if (o.heads?.length) { w.u8(62, o.heads.length); w.s32(...o.heads.map(ids.model)); }
  if (o.hidden) w.u8(93);
  if (o.level !== undefined) w.u8(95).u16(o.level);
  if (o.width) w.u8(97).u16(o.width);
  if (o.height) w.u8(98).u16(o.height);
  if (o.drawnFirst) w.u8(99);
  if (o.ambient) w.u8(100, o.ambient);
  if (o.contrast) w.u8(101, o.contrast);
  if (o.icon in ICON) w.u8(102, 1).u16(ICONS).u8(ICON[o.icon] + 1);
  if (o.turn !== undefined) w.u8(103).u16(o.turn);
  if (o.untouchable) w.u8(107);
  return w.u8(0).done();
}

const ITEM_MODELS = [[44, "model"], [45, "man", true], [46, "man1"], [47, "man2"], [48, "woman", true], [49, "woman1"], [50, "woman2"], [51, "manHead"], [52, "manHead1"], [53, "womanHead"], [54, "womanHead1"]];
const ITEM_NUMBERS = [[4, "zoom"], [5, "tilt"], [6, "turn"], [95, "roll"], [110, "scaleX"], [111, "scaleY"], [112, "scaleZ"]];

/** `worn` is where it is worn: a slot, then the body parts it hides. */
export function writeItem(o, ids, { worn = [], extra, text, options: own = o.options } = {}) {
  const w = new Writer();
  for (const [code, name, height] of ITEM_MODELS) if (o[name] !== undefined) { w.u8(code).s32(ids.model(o[name])); if (height) w.u8(0); }
  if (o.name) w.u8(2).text(o.name);
  if (text) w.u8(3).text(text);
  for (const [code, name] of ITEM_NUMBERS) if (o[name] !== undefined) w.u8(code).u16(o[name]);
  if (o.x) w.u8(7).u16(o.x);
  if (o.y) w.u8(8).u16(o.y);
  if (o.stacks) w.u8(11);
  if (o.price !== undefined) w.u8(12).s32(o.price);
  worn.slice(0, 3).forEach((slot, i) => w.u8([13, 14, 27][i], slot));
  options(w, 30, o.groundOptions ?? [null, null, "Take"]);
  options(w, 35, [0, 1, 2, 3, 4].map((i) => own?.[i] ?? (i === 4 ? "Drop" : null)));
  recolours(w, o.recolours);
  if (o.trades) w.u8(65);
  if (o.note !== undefined) w.u8(97).u16(ids.item(o.note));
  if (o.noteTemplate !== undefined) w.u8(98).u16(o.noteTemplate); // the same blank note in both games
  (o.piles ?? []).forEach(([item, count], i) => w.u8(100 + i).u16(ids.item(item), count));
  if (o.ambient) w.u8(113, o.ambient);
  if (o.contrast) w.u8(114, o.contrast);
  if (o.manAt) w.u8(125, ...o.manAt);
  if (o.womanAt) w.u8(126, ...o.womanAt);
  extras(w, extra);
  return w.u8(0).done();
}

/** What a hand holds in an animation: 0 nothing, below 512 as it is, above that an item. */
const held = (value, ids) => (value > 512 && value < 65535 ? ids.heldItem(value - 512) + 512 : value);

export function writeAnimation(o, ids) {
  const w = new Writer();
  if (o.frames?.length) {
    w.u8(1).u16(o.frames.length, ...o.lengths);
    w.u16(...o.frames.map(([, file]) => file)).u16(...o.frames.map(([group]) => ids.frames(group)));
  }
  if (o.repeat !== undefined) w.u8(2).u16(o.repeat);
  if (o.mask) w.u8(3, o.mask.length, ...o.mask);
  if (o.priority !== undefined) w.u8(5, o.priority);
  if (o.offHand !== undefined) w.u8(6).u16(held(o.offHand, ids));
  if (o.mainHand !== undefined) w.u8(7).u16(held(o.mainHand, ids));
  if (o.loops !== undefined) w.u8(8, o.loops);
  if (o.whileMoving !== undefined) w.u8(9, o.whileMoving);
  if (o.stops !== undefined) w.u8(10, o.stops);
  if (o.restart !== undefined) w.u8(11, o.restart);
  return w.u8(0).done();
}

export function writeEffect(o, ids) {
  const w = new Writer();
  if (o.model !== undefined) w.u8(3).s32(ids.model(o.model));
  if (o.animation >= 0) w.u8(2).u16(ids.animation(o.animation));
  if (o.width) w.u8(4).u16(o.width);
  if (o.height) w.u8(5).u16(o.height);
  if (o.turn) w.u8(6).u16(o.turn);
  if (o.ambient) w.u8(7, o.ambient);
  if (o.contrast) w.u8(8, o.contrast);
  recolours(w, o.recolours);
  return w.u8(0).done();
}

/** How much finer 2010 stored each kind of movement: 0 and 1 are places, 2 is turning. */
const FINER = [4, 4, 16];

/** A pose: how far each group of points of a rig moves, turns or grows. */
export function writeFrame(data, rig, ids) {
  const flags = new Reader(data, 3);
  const count = flags.u8();
  const values = new Reader(data, flags.at + count);
  const w = new Writer(data.length);
  w.u16(ids.rig(data.readUInt16BE(1))).u8(count).bytes(data.subarray(flags.at, flags.at + count));
  for (let i = 0; i < count; i++) {
    const finer = FINER[rig[1 + i]] ?? 1;
    for (let axis = 1; axis < 8; axis <<= 1) if (data[flags.at + i] & axis) w.signedSmart(Math.round(values.signedSmart() / finer));
  }
  return w.done();
}

/** Which parts of a model move together. 2010 added two tables that are gone again now. */
export function writeRig(data) {
  const count = data[0];
  return Buffer.concat([data.subarray(0, 1 + count), data.subarray(1 + count + count + 2 * count)]);
}

/** A colour as the game writes it, as red, green and blue. */
export function toRgb(colour) {
  const hue = (colour >> 10) / 64 + 1 / 128, saturation = ((colour >> 7) & 7) / 8 + 1 / 16, light = (colour & 127) / 128;
  const high = light < 0.5 ? light * (1 + saturation) : light + saturation - light * saturation;
  const low = 2 * light - high;
  const part = (turn) => {
    const at = (turn + 1) % 1;
    const value = at * 6 < 1 ? low + (high - low) * 6 * at : at * 2 < 1 ? high : at * 3 < 2 ? low + (high - low) * (2 / 3 - at) * 6 : low;
    return Math.max(0, Math.min(255, Math.round(value * 255)));
  };
  return (part(hue + 1 / 3) << 16) | (part(hue) << 8) | part(hue - 1 / 3);
}

const SEE_THROUGH = 0xff00ff;
const floorColour = (o, surfaces) => (o.surface >= 0 && (o.colour === undefined || o.colour === SEE_THROUGH) ? toRgb(surfaces[o.surface]) : o.colour);

export function writeUnderlay(o, surfaces) {
  return new Writer().u8(1).u24(floorColour(o, surfaces) ?? 0).u8(0).done();
}

export function writeOverlay(o, surfaces) {
  const w = new Writer();
  w.u8(1).u24(floorColour(o, surfaces) ?? 0);
  if (o.keepsUnderlay) w.u8(5);
  if (o.mapColour !== undefined) w.u8(7).u24(o.mapColour);
  return w.u8(0).done();
}

export function writeGround(tiles, ids) {
  const w = new Writer(1 << 16);
  for (const tile of tiles) {
    // A floor is stored as its number and one, so that 0 can mean none.
    if (tile.overlay) w.u16(tile.shape + 2, ids.overlay(tile.overlay - 1) + 1);
    if (tile.flags) w.u16(tile.flags + 49);
    if (tile.underlay) w.u16(ids.underlay(tile.underlay - 1) + 1 + 81);
    if (tile.height !== undefined) w.u16(1).u8(tile.height); else w.u16(0);
  }
  return w.done();
}

export function writePlacements(places) {
  const w = new Writer(1 << 12);
  const byId = new Map();
  for (const [id, plane, x, y, shape, rotation] of places) {
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push([(plane << 12) | (x << 6) | y, (shape << 2) | rotation]);
  }
  let last = -1;
  for (const id of [...byId.keys()].sort((a, b) => a - b)) {
    w.bigStep(id - last);
    last = id;
    let at = 0;
    for (const [place, how] of byId.get(id).sort((a, b) => a[0] - b[0])) { w.smart(place - at + 1).u8(how); at = place; }
    w.smart(0);
  }
  return w.smart(0).done();
}
