/** Gets the game and keeps it new. Everything stands in one folder: `node-...` runs the game, `tsps` is the game with its players, `ours` is this repository, `app` the launcher itself. */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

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

/** The newest of ours, or nothing without internet. */
async function newest() {
  if (process.env.DOMINION_VERSION) return process.env.DOMINION_VERSION;
  const said = await new Promise((done) => {
    let text = "";
    const ask = spawn(WINDOWS ? "curl.exe" : "curl", ["-fsSL", "-m", "20", "-H", "Accept: application/vnd.github.sha", `https://api.github.com/repos/${REPO}/commits/${BRANCH}`], { windowsHide: true });
    ask.stdout.on("data", (part) => { text += part; });
    ask.on("error", () => done("")).on("close", (code) => done(code ? "" : text.trim()));
  });
  return /^[0-9a-f]{40}$/.test(said) ? said : "";
}

/** The launcher as it runs: a copy, because `ours` is replaced under it. True when something in it is different now. */
const PARTS = ["main.mjs", "setup.mjs", "world.mjs", "stop.cjs", "friends.mjs", "door.mjs", "funnel.mjs", "join.mjs", "preload.cjs", "index.html", "icon.ico", "package.json"];
const PICTURES = [["website/page/f/cinzel.woff2", "cinzel.woff2"], ["website/page/f/barlow-400.woff2", "barlow-400.woff2"], ["website/page/f/barlow-600.woff2", "barlow-600.woff2"],
  ["website/page/img/bosses-wide.webp", "back.webp"], ["title/art/logo-wide.png", "logo.png"]];
export function putApp(ours, app) {
  const from = join(ours, "rsps"), was = (name) => (existsSync(join(app, name)) ? readFileSync(join(app, name)) : Buffer.alloc(0));
  mkdirSync(app, { recursive: true });
  let changed = false;
  for (const [source, name] of [...PARTS.map((part) => [`launcher/${part}`, part]), ...PICTURES]) {
    if (readFileSync(join(from, source)).equals(was(name))) continue;
    cpSync(join(from, source), join(app, name));
    changed = true;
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
  const yarn = (folder) => [...at.npm.slice(1), "exec", "--yes", "--package", "@yarnpkg/cli-dist@4.12.0", "--", "yarn", "--cwd", folder, "build"];
  rmSync(built, { force: true });
  tell(0.82, 20, "Building the world");
  await at.run("Building the world", at.npm[0], [...yarn("server")], { cwd: at.game });
  tell(0.94, 90, "Building the game's page. This takes a few minutes");
  await at.run("Building the page", at.npm[0], [...yarn("client")], { cwd: at.game, more: PAGE });
  await at.run("Packing the page", at.nodeProgram, ["client/scripts/serve-build.mjs", "--precompress"], { cwd: at.game });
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

/** Brings everything up to date. `tell(until, seconds, words)`: the bar goes to `until` in about that time. Says true when the launcher itself is new and should start again. */
export async function update(at, tell) {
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
  tell(0.1, 2, "Looking for updates");
  const [base, mine] = noted(at), now = await newest(), want = now || mine;
  if (!want) throw new Error("The game couldn't be found. Is the internet on?");
  if (base === BASE && mine === want) return false;
  // Until it's done, the note says that our part isn't whole.
  if (base) writeFileSync(at.note, `${base}\n\n`);
  const pack = join(at.home, "pack.tar.gz"), fresh = join(at.home, "ours-new"), again = base === BASE;
  tell(0.14, 10, again ? "Getting the update. Your players stay as they are" : "Getting the game");
  rmSync(fresh, { recursive: true, force: true });
  await at.fetch(`https://codeload.github.com/${REPO}/tar.gz/${want}`, pack);
  await at.unpack(pack, fresh, "--strip-components=1");
  rmSync(at.ours, { recursive: true, force: true });
  renameSync(fresh, at.ours);
  if (putApp(at.ours, at.app)) return true;
  // The base goes over itself, which takes out our old changes. Players and the game's own files aren't part of it, so they stay.
  tell(0.2, 12, again ? "Putting the update in" : "Getting the world");
  await at.fetch(`https://codeload.github.com/RSPSApp/tsps/tar.gz/${BASE}`, pack);
  await at.unpack(pack, at.game, "--strip-components=1");
  rmSync(pack);
  if (!again) { tell(0.38, 70, "Getting the parts the game is built with"); await at.run("Getting the parts", at.npm[0], [...at.npm.slice(1), "run", "setup"], { cwd: at.game }); }
  const files = !again;
  tell(files ? 0.44 : 0.3, 15, "Putting Dominion in");
  await at.run("Putting Dominion in", at.nodeProgram, [join(at.ours, "rsps", "install.mjs"), at.game], { cwd: at.game, say(text) {
    if (text.includes("Downloading cache")) tell(0.62, 90, "Getting the game's own files. This is the big one");
    else if (text.includes("Extracting cache")) tell(0.68, 20, "Unpacking the game's files");
    else if (/^\s*maps: /m.test(text)) tell(0.78, 40, "Building the dungeons");
  } });
  writeFileSync(at.note, `${BASE}\n${want}\n`);
  return false;
}
