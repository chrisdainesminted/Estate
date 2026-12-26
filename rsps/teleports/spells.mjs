// Turns four city teleports of the magic book into our own: their name, picture, level and runes.
//
// The game keeps a spell as an item with a list of settings at its end, so only that list is rewritten.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { LISTS } = require("./server/Places.Teleports.js");
const { PICTURE } = require("./server/Window.Teleports.js");

/** The items of the Varrock, Lumbridge, Falador and Camelot teleports: the first four teleports in the book. */
const SPELLS = [3286, 3289, 3292, 3296];
const SETTINGS = 249, END = 0;
const NAME = 601, TEXT = 602, LEVEL = 604, MEMBERS = 603, PICTURES = [597, 598, 599, 600], RUNES = [365, 366, 367, 368, 369, 370];

/** The settings at the end of an item, and where they start. */
export function readSettings(data) {
  for (let start = data.indexOf(SETTINGS); start >= 0; start = data.indexOf(SETTINGS, start + 1)) {
    const settings = new Map();
    let at = start + 2, left = data[start + 1];
    while (left > 0 && at + 4 < data.length) {
      const words = data[at] === 1, id = data.readUIntBE(at + 1, 3);
      at += 4;
      if (words) {
        const end = data.indexOf(0, at);
        if (end < 0) break;
        settings.set(id, data.toString("latin1", at, end));
        at = end + 1;
      } else {
        if (at + 4 > data.length) break;
        settings.set(id, data.readInt32BE(at));
        at += 4;
      }
      left--;
    }
    if (left === 0 && at === data.length - 1 && data[at] === END) return { start, settings };
  }
  throw new Error("This item has no settings.");
}

export function writeSettings(data, start, settings) {
  const parts = [data.subarray(0, start), Buffer.from([SETTINGS, settings.size])];
  for (const [id, value] of settings) {
    const head = Buffer.alloc(4);
    head[0] = typeof value === "string" ? 1 : 0;
    head.writeUIntBE(id, 1, 3);
    const body = typeof value === "string" ? Buffer.from(`${value}\0`, "latin1") : Buffer.alloc(4);
    if (typeof value !== "string") body.writeInt32BE(value);
    parts.push(head, body);
  }
  return Buffer.concat([...parts, Buffer.from([END])]);
}

const HOME = / Home Teleport$/;
/** Changes the four spells in the game's items (a Map from an item's number to its data). */
export function ourSpells(items) {
  LISTS.filter(({ spell }) => spell).forEach(({ letter, spell, text }, i) => {
    const data = items.get(SPELLS[i]);
    const { start, settings } = readSettings(data);
    if (!/ Teleports?$/.test(settings.get(NAME))) throw new Error(`Item ${SPELLS[i]} is not a teleport.`);
    for (const rune of RUNES) settings.delete(rune);
    settings.set(NAME, spell).set(TEXT, text).set(LEVEL, 1).set(MEMBERS, 0);
    for (const picture of PICTURES) settings.set(picture, PICTURE[letter]);
    items.set(SPELLS[i], writeSettings(data, start, settings));
  });
  // Every spellbook has its own home teleport. With one name for all of them they reach our home, at once.
  for (const [id, data] of items) {
    if (!data.includes("Home Teleport")) continue;
    let found;
    try { found = readSettings(data); } catch { continue; }
    if (!HOME.test(found.settings.get(NAME))) continue;
    items.set(id, writeSettings(data, found.start, found.settings.set(NAME, "Home Teleport").set(TEXT, "Teleports you home")));
  }
}
