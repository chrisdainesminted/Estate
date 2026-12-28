// The 3rd age longsword hangs in front of the hand that should hold it. Ours is a copy that sits in the fist.
// The copy is made from the game's own file on the computer it is installed on.
import { Reader, Writer } from "../cache/store.mjs";

/** The game's sword as it is worn. */
export const WORN = 28618;
/** What moves a sword with the hand: longswords go by the first of these, this one by the second. */
const LONGSWORD = 27, OTHER = 50;
/** Where its grip is, down and back, how far that has to move to be in the fist, and how much the blade goes up, in degrees. */
const GRIP = [-98, 0], MOVE = [2, 9], TILT = 8;

export function inHand([x, y, z]) {
  const turn = TILT * Math.PI / 180, down = y - GRIP[0], back = z - GRIP[1];
  return [x, Math.round(GRIP[0] + MOVE[0] + down * Math.cos(turn) + back * Math.sin(turn)), Math.round(GRIP[1] + MOVE[1] + back * Math.cos(turn) - down * Math.sin(turn))];
}

/** The file of a worn sword, with the sword in the hand. Points are stored as steps from the one before. */
export function holdSword(model) {
  const footer = model.length - 26, count = model.readUInt16BE(footer), faces = model.readUInt16BE(footer + 2), flat = model[footer + 4];
  const byte = (at) => model[footer + at], size = (at) => model.readUInt16BE(footer + at);
  const [xs, ys, zs] = [12, 14, 16].map(size), groups = flat + count + faces * (1 + (byte(5) === 1) + (byte(6) === 255) + (byte(8) === 1));
  const xAt = groups + size(22) + faces * (byte(7) === 1) + size(18) + faces * 2 * (byte(9) === 1) + size(20) + faces * 2, yAt = xAt + xs, zAt = yAt + ys, end = zAt + zs;
  if (model.readUInt16BE(model.length - 2) !== 0xfffd || size(22) !== count || model.subarray(groups, groups + count).some((group) => group !== OTHER)) throw new Error("The 3rd age longsword's shape is not what it was.");
  const from = [xAt, yAt, zAt].map((at) => new Reader(model, at)), to = from.map(() => new Writer());
  const flags = Buffer.alloc(count), at = [0, 0, 0];
  let last = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    from.forEach((r, way) => { if (model[flat + i] & 1 << way) at[way] += r.signedSmart(); });
    const now = inHand(at);
    to.forEach((w, way) => { if (now[way] !== last[way]) { flags[i] |= 1 << way; w.signedSmart(now[way] - last[way]); } });
    last = now;
  }
  if (from.some((r, way) => r.at !== [yAt, zAt, end][way])) throw new Error("The 3rd age longsword's shape is not what it was.");
  const written = to.map((w) => w.done()), head = Buffer.from(model.subarray(0, xAt)), tail = Buffer.from(model.subarray(end));
  flags.copy(head, flat);
  head.fill(LONGSWORD, groups, groups + count);
  written.forEach((part, way) => tail.writeUInt16BE(part.length, footer - end + 12 + way * 2));
  return Buffer.concat([head, ...written, tail]);
}
