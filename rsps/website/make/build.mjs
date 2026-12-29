/** Puts the website in the game's folder: `buildPages(tsps)`. */
import { copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
/** Where the website's own files lie in the game's folder. */
export const HOME = "server/data/website";

/** The updates that have a picture of their own on the website, by number. */
const PICTURES = { "07": "islands", 10: "ring", 11: "square" };
/** Puts the pages in the game's folder, with our own pictures and the news. */
export function buildPages(tsps) {
  const out = join(tsps, HOME, "page"), root = join(here, "../.."), at = (...parts) => join(root, ...parts);
  rmSync(out, { recursive: true, force: true });
  cpSync(join(here, "../page"), out, { recursive: true });
  mkdirSync(join(out, "img"), { recursive: true });
  for (const name of ["islands", "ring", "square"]) copyFileSync(at("title/art", `${name}.jpg`), join(out, "img", `${name}.jpg`));
  copyFileSync(at("title/art/logo-wide.png"), join(out, "img/logo.png"));
  copyFileSync(at("seren/server-icon.png"), join(out, "img/icon.png"));
  cpSync(at("icons/art"), join(out, "img/icons"), { recursive: true });
  const numbers = readdirSync(at("seren/updates")).filter((name) => /^\d+\.json$/.test(name)).sort().reverse();
  // A post for Discord names a channel by its number.
  const plain = (text) => text?.replace(/<#\d+>/g, "the Discord");
  const post = (name) => { const { title, kind, side, line, text, new: fresh, changed, fixed } = JSON.parse(readFileSync(at("seren/updates", name), "utf8")), number = name.slice(0, -5); return { id: String(Number(number)), title, kind, side, line, text: plain(text), new: fresh, changed, fixed, picture: PICTURES[number] }; };
  writeFileSync(join(out, "news.json"), JSON.stringify(numbers.map(post)));
  writeFileSync(join(out, "rules.json"), JSON.stringify({ text: plain(JSON.parse(readFileSync(at("seren/updates/rules.json"), "utf8")).text) }));
}
