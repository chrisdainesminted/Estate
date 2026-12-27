// Takes the longer tasks for Gryphons and Aquanites out of the Slayer masters' shop: nobody can get those tasks here.
import { Writer } from "../cache/store.mjs";

const SETTINGS = 2, ROWS = 38;
/** A row of the shop, where the game has it, and where it goes: its tab and its place on it. The game keeps what it no longer sells at -1. */
const MOVES = [
  { row: 9418, name: "Let's Stay All Aquanite", from: [1, 26], to: [-1, -1] },
  { row: 9642, name: "Gryphon and on", from: [1, 27], to: [-1, -1] },
  { row: 16388, name: "I see Dragons", from: [1, 28], to: [1, 26] },
];
/** The row's sixth column: one pair of numbers. */
const place = (at) => new Writer().u8(6, 2, 0, 0, 1).s32(...at).done();

export function changeShop(store) {
  const rows = store.files(SETTINGS, ROWS);
  for (const { row, name, from, to } of MOVES) {
    const data = rows.get(row), at = data?.indexOf(place(from)) ?? -1;
    if (at < 0 || !data.includes(name)) throw new Error(`The Slayer shop has changed: "${name}" isn't where it was.`);
    rows.set(row, Buffer.concat([data.subarray(0, at), place(to), data.subarray(at + place(from).length)]));
  }
  store.put(SETTINGS, ROWS, rows);
}
