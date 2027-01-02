// Adds the 2010 dungeons and our own home to a TSPS folder: a copy of its own game files with ours merged in.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Archive2010 } from "../cache/archive2010.mjs";
import { Merge } from "../cache/merge.mjs";
import { Store } from "../cache/store.mjs";
import { bzip2From } from "../frame/art.mjs";
import { newBars } from "../frame/bars.mjs";
import { addHome } from "../home/store.mjs";
import { addCape } from "../completionist/cape.mjs";
import { addCave } from "../completionist/cave.mjs";
import { addCourt } from "../completionist/court.mjs";
import { addCrypt } from "../worldboss/crypt.mjs";
import { addDen } from "../worldboss/den.mjs";
import { addSkarn } from "../worldboss/skarn.mjs";
import { addFigures } from "../modes/figures.mjs";
import { addPets } from "../prestige/pets.mjs";
import { addGuide } from "../guide/store.mjs";
import { addOak } from "../oak/tree.mjs";
import { addAshen } from "../ashen/land.mjs";
import { addSolgrim } from "../worldboss/solgrim.mjs";
import { addThrone } from "../worldboss/throne.mjs";
import { addEventSkies } from "../events/sky.mjs";
import { addVault } from "../worldboss/vault.mjs";
import { content } from "./content.mjs";
import { changeShop } from "../skills/shop.mjs";
import { ourSpells } from "../teleports/spells.mjs";

/** Raise this when what goes into the store changes, so that installing again rebuilds it. */
export const VERSION = 56;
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

/** Has TSPS download its own game files, as its first start would. */
function download(tsps) {
  const server = join(tsps, "server");
  const { status } = spawnSync(process.execPath, ["node_modules/ts-node/dist/bin.js", "scripts/ensure-cache.ts"],
    { cwd: server, stdio: "inherit", env: { ...process.env, TS_NODE_COMPILER_OPTIONS: '{"target":"es2020"}' } });
  if (status !== 0) throw new Error("The game's own files could not be downloaded. Check the internet connection, and that \"npm run setup\" has run.");
}

/** The game's stock store: named in `target.txt` until we replace it, and in our own note after that. */
function stock(tsps, note, fetchStock) {
  const caches = join(tsps, "server/caches");
  const named = readFileSync(join(tsps, "server/target.txt"), "utf8").trim();
  const from = named === note?.name ? note.from : named;
  const there = () => from && existsSync(join(caches, from, "info.json"));
  if (!there() && from === named) fetchStock(tsps);
  if (!there()) throw new Error("The game's own files aren't there. Start the game once without our changes, then run this again.");
  return from;
}

/** Builds the store with the dungeons in it, unless this version of it is already there. */
export async function installStore(tsps, { files = join(tsps, "server/caches-2010"), get, bzip2 = bzip2From(tsps), log = console.log, wanted = content(), fetchStock = download } = {}) {
  const caches = join(tsps, "server/caches");
  const noted = join(tsps, PLUGIN, "store.json");
  const note = existsSync(noted) ? JSON.parse(readFileSync(noted, "utf8")) : null;
  const from = stock(tsps, note, fetchStock);
  // The client tells one store from the next by its date, so ours is dated to when the dungeons are from.
  const name = from.replace(/_.*$/, "_") + new Date(Date.UTC(2010, 11, VERSION)).toISOString().slice(0, 10);
  // An update puts the game's own name back in there, so ours is written down again even when the store itself stands.
  const use = () => writeFileSync(join(tsps, "server/target.txt"), `${name}\n`);
  if (note?.name === name && note.from === from && existsSync(join(caches, name, "info.json"))) { use(); return false; }

  const to = join(caches, name);
  rmSync(to, { recursive: true, force: true });
  cpSync(join(caches, from), to, { recursive: true });
  const info = join(to, "info.json");
  writeFileSync(info, JSON.stringify({ ...JSON.parse(readFileSync(info, "utf8")), name, timestamp: `${name.split("_")[1]}T00:00:00Z` }));
  const store = new Store(to, { write: true, bzip2 });
  const old = new Archive2010(files, { bzip2, log, ...(get && { get }) });
  const merge = new Merge(old, store, { log });
  await merge.add(wanted);
  const items = store.files(SETTINGS, ITEMS);
  ourSpells(items);
  store.put(SETTINGS, ITEMS, items);
  await newBars(store, old);
  addHome(store);
  await addCape(store, old);
  addCave(store);
  addCourt(store);
  addThrone(store, addVault(store));
  addEventSkies(store);
  addSolgrim(store);
  addDen(store, addCrypt(store));
  addSkarn(store);
  addFigures(store);
  addPets(store);
  addGuide(store);
  await addOak(store, old);
  addAshen(store);
  changeShop(store);
  store.save();
  store.close();
  mkdirSync(dirname(noted), { recursive: true });
  writeFileSync(noted, JSON.stringify({ name, from, objects: [...merge.objects] }));
  use();
  if (note?.name && note.name !== name) rmSync(join(caches, note.name), { recursive: true, force: true });
  return true;
}
