// Adds the 2010 dungeons to a TSPS folder: a copy of its own game files with ours merged in.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Archive2010 } from "../cache/archive2010.mjs";
import { Merge } from "../cache/merge.mjs";
import { Store } from "../cache/store.mjs";
import { bzip2From } from "../frame/art.mjs";
import { content } from "./content.mjs";
import { ourSpells } from "../teleports/spells.mjs";

/** Raise this when what goes into the store changes, so that installing again rebuilds it. */
export const VERSION = 15;
const here = dirname(fileURLToPath(import.meta.url));
const PLUGIN = "server/plugins/imported/dungeoneering";
/** Where the store keeps its items. */
const SETTINGS = 2, ITEMS = 10;

/** The plugin's own files. */
export function installPlugin(tsps) {
  const to = join(tsps, PLUGIN);
  mkdirSync(to, { recursive: true });
  const ours = readdirSync(join(here, "server"));
  for (const file of readdirSync(to)) if (file.endsWith(".Dungeoneering.js") && !ours.includes(file)) rmSync(join(to, file));
  for (const file of ours) cpSync(join(here, "server", file), join(to, file));
}

/** The game's stock store: named in `target.txt` until we replace it, and in our own note after that. */
function stock(tsps, note) {
  const caches = join(tsps, "server/caches");
  const named = readFileSync(join(tsps, "server/target.txt"), "utf8").trim();
  const from = named === note?.name ? note.from : named;
  if (!from || !existsSync(join(caches, from, "info.json"))) throw new Error("The game's own files aren't there yet. Run the game's setup first.");
  return from;
}

/** Builds the store with the dungeons in it, unless this version of it is already there. */
export async function installStore(tsps, { files = join(tsps, "server/caches-2010"), get, bzip2 = bzip2From(tsps), log = console.log, wanted = content() } = {}) {
  const caches = join(tsps, "server/caches");
  const noted = join(tsps, PLUGIN, "store.json");
  const note = existsSync(noted) ? JSON.parse(readFileSync(noted, "utf8")) : null;
  const from = stock(tsps, note);
  // The client tells one store from the next by its date, so ours is dated to when the dungeons are from.
  const name = from.replace(/_.*$/, "_2010-12-") + String(VERSION).padStart(2, "0");
  if (note?.name === name && note.from === from && existsSync(join(caches, name, "info.json"))) return false;

  const to = join(caches, name);
  rmSync(to, { recursive: true, force: true });
  cpSync(join(caches, from), to, { recursive: true });
  const info = join(to, "info.json");
  writeFileSync(info, JSON.stringify({ ...JSON.parse(readFileSync(info, "utf8")), name, timestamp: `${name.split("_")[1]}T00:00:00Z` }));
  const store = new Store(to, { write: true, bzip2 });
  const merge = new Merge(new Archive2010(files, { bzip2, log, ...(get && { get }) }), store, { log });
  await merge.add(wanted);
  const items = store.files(SETTINGS, ITEMS);
  ourSpells(items);
  store.put(SETTINGS, ITEMS, items);
  store.save();
  store.close();
  mkdirSync(dirname(noted), { recursive: true });
  writeFileSync(noted, JSON.stringify({ name, from, objects: [...merge.objects] }));
  writeFileSync(join(tsps, "server/target.txt"), `${name}\n`);
  if (note?.name && note.name !== name) rmSync(join(caches, note.name), { recursive: true, force: true });
  return true;
}
