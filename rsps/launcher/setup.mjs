/** Gets the game and keeps it new. Everything stands in one folder: `node-...` runs the game, `tsps` is the game with its players, `ours` is this repository, `app` the launcher itself. */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { promisify } from "node:util";
import { brotliCompress, constants, gunzip, gzip } from "node:zlib";

export const NODE = "v22.24.0", NODE_SUM = "4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366";
export const BASE = "c6eb23518a88b15f2031c30f774af91e325de47f", REPO = "chrisdainesminted/estate", BRANCH = "claude/inspiring-ptolemy-3cmzpg";
const WINDOWS = process.platform === "win32";

/** The folders of a home, and how a program runs in it: with our Node first, in no window of its own, and all it says in the log. */
export function place(home, log) {
  const node = join(home, `node-${NODE}-win-x64`), env = { ...process.env, FAST_REFRESH: "false", QUEST_HELPER_AUTOSTART: "0", BROWSER: "none" };
  delete env.ELECTRON_RUN_AS_NODE;
  if (WINDOWS) { const path = Object.keys(env).find((key) => key.toLowerCase() === "path") ?? "Path"; env[path] = `${node};${env[path]}`; }
  const start = (program, args, { cwd = home, say, more } = {}) => {
    const child = spawn(program, args, { cwd, env: { ...env, ...more }, windowsHide: true, detached: !WINDOWS, stdio: ["ignore", "pipe", "pipe"] });
    for (const from of [child.stdout, child.stderr]) from.setEncoding("utf8").on("data", (text) => { log(text); say?.(text); });
    return child;
  };
  const run = (what, program, args, more) => new Promise((done, stop) => {
    log(`\n> ${program} ${args.join(" ")}\n`);
    start(program, args, more).on("error", (error) => stop(new Error(`${what} didn't work: ${error.message}`))).on("close", (code) => (code ? stop(new Error(`${what} didn't work.`)) : done()));
  });
  const tool = WINDOWS ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
  return {
    home, node, game: join(home, "tsps"), ours: join(home, "ours"), app: join(home, "app"), note: join(home, "installed.txt"), start, run,
    nodeProgram: WINDOWS ? join(node, "node.exe") : "node", npm: WINDOWS ? [join(node, "node.exe"), join(node, "node_modules", "npm", "bin", "npm-cli.js")] : ["npm"],
    fetch: (url, file) => run("A download", WINDOWS ? "curl.exe" : "curl", ["-fsSL", "--retry", "4", "-o", file, url]),
    unpack: (file, folder, ...args) => { mkdirSync(folder, { recursive: true }); return run("Unpacking", tool, ["-xf", file, ...args, "-C", folder]); },
  };
}
const noted = (at) => (existsSync(at.note) ? readFileSync(at.note, "utf8").replace(/^\ufeff/, "").split(/\r?\n/).map((line) => line.trim()) : []);

/** What an address says, or nothing without internet. */
const hear = (...args) => new Promise((done) => {
  let text = "";
  const ask = spawn(WINDOWS ? "curl.exe" : "curl", ["-fsSL", "-m", "20", ...args], { windowsHide: true });
  ask.stdout.setEncoding("utf8").on("data", (part) => { text += part; });
  ask.on("error", () => done("")).on("close", (code) => done(code ? "" : text.trim()));
});
/** The newest of ours, or nothing without internet. */
async function newest() {
  if (process.env.DOMINION_VERSION) return process.env.DOMINION_VERSION;
  const said = await hear("-H", "Accept: application/vnd.github.sha", `https://api.github.com/repos/${REPO}/commits/${BRANCH}`);
  return /^[0-9a-f]{40}$/.test(said) ? said : "";
}

/** The updates of `all` that `old` doesn't have yet. */
export const unseen = (all, old) => all.filter(({ id }) => !old.some((one) => one.id === id));
/** For the console: what is in, and what is ready to go in, each with what it does (`launcher/updates.json`). */
export async function waiting(at) {
  const read = (text) => { try { const list = JSON.parse(text); return Array.isArray(list) ? list : []; } catch { return []; } };
  const file = join(at.ours, "rsps", "launcher", "updates.json"), old = existsSync(file) ? read(readFileSync(file, "utf8")) : [], now = await newest();
  if (!now || now === noted(at)[1]) return { online: Boolean(now), more: false, ready: [], old };
  return { online: true, more: true, ready: unseen(read(await hear(`https://raw.githubusercontent.com/${REPO}/${now}/rsps/launcher/updates.json`)), old), old };
}

/** One sum over everything in some files and folders, so that only what changed is made again. `seen` is told when each file was written. */
export function sumOf(root, parts, leave = [], seen = () => {}) {
  const sum = createHash("sha256");
  const add = (name) => {
    const path = join(root, name);
    if (leave.includes(name) || !existsSync(path)) return;
    const now = statSync(path);
    if (now.isDirectory()) { for (const one of readdirSync(path).sort()) add(name === "." ? one : `${name}/${one}`); return; }
    seen(now.mtimeMs);
    const data = readFileSync(path);
    sum.update(`${name}\n${data.length}\n`).update(data);
  };
  parts.forEach(add);
  return sum.digest("hex");
}
/** What of ours goes into the game: the launcher, the setup and the tests don't. */
export const oursOf = (ours) => sumOf(join(ours, "rsps"), ["."], ["launcher", "setup", "host", "test", "README.md"]);
/** What the game's page is built from. Three of the world's files are in it too. */
export const pageOf = (game, seen) => sumOf(game, ["client", "scripts/run-with-env.mjs", "server/plugins/world/ContinuousMotion.FreeMovement.js", "server/plugins/items/BlightedItems.js", "server/plugins/items/data/food.json"],
  ["client/node_modules", "client/build", "client/tests", "client/.plugin-preview", "client/.yarn", "client/public/browser-host/interfaces"], seen);
/** What the world is built from, without the file its own build writes. What's in `server/plugins` is read as it is. */
export const worldOf = (game, seen) => sumOf(game, ["server/src", "server/package.json", "server/tsconfig.json", "server/scripts/prepare-editor-generation.cjs", "client/game/plugins/editmode/generation"],
  ["server/src/main/typescript/elvarg/ClientVersion.generated.ts"], seen);

/** Puts the files of a packed folder back that aren't as they came: another size or time, or gone. The thousands of others stay. Says how many. */
export async function putBack(pack, folder) {
  const data = await promisify(gunzip)(readFileSync(pack)), text = (at, size) => data.toString("utf8", at, at + size).replace(/\0.*$/s, "");
  let count = 0, long;
  for (let at = 0; at + 512 <= data.length && data[at];) {
    const size = parseInt(text(at + 124, 12), 8) || 0, kind = String.fromCharCode(data[at + 156] || 48), from = at + 512, body = data.subarray(from, from + size);
    if (kind === "x") long = /^\d+ path=(.*)$/m.exec(body.toString("utf8"))?.[1];
    else if (kind !== "g") {
      const name = (long ?? [text(at + 345, 155), text(at, 100)].filter(Boolean).join("/")).split("/").slice(1).join("/"), time = parseInt(text(at + 136, 12), 8);
      long = undefined;
      if (name.split("/").includes("..")) throw new Error("The download isn't right.");
      if (kind === "0") {
        const path = join(folder, name), now = statSync(path, { throwIfNoEntry: false });
        if (now?.size !== size || Math.floor(now.mtimeMs / 1000) !== time) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, body); utimesSync(path, time, time); count++; }
      }
    }
    at = from + Math.ceil(size / 512) * 512;
  }
  return count;
}
/** Packs the page's files beside themselves, for friends who get them over the internet. */
export async function packPage(folder) {
  const files = readdirSync(folder, { recursive: true }).filter((name) => [".js", ".css", ".html", ".json", ".svg", ".wasm", ".txt"].includes(extname(name))).map((name) => join(folder, name));
  await Promise.all(files.map(async (file) => {
    const data = readFileSync(file);
    const [small, smaller] = await Promise.all([promisify(gzip)(data), promisify(brotliCompress)(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: data.length } })]);
    writeFileSync(`${file}.gz`, small);
    writeFileSync(`${file}.br`, smaller);
  }));
  return files.length;
}
const made = (at) => { try { return JSON.parse(readFileSync(join(at.home, "made.json"), "utf8")); } catch { return {}; } };
const keep = (at, more) => writeFileSync(join(at.home, "made.json"), JSON.stringify({ ...made(at), ...more }));

/** The launcher as it runs: a copy, because `ours` is replaced under it. True when something in it is different now. */
const PICTURES = [["website/page/f/cinzel.woff2", "cinzel.woff2"], ["website/page/f/barlow-400.woff2", "barlow-400.woff2"], ["website/page/f/barlow-600.woff2", "barlow-600.woff2"],
  ["website/page/img/bosses-wide.webp", "back.webp"], ["title/art/logo-wide.png", "logo.png"]];
export function putApp(ours, app) {
  const from = join(ours, "rsps"), was = (name) => (existsSync(join(app, name)) ? readFileSync(join(app, name)) : Buffer.alloc(0));
  mkdirSync(app, { recursive: true });
  let changed = false;
  for (const [source, name] of [...readdirSync(join(from, "launcher")).map((part) => [`launcher/${part}`, part]), ...PICTURES]) {
    if (readFileSync(join(from, source)).equals(was(name))) continue;
    cpSync(join(from, source), join(app, name));
    // The list of updates is only read, so a new one is no reason to start again.
    if (name !== "updates.json") changed = true;
  }
  const updates = join(from, "seren/updates"), news = readdirSync(updates).filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => parseInt(b) - parseInt(a)).map((name) => JSON.parse(readFileSync(join(updates, name), "utf8"))).filter(({ line }) => line);
  writeFileSync(join(app, "news.json"), JSON.stringify(news.slice(0, 3).map(({ title, line }) => ({ title, line }))));
  return changed;
}

/** The page finds the world where the page itself comes from (`PAGE_EDITS` in install.mjs), so one page does for this PC and for friends. */
const PAGE = { PUBLIC_URL: "/", CI: "false", REACT_APP_DEFAULT_SERVER_NAME: "DominionPS", REACT_APP_DEFAULT_SERVER_ADDRESS: "localhost:43594" };
/** Builds the world and its page when something in them is new. */
export async function build(at, tell) {
  const built = join(at.home, "built.txt"), now = readFileSync(at.note, "utf8");
  if (existsSync(built) && readFileSync(built, "utf8") === now) return;
  const { world: oldWorld, page: oldPage } = made(at), page = pageOf(at.game), world = worldOf(at.game), server = join(at.game, "server"), client = join(at.game, "client");
  const newWorld = world !== oldWorld || !existsSync(join(server, "dist", "Server.js")), newPage = page !== oldPage || !existsSync(join(client, "build", "index.html"));
  rmSync(built, { force: true });
  if (newWorld || newPage) tell(0.94, 30, "Building what's new");
  const node = (what, cwd, more, ...args) => at.run(what, at.nodeProgram, args, { cwd, more });
  // Side by side, and without checking the code again: that was done before the update was sent. One that fails waits for the other, so nothing is left running.
  const done = await Promise.allSettled([newWorld && (async () => {
    keep(at, { world: undefined });
    await node("Building the world", server, {}, "../scripts/client-version.mjs");
    await node("Building the world", server, {}, "scripts/prepare-editor-generation.cjs");
    await node("Building the world", server, {}, "node_modules/typescript/bin/tsc", "-p", ".", "--noCheck");
    keep(at, { world });
  })(), newPage && (async () => {
    keep(at, { page: undefined });
    await node("Building the page", client, PAGE, "../scripts/run-with-env.mjs", "production", "node_modules/@craco/craco/dist/bin/craco.js", "build", "--config", join(at.ours, "rsps", "launcher", "page.cjs"));
    await packPage(join(client, "build"));
    keep(at, { page });
  })()]);
  const wrong = done.find(({ status }) => status === "rejected");
  if (wrong) throw wrong.reason;
  writeFileSync(built, now);
}

/** Only the launcher itself, for who plays in a friend's world. Says true when it's new and should start again. Without internet it goes on as it is. */
export async function renew(at, tell) {
  const note = join(at.home, "launcher.txt"), now = await newest();
  if (!now || (existsSync(note) && readFileSync(note, "utf8") === now)) return false;
  tell(0.6, 8, "Getting the newest launcher");
  const pack = join(at.home, "pack.tar.gz"), fresh = join(at.home, "ours-new");
  rmSync(fresh, { recursive: true, force: true });
  await at.fetch(`https://codeload.github.com/${REPO}/tar.gz/${now}`, pack);
  await at.unpack(pack, fresh, "--strip-components=1");
  const changed = putApp(fresh, at.app);
  for (const old of [pack, fresh]) rmSync(old, { recursive: true, force: true });
  writeFileSync(note, now);
  return changed;
}

/** Gets the game, ends an update that was cut off, and brings everything up to date once its owner has `asked` for that: until then what is new waits in the console. `tell(until, seconds, words)`: the bar goes to `until` in about that time. Says true when the launcher itself is new and should start again. */
export async function update(at, tell, asked = false) {
  mkdirSync(at.home, { recursive: true });
  if (WINDOWS && !existsSync(join(at.node, "ready.txt"))) {
    tell(0.08, 20, "Getting Node.js, which runs the game");
    const zip = join(at.home, "node.zip");
    await at.fetch(`https://nodejs.org/dist/${NODE}/node-${NODE}-win-x64.zip`, zip);
    if (createHash("sha256").update(readFileSync(zip)).digest("hex") !== NODE_SUM) throw new Error("Node.js did not arrive whole.");
    await at.unpack(zip, at.home);
    rmSync(zip);
    writeFileSync(join(at.node, "ready.txt"), NODE);
  }
  const [base, mine] = noted(at);
  if (!asked && base === BASE && mine) return false;
  tell(0.1, 2, "Looking for updates");
  const now = await newest(), want = now || mine;
  if (!want) throw new Error("The game couldn't be found. Is the internet on?");
  if (base === BASE && mine === want) return false;
  const pack = join(at.home, "pack.tar.gz"), fresh = join(at.home, "ours-new"), again = base === BASE;
  // From the first change until it's done, the note says that our part isn't whole. A download that fails changes nothing.
  const begin = () => base && writeFileSync(at.note, `${base}\n\n`);
  // A launcher that starts again because it's new itself already has the rest.
  if (made(at).have !== want || !existsSync(join(at.ours, "rsps"))) {
    tell(0.14, 10, again ? "Getting the update. Your players stay as they are" : "Getting the game");
    rmSync(fresh, { recursive: true, force: true });
    await at.fetch(`https://codeload.github.com/${REPO}/tar.gz/${want}`, pack);
    await at.unpack(pack, fresh, "--strip-components=1");
    begin();
    keep(at, { have: undefined });
    rmSync(at.ours, { recursive: true, force: true });
    renameSync(fresh, at.ours);
    rmSync(pack);
    keep(at, { have: want });
  }
  begin();
  if (putApp(at.ours, at.app)) return true;
  // Nothing in the game itself is new, and it stands there whole: then that's all.
  const inside = oursOf(at.ours);
  if (again && made(at).ours === inside) { writeFileSync(at.note, `${BASE}\n${want}\n`); return false; }
  // A launcher from before didn't keep what the world and its page were built from. What stands there is that, when nothing in it is newer than they are.
  const built = join(at.home, "built.txt");
  if (again && existsSync(built)) for (const [name, of] of [["page", pageOf], ["world", worldOf]]) {
    if (made(at)[name]) continue;
    let last = 0;
    const sum = of(at.game, (time) => { last = Math.max(last, time); });
    if (last < statSync(built).mtimeMs) keep(at, { [name]: sum });
  }
  keep(at, { ours: undefined });
  // The base goes over itself, which takes out our old changes. Players and the game's own files aren't part of it, so they stay. It's kept, because it never changes.
  const whole = join(at.home, `base-${BASE.slice(0, 12)}.tar.gz`);
  const get = async () => { await at.fetch(`https://codeload.github.com/RSPSApp/tsps/tar.gz/${BASE}`, pack); renameSync(pack, whole); };
  tell(0.2, 12, again ? "Putting the update in" : "Getting the world");
  if (!existsSync(whole)) await get();
  if (!again) await at.unpack(whole, at.game, "--strip-components=1");
  else try { await putBack(whole, at.game); } catch { await get(); await putBack(whole, at.game); }
  if (!again) { tell(0.38, 70, "Getting the parts the game is built with"); await at.run("Getting the parts", at.npm[0], [...at.npm.slice(1), "run", "setup"], { cwd: at.game }); }
  const files = !again;
  tell(files ? 0.44 : 0.3, 15, "Putting Dominion in");
  await at.run("Putting Dominion in", at.nodeProgram, [join(at.ours, "rsps", "install.mjs"), at.game], { cwd: at.game, say(text) {
    if (text.includes("Downloading cache")) tell(0.62, 90, "Getting the game's own files. This is the big one");
    else if (text.includes("Extracting cache")) tell(0.68, 20, "Unpacking the game's files");
    else if (/^\s*maps: /m.test(text)) tell(0.78, 40, "Building the dungeons");
  } });
  keep(at, { ours: inside });
  writeFileSync(at.note, `${BASE}\n${want}\n`);
  return false;
}
