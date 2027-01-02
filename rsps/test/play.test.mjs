import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { keyOf, ONLY } from "../launcher/console.mjs";
import { BASE, BRANCH, putApp, REPO } from "../launcher/setup.mjs";
import { endOurs, ENDS } from "../launcher/world.mjs";
import { PIECES, pieces, SIZE, SUM } from "../setup/make.mjs";

const here = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url)), read = (name) => readFileSync(here(name), "utf8");
test("the setup fetches every byte of Electron once, and checks it", () => {
  const all = pieces(), text = read("setup/setup.nsi");
  assert.equal(all.length, PIECES);
  all.reduce((next, [from, to, done]) => { assert.ok(from === next && to >= from && done < 100); return to + 1; }, 0);
  assert.equal(all.at(-1)[1], SIZE - 1);
  assert.ok(text.includes("-ne $\\'${SUM}$\\'") && /^[0-9a-f]{64}$/.test(SUM));
  assert.match(text, /RequestExecutionLevel user/);
});
test("removing it never touches the players made on this PC", () => {
  const gone = read("setup/setup.nsi").split("Section Uninstall")[1];
  assert.doesNotMatch(gone, /(RMDir \/r|Delete) "\$INSTDIR(\\(tsps|backups)[^"]*)?"/);
});
test("the launcher gets the base that we build on, and never lists the world or opens it to others", () => {
  assert.ok(read("README.md").includes(BASE.slice(0, 7)));
  for (const part of [REPO, BRANCH]) assert.ok(read("host/install.sh").includes(part));
  for (const name of ["setup/setup.nsi", "host/install.sh", ...readdirSync(here("launcher")).filter((one) => /js$/.test(one)).map((one) => `launcher/${one}`)]) assert.doesNotMatch(read(name), /WEBRTC|0\.0\.0\.0/, name);
});
test("the launcher is copied whole, and says when something in it is new", (t) => {
  const app = mkdtempSync(join(tmpdir(), "launcher-")), repo = fileURLToPath(new URL("../..", import.meta.url));
  t.after(() => rmSync(app, { recursive: true }));
  assert.equal(putApp(repo, app), true);
  assert.equal(putApp(repo, app), false);
  for (const name of readdirSync(here("launcher"))) assert.ok(readdirSync(app).includes(name), name);
  for (const [, name] of read("launcher/index.html").matchAll(/(?:url\(|src=")([\w.-]+)/g)) assert.ok(readdirSync(app).includes(name), name);
  const news = JSON.parse(readFileSync(join(app, "news.json"), "utf8"));
  assert.ok(news.length === 3 && news.every(({ title, line }) => title && line));
  writeFileSync(join(app, "main.mjs"), "old");
  assert.equal(putApp(repo, app), true);
});
test("the world saves and stops when the launcher leaves its sign", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "stop here-")), sign = join(folder, "stop"), file = join(folder, "Server.js");
  t.after(() => rmSync(folder, { recursive: true }));
  writeFileSync(file, 'process.on("SIGTERM", () => { console.log("saved"); process.exit(0); }); setInterval(() => {}, 1000); console.log("on");');
  const world = spawn(process.execPath, [file, "1"], { env: { ...process.env, DOMINION_STOP: sign, NODE_OPTIONS: `--require "${here("launcher/stop.cjs")}"` } });
  let said = "";
  world.stdout.on("data", (text) => { said += text; if (String(text).includes("on\n")) writeFileSync(sign, ""); });
  const code = await new Promise((done) => world.on("close", done));
  assert.deepEqual([code, said], [0, "on\nsaved\n"]);
});
test("the launcher can do all its window asks, and no more", () => {
  const [, list] = /NAMES = \[([^\]]+)\]/.exec(read("launcher/preload.cjs")), names = JSON.parse(`[${list}]`), page = read("launcher/index.html"), main = read("launcher/launcher.mjs");
  const [, actions] = /const actions = \{([\s\S]*?)\};\n/.exec(main);
  for (const [, name] of page.matchAll(/data-do="([\w-]+)"/g)) assert.ok(names.includes(name), name);
  for (const name of names) assert.match(actions, new RegExp(`(^|[\\s"])${name}("?:|,)`), name);
});
test("a launcher from before can still bring itself up to date", () => {
  // The files it copies, whatever else there is now.
  const old = ["main.mjs", "setup.mjs", "world.mjs", "stop.cjs", "key.mjs", "join.mjs", "preload.cjs", "index.html", "icon.ico", "package.json"], first = read("launcher/main.mjs");
  for (const name of old) assert.ok(readdirSync(here("launcher")).includes(name), name);
  for (const [, name] of first.matchAll(/^import .* from "\.\/([\w.]+)"/gm)) assert.ok(old.includes(name), name);
  for (const name of readdirSync(here("launcher")).filter((one) => /js$/.test(one) && !old.includes(one))) assert.ok(first.includes(`"${name}"`), name);
});

test("the console shows players only, and its button is on the launcher", () => {
  const game = mkdtempSync(join(tmpdir(), "dominion-"));
  mkdirSync(join(game, "server/data/definitions"), { recursive: true });
  writeFileSync(join(game, "server/data/definitions/world-admin.token"), "a-key\n");
  assert.equal(keyOf(game), "a-key");
  rmSync(game, { recursive: true });
  for (const part of ["#sidebar", "#server-power", "#server-restart"]) assert.ok(ONLY.includes(part), part);
  assert.match(read("launcher/index.html"), /data-do="console" data-in="ready"/);
  assert.match(read("launcher/preload.cjs"), /"console"/);
  assert.match(read("launcher/launcher.mjs"), /const manage = \(\) => state\.kind === "ready" && !server\.on[^]*key\.key === "F10" && !server\.on\) \{ manage\(\)/);
});

test("the console lists what is ready to go out, and every update says what it does", async (t) => {
  const { putApp, unseen } = await import("../launcher/setup.mjs"), list = JSON.parse(read("launcher/updates.json"));
  assert.deepEqual(list.map(({ id }) => id), list.map((_, i) => list.length - i), "newest first, each with the next number");
  for (const { title, date, lines } of list) { assert.ok(title && lines.length && lines.every(Boolean), title); assert.match(date, /^\d{4}-\d\d-\d\d$/); }
  assert.deepEqual(unseen(list, list.slice(2)), list.slice(0, 2));
  assert.deepEqual(unseen(list, list), []);
  // A new list alone is no reason for the launcher to start again.
  const app = mkdtempSync(join(tmpdir(), "dominion-"));
  t.after(() => rmSync(app, { recursive: true }));
  assert.equal(putApp(here(".."), app), true);
  assert.equal(putApp(here(".."), app), false);
  writeFileSync(join(app, "updates.json"), "[]");
  assert.equal(putApp(here(".."), app), false);
  assert.deepEqual(JSON.parse(readFileSync(join(app, "updates.json"), "utf8")), list);
  // The launcher's own window counts them too, on the Console button.
  assert.match(read("launcher/index.html"), /data-do="console"[^>]*>Console<i hidden>[^]*launcher\.onCount/);
  assert.match(read("launcher/preload.cjs"), /onCount: follow\("count"\)/);
  assert.match(read("launcher/launcher.mjs"), /ipcMain\.handle\("count"/);
  assert.match(read("launcher/launcher.mjs"), /ipcMain\.on\("update", \(\) => shut\(true\)\)[^]*shut: \(\) => shut\(\)/);
});

test("a server from before that doesn't listen is ended, and only our own", { skip: process.platform !== "linux" }, async (t) => {
  const game = realpathSync(mkdtempSync(join(tmpdir(), "dominion-"))), file = join(game, "deaf.mjs");
  writeFileSync(file, 'process.on("SIGTERM", () => {}); setInterval(() => {}, 1000); console.log("on");');
  const [ours, other] = [game, tmpdir()].map((cwd) => spawn(process.execPath, [file], { cwd }));
  t.after(() => { other.kill("SIGKILL"); rmSync(game, { recursive: true }); });
  await Promise.all([ours, other].map((one) => new Promise((done) => one.stdout.once("data", done))));
  const gone = new Promise((done) => ours.on("close", done));
  endOurs({ game });
  await gone;
  assert.equal(other.exitCode ?? other.signalCode, null);
  assert.match(ENDS, /Path\.StartsWith\(\$env:DOMINION_NODE/);
});
test("a friend's launcher waits for a server that is off, and has an end for one that's gone for good", () => {
  const page = read("launcher/index.html"), main = read("launcher/launcher.mjs");
  assert.match(main, /error\.off\) \{ show\(\{ kind: "waiting"/);
  assert.match(page, /off: "Start", waiting: "Waiting"/);
  assert.match(page, /data-do="shut" data-in="ready"/);
});

test("what is new waits until its owner asks, but a game that isn't whole is always finished", async (t) => {
  const home = mkdtempSync(join(tmpdir(), "dominion-")), note = join(home, "installed.txt"), mine = "a".repeat(40), { BASE, update } = await import("../launcher/setup.mjs"), was = process.env.DOMINION_VERSION;
  process.env.DOMINION_VERSION = "b".repeat(40);
  t.after(() => { if (was === undefined) delete process.env.DOMINION_VERSION; else process.env.DOMINION_VERSION = was; rmSync(home, { recursive: true }); });
  // It gets no further than the download, which is all this asks.
  const got = [], at = { home, note, node: home, ours: join(home, "ours"), app: join(home, "app"), game: join(home, "tsps"), fetch: async (url) => { got.push(url); throw new Error("no internet"); } }, go = (...asked) => update(at, () => {}, ...asked);
  writeFileSync(join(home, "ready.txt"), "");
  writeFileSync(note, `${BASE}\n${mine}\n`);
  assert.equal(await go(), false);
  assert.deepEqual(got, []);
  await assert.rejects(go(true), /no internet/);
  assert.ok(got[0].endsWith("b".repeat(40)));
  assert.equal(readFileSync(note, "utf8"), `${BASE}\n${mine}\n`, "a download that fails leaves the game as it was");
  for (const text of [`${BASE}\n\n`, `another\n${mine}\n`]) { writeFileSync(note, text); await assert.rejects(go(), /no internet/); }
  rmSync(note);
  await assert.rejects(go(), /no internet/);
  const main = read("launcher/launcher.mjs");
  assert.match(main, /const get = asked \|\| broken;[^]*update\(at, tell, get\)[^]*broken = true;/);
  assert.match(main, /if \(updating\) \{[^}]*return ready\(true\); \}/);
});

test("an update puts back only what isn't as it came, and builds only what changed", async (t) => {
  const { execFileSync } = await import("node:child_process"), { oursOf, pageOf, putBack, worldOf } = await import("../launcher/setup.mjs");
  const dir = mkdtempSync(join(tmpdir(), "dominion-")), from = join(dir, "base-1"), game = join(dir, "game"), pack = join(dir, "base.tar.gz"), long = `client/${"long-name/".repeat(14)}a.ts`;
  t.after(() => rmSync(dir, { recursive: true }));
  const put = (root, name, text) => { mkdirSync(join(root, name, ".."), { recursive: true }); writeFileSync(join(root, name), text); }, get = (name) => readFileSync(join(game, name), "utf8");
  const files = { "client/a.ts": "one", "server/src/b.ts": "two", "server/plugins/c.js": "three", [long]: "four", "client/empty.ts": "" };
  for (const [name, text] of Object.entries(files)) put(from, name, text);
  execFileSync("tar", ["-czf", pack, "--format=pax", "--mtime=2026-01-01", "-C", dir, "base-1"]);
  assert.equal(await putBack(pack, game), 5);
  for (const [name, text] of Object.entries(files)) assert.equal(get(name), text);
  assert.equal(await putBack(pack, game), 0);
  const [page, world] = [pageOf(game), worldOf(game)];
  put(game, "client/a.ts", "ONE");
  put(game, "server/data/saves/players.sqlite", "players");
  rmSync(join(game, "server/plugins/c.js"));
  assert.notEqual(pageOf(game), page);
  assert.equal(worldOf(game), world);
  assert.equal(await putBack(pack, game), 2);
  assert.equal(pageOf(game), page);
  assert.equal(get("server/data/saves/players.sqlite"), "players");
  put(game, "server/src/b.ts", "TWO");
  assert.notEqual(worldOf(game), world);
  assert.equal(pageOf(game), page);
  put(dir, "rsps/modes/x.js", "1");
  const ours = oursOf(dir);
  put(dir, "rsps/launcher/y.js", "1");
  assert.equal(oursOf(dir), ours);
  put(dir, "rsps/modes/x.js", "2");
  assert.notEqual(oursOf(dir), ours);
});
