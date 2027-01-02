import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { BASE, BRANCH, putApp, REPO } from "../launcher/setup.mjs";
import { playFile } from "../play/make.mjs";

const here = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url)), read = (name) => readFileSync(here(name), "utf8");
test("the file to open starts the script that stands below it", () => {
  const file = playFile(), script = file.slice(file.lastIndexOf("#!PLAY") + 6);
  assert.equal(script.replaceAll("\r\n", "\n").trim(), read("play/play.ps1").trim());
  assert.ok(file.startsWith("@echo off\r\n") && !/[^\r]\n/.test(file));
  assert.ok(file.indexOf("exit /b\r\n") < file.lastIndexOf("#!PLAY"));
});
test("the launcher gets the base that we build on, and never lists the world or opens it to others", () => {
  assert.ok(read("README.md").includes(BASE.slice(0, 7)));
  for (const part of [REPO, BRANCH]) assert.ok(read("play/play.ps1").includes(part));
  for (const name of ["play/play.ps1", ...readdirSync(here("launcher")).filter((one) => /js$/.test(one)).map((one) => `launcher/${one}`)]) assert.doesNotMatch(read(name), /WEBRTC|0\.0\.0\.0/, name);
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
  const folder = mkdtempSync(join(tmpdir(), "stop here-")), sign = join(folder, "stop"), file = join(folder, "Server.ts.cjs");
  t.after(() => rmSync(folder, { recursive: true }));
  writeFileSync(file, 'process.on("SIGTERM", () => { console.log("saved"); process.exit(0); }); setInterval(() => {}, 1000); console.log("on");');
  const world = spawn(process.execPath, [file, "Server.ts"], { env: { ...process.env, DOMINION_STOP: sign, NODE_OPTIONS: `--require "${here("launcher/stop.cjs")}"` } });
  let said = "";
  world.stdout.on("data", (text) => { said += text; if (String(text).includes("on\n")) writeFileSync(sign, ""); });
  const code = await new Promise((done) => world.on("close", done));
  assert.deepEqual([code, said], [0, "on\nsaved\n"]);
});
test("the real website has no download", () => {
  for (const name of readdirSync(here("website/page")).filter((one) => /\.(js|html|json)$/.test(one))) assert.doesNotMatch(read(`website/page/${name}`), /data-play|DominionPS\.(bat|zip)|\/play\//, name);
});
