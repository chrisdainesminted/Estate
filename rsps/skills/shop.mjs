// The Slayer masters' shop: without what only served Gryphon and Aquanite tasks, which nobody can get here, and
// with every block slot open. The server's side of it is SHOP_EDITS in install.mjs.
import { Writer } from "../cache/store.mjs";

const SETTINGS = 2, ROWS = 38, SCRIPTS = 12;
/** A row of the shop, where the game has it, and where it goes: its tab and its place on it. The game keeps what it no longer sells at -1. */
const MOVES = [
  { row: 9417, name: "Lured In", from: [0, 21], to: [-1, -1] },
  { row: 9420, name: "Wings Spread", from: [0, 22], to: [-1, -1] },
  { row: 16387, name: "Chance of Heavy Frost", from: [0, 23], to: [0, 21] },
  { row: 9418, name: "Let's Stay All Aquanite", from: [1, 26], to: [-1, -1] },
  { row: 9642, name: "Gryphon and on", from: [1, 27], to: [-1, -1] },
  { row: 16388, name: "I see Dragons", from: [1, 28], to: [1, 26] },
];
/** The row's sixth column: one pair of numbers. */
const place = (at) => new Writer().u8(6, 2, 0, 0, 1).s32(...at).done();

/** The script that draws a block slot, and what it asks about the player: now always the answer that opens the slot. */
const BLOCK_SLOT = 426;
const NUMBER = 0, PLAYER_NUMBER = 1, PLAYER_BIT = 25;
const step = (kind, value) => new Writer().u16(kind).s32(value).done();
const ANSWERS = [
  { what: "quest points", from: step(PLAYER_NUMBER, 101), to: step(NUMBER, 300) },
  { what: "Lumbridge diary", from: step(PLAYER_BIT, 4538), to: step(NUMBER, 1) },
];

/** `data` with one piece of it swapped, or null if the piece isn't there exactly once. */
function swap(data, from, to) {
  const at = data.indexOf(from);
  if (at < 0 || data.indexOf(from, at + 1) >= 0) return null;
  return Buffer.concat([data.subarray(0, at), to, data.subarray(at + from.length)]);
}

export function changeShop(store) {
  const rows = store.files(SETTINGS, ROWS);
  for (const { row, name, from, to } of MOVES) {
    const data = rows.get(row), moved = data?.includes(name) ? swap(data, place(from), place(to)) : null;
    if (!moved) throw new Error(`The Slayer shop has changed: "${name}" isn't where it was.`);
    rows.set(row, moved);
  }
  store.put(SETTINGS, ROWS, rows);

  const script = store.files(SCRIPTS, BLOCK_SLOT), [file, data] = [...script][0];
  script.set(file, ANSWERS.reduce((now, { what, from, to }) => {
    const next = swap(now, from, to);
    if (!next) throw new Error(`The Slayer shop has changed: a block slot no longer asks for the ${what} once.`);
    return next;
  }, data));
  store.put(SCRIPTS, BLOCK_SLOT, script);
}
