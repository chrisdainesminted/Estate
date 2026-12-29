/** Builds what the website needs out of the game's files: `buildShapes(tsps)`. It uses the game's own reader of shapes, so it is put together first. */
import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url)), ours = join(here, "../..");
/** Where the website's own files lie in the game's folder. */
export const HOME = "server/data/website";

export function buildShapes(tsps) {
  const out = join(tsps, HOME), script = join(out, "make-shapes.mjs"), { buildSync } = createRequire(join(tsps, "client/package.json"))("esbuild");
  buildSync({ entryPoints: [join(here, "shapes.ts")], outfile: script, bundle: true, platform: "node", format: "esm", logLevel: "error", alias: { TSPS: tsps }, absWorkingDir: tsps,
    banner: { js: `import { createRequire } from "node:module"; const require = createRequire(${JSON.stringify(join(tsps, "client/package.json"))});` } });
  return execFileSync(process.execPath, [script, tsps, ours, join(out, "shapes")], { encoding: "utf8" });
}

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
  const post = (name) => { const { title, kind, text, new: fresh, changed, fixed } = JSON.parse(readFileSync(at("seren/updates", name), "utf8")), number = name.slice(0, -5); return { id: String(Number(number)), title, kind, text: plain(text), new: fresh, changed, fixed, picture: PICTURES[number] }; };
  writeFileSync(join(out, "news.json"), JSON.stringify(numbers.map(post)));
  writeFileSync(join(out, "rules.json"), JSON.stringify({ text: plain(JSON.parse(readFileSync(at("seren/updates/rules.json"), "utf8")).text) }));
  const shapes = join(tsps, HOME, "shapes");
  if (existsSync(shapes)) cpSync(shapes, join(out, "shapes"), { recursive: true });
}
