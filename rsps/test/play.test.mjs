import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { keyOf, ONLY } from "../launcher/console.mjs";
import { BASE, BRANCH, putApp, REPO } from "../launcher/setup.mjs";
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
  assert.match(read("launcher/launcher.mjs"), /console: \(\) => state\.kind === "ready" && !server\.on/);
});
