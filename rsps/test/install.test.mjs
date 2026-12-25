// node --test rsps/test/install.test.mjs
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { install } from "../install.mjs";
import look from "../look/look.js";

const PLUGINS = "client/runelite/client/plugins/index.ts";

function fakeTsps(t) {
  const dir = mkdtempSync(join(tmpdir(), "tsps-"));
  t.after(() => rmSync(dir, { recursive: true }));
  mkdirSync(join(dir, "client/public"), { recursive: true });
  mkdirSync(join(dir, "server/data/definitions"), { recursive: true });
  mkdirSync(join(dir, "client/runelite/client/plugins"), { recursive: true });
  writeFileSync(join(dir, PLUGINS), "export const CORE_PLUGINS: ReadonlyArray<PluginClass> = [\n    ConfigPlugin,\n];\n");
  writeFileSync(join(dir, "client/public/index.html"), "<html><head></head><body></body></html>");
  return dir;
}
const read = (dir, file) => readFileSync(join(dir, file), "utf8");

test("puts the settings and look in place, and running it twice changes nothing", (t) => {
  const dir = fakeTsps(t);
  install(dir);
  const files = ["client/public/index.html", "client/public/look.js", "server/data/definitions/world.local.json", ".env", PLUGINS];
  const first = files.map((file) => read(dir, file));
  assert.equal(first[0].split("look.js").length, 2);
  assert.equal(JSON.parse(first[2]).plugins.TutorialIsland, false);
  assert.match(first[4], /^import \{ Frame2010Plugin \}/);
  assert.match(first[4], /= \[\n    Frame2010Plugin,\n    ConfigPlugin,\n\];/);
  assert.match(read(dir, "client/game/plugins/frame2010/Frame2010Plugin.ts"), /class Frame2010Plugin/);
  assert.match(read(dir, "server/plugins/imported/Frame2010.plugin.js"), /name: "Frame2010"/);
  assert.match(first[3], /^HOST=127\.0\.0\.1$/m);
  assert.match(first[3], /^WEBSOCKET_BIND_HOST=127\.0\.0\.1$/m);
  install(dir);
  assert.deepEqual(files.map((file) => read(dir, file)), first);
});

test("keeps other settings already made on the computer", (t) => {
  const dir = fakeTsps(t);
  const world = "server/data/definitions/world.local.json";
  writeFileSync(join(dir, world), JSON.stringify({ name: "My world", gameframe: "modern-fixed", plugins: { Other: false } }));
  writeFileSync(join(dir, ".env"), "PORT=4000\n");
  install(dir);
  const merged = JSON.parse(read(dir, world));
  assert.equal(merged.name, "My world");
  assert.equal(merged.gameframe, "modern-fixed");
  assert.deepEqual(merged.plugins, { Other: false, TutorialIsland: false });
  assert.equal(read(dir, ".env"), "PORT=4000\n");
});

test("takes back the 317 frame an earlier version of this forced on", (t) => {
  const dir = fakeTsps(t);
  const world = "server/data/definitions/world.local.json";
  writeFileSync(join(dir, world), JSON.stringify({ gameframe: "317-resizable" }));
  install(dir);
  assert.equal("gameframe" in JSON.parse(read(dir, world)), false);
});

test("says so when TSPS's plugin list is no longer where it was", (t) => {
  const dir = fakeTsps(t);
  writeFileSync(join(dir, PLUGINS), "export const PLUGINS = [];");
  assert.throws(() => install(dir), /2010 frame can't be added/);
});

test("refuses a folder that is not TSPS", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "not-tsps-"));
  t.after(() => rmSync(dir, { recursive: true }));
  assert.throws(() => install(dir), /not a TSPS folder/);
});

test("the look never overrides a player's own choice", () => {
  const saved = new Map([["rl.config.hd.shadowMode", "OFF"], ["rl.config.pluginHub.hdplugin", "false"]]);
  look.apply({ getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) });
  assert.equal(saved.get("rl.config.hd.shadowMode"), "OFF");
  assert.equal(saved.get("rl.config.pluginHub.hdplugin"), "false");
  assert.equal(saved.get("rl.config.hd.seasonalTheme"), "SUMMER");
  assert.equal(JSON.parse(saved.get("osrs.sidebar.v1")).collapsed, true);
});
