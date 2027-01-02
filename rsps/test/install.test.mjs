// node --test rsps/test/install.test.mjs
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { SURFACE_EDITS } from "../home/surfaces.mjs";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { ADDON_EDITS, SHADOW_EDITS, BAR_EDITS, LOST_EDITS, PAGE_EDITS, EFFECT_EDITS, SHOP_EDITS, SKY_EDITS, SUN_EDITS, GROUND_EDITS, SMOOTH_EDITS, POSE_EDITS, install, KEEP_EDITS, LOOK_EDITS, TITLE_EDITS } from "../install.mjs";
import { addItems } from "../prestige/items.mjs";
import { UPGRADE_EDITS } from "../upgrade/edits.mjs";
import { STORE_EDITS } from "../stores/edits.mjs";
import { RELIC_EDITS } from "../relics/edits.mjs";
import { ICON_EDITS } from "../icons/edits.mjs";
import { NAME_EDITS } from "../names/edits.mjs";
import { COMPLETIONIST_EDITS } from "../completionist/edits.mjs";
import { CONTRACT_EDITS } from "../contracts/edits.mjs";
import { RAID_EDITS } from "../raids/edits.mjs";
import { ROOM_EDITS } from "../dungeoneering/edits.mjs";
import { STAFF_EDITS } from "../staff/edits.mjs";
import { addShots } from "../prestige/shots.mjs";
import look from "../look/look.js";
import loading from "../title/loading.js";
import { createRequire, stripTypeScriptTypes } from "node:module";
import skills from "../skills/Skills2010.plugin.js";

const PLUGINS = "client/runelite/client/plugins/index.ts";
const SKILL = "server/src/main/typescript/elvarg/game/model/Skill.ts";
/** The TSPS code the installer changes, cut down to the lines it looks for. */
const CODE = {
  [PLUGINS]: "export const CORE_PLUGINS: ReadonlyArray<PluginClass> = [\n    ConfigPlugin,\n];\n",
  [SKILL]: `export class Skill {
    public static HUNTER = new Skill(8267, 18829, 21);
    // No legacy level-up chatbox or skills tab button; client stat 23 as in OSRS.
    public static SAILING = new Skill(-1, -1, 23);
    private static readonly VALUES: Skill[] = [
        Skill.HUNTER,
        Skill.SAILING,
    ];
    private static readonly NAMES: readonly string[] = [
        "Hunter",
        "Sailing",
    ];
}
`,
  "server/data/definitions/custom-items.json": '[\n  {\n    "id": 50000\n  },\n  {"id": 50001, "objType": {"name": "Horn"}}\n]\n',
  "server/data/definitions/custom-definitions.json": '{\n  "version": 1,\n  "rows": [],\n  "assets": [{ "kind": "graphic", "id": 50000, "name": "theirs" }]\n}\n',
  "server/plugins/quests/Quests.plugin.js": "    for (const quest of QUESTS) {\n      require(`./quests/${quest}.Quest`)(questApi);\n    }\n",
  "server/src/main/typescript/elvarg/net/packet/PacketSender.ts": `    this.player.getSession().sendClientPacket(encodeSkillsSnapshot(
      Skill.values().map((skill) => this.skillView(skill)),
      manager.getTotalLevel(),
      manager.getCombatLevel()
    ));
    return this;
`,
  "server/plugins/interface/SkillLevelUp.plugin.js": "const SKILL_LAYERS = [6,\n  14, 47, 36, 28, 4, 51, 45, 19, 43, 9, 32, 57];\nconst JINGLES = {\n  Hunter: [49, 50], Sailing: [831, 832],\n};\n",
  "client/config/clientEnv.ts": `        name: read(process.env.REACT_APP_DEFAULT_SERVER_NAME) ?? "Local Development",\n${PAGE_EDITS[0][1][0][0]}`,
  "client/game/login/renderer/constants.ts": `export const FALLBACK_SERVERS: ServerListEntry[] = [\n    {\n        name: "Local Development",\n    },\n];\n`,
  ...[...LOST_EDITS, ...SHADOW_EDITS, ...ADDON_EDITS, ...BAR_EDITS, ...LOOK_EDITS, ...KEEP_EDITS, ...EFFECT_EDITS, ...SKY_EDITS, ...SURFACE_EDITS, ...SUN_EDITS, ...GROUND_EDITS, ...SMOOTH_EDITS, ...POSE_EDITS, ...SHOP_EDITS, ...TITLE_EDITS, ...RAID_EDITS, ...ROOM_EDITS, ...UPGRADE_EDITS, ...STORE_EDITS, ...RELIC_EDITS, ...ICON_EDITS, ...NAME_EDITS, ...COMPLETIONIST_EDITS, ...CONTRACT_EDITS, ...STAFF_EDITS].reduce((files, [file, edits]) => ({ ...files, [file]: `${files[file] ?? ""}${edits.map(([from]) => from).join("\n")}\n` }), {}),
};
const NAME = JSON.parse(readFileSync(new URL("../world/world.local.json", import.meta.url), "utf8")).name;

function fakeTsps(t) {
  const dir = mkdtempSync(join(tmpdir(), "tsps-"));
  t.after(() => rmSync(dir, { recursive: true }));
  mkdirSync(join(dir, "client/public"), { recursive: true });
  mkdirSync(join(dir, "server/data/definitions"), { recursive: true });
  for (const [file, code] of Object.entries(CODE)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), code);
  }
  writeFileSync(join(dir, "client/public/index.html"), "<html><head><title>RSPS.app</title></head><body></body></html>");
  writeFileSync(join(dir, "client/public/servers.json"), JSON.stringify([{ name: "Local Development", address: "localhost:43594" }, { name: "Far", address: "far.example:1" }]));
  return dir;
}
const read = (dir, file) => readFileSync(join(dir, file), "utf8");

test("puts the settings and look in place, and running it twice changes nothing", (t) => {
  const dir = fakeTsps(t);
  install(dir);
  const files = ["client/public/index.html", "client/public/look.js", "server/data/definitions/world.local.json", ".env", ...Object.keys(CODE)];
  const first = files.map((file) => read(dir, file));
  assert.equal(first[0].split("look.js").length, 2);
  assert.equal(JSON.parse(first[2]).plugins.TutorialIsland, false);
  assert.match(first[4], /^import \{ WorldBoss2010Plugin \}.*\nimport \{ Upgrade2010Plugin \}.*\nimport \{ Home2010Plugin \}.*\nimport \{ Uhd2010Plugin \}.*\nimport \{ Uhd16x2010Plugin \}.*\nimport \{ Skills2010Plugin \}.*\nimport \{ Frame2010Plugin \}/);
  assert.match(first[4], /= \[\n    WorldBoss2010Plugin,\n    Upgrade2010Plugin,\n    Home2010Plugin,\n    Uhd2010Plugin,\n    Uhd16x2010Plugin,\n    Skills2010Plugin,\n    Frame2010Plugin,\n    ConfigPlugin,\n\];/);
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
  writeFileSync(join(dir, world), JSON.stringify({ maxPlayers: 5, gameframe: "modern-fixed", plugins: { Other: false } }));
  writeFileSync(join(dir, ".env"), "PORT=4000\n");
  install(dir);
  const merged = JSON.parse(read(dir, world));
  assert.equal(merged.maxPlayers, 5);
  assert.equal(merged.gameframe, "modern-fixed");
  assert.deepEqual(merged.plugins, { Other: false, TutorialIsland: false, Sailing: false });
  assert.equal(read(dir, ".env"), "PORT=4000\n");
});

test("the login and loading screens carry the world's name, in one place to change it", (t) => {
  const dir = fakeTsps(t);
  install(dir);
  for (const file of ["login.jpg", ...loading.SCENES.map(([name]) => `${name}.jpg`), "logo.png", "text.woff2"]) assert.ok(readFileSync(join(dir, "client/public/title", file)).length > 1000, file);
  assert.match(read(dir, "client/public/index.html"), new RegExp(`<title>${NAME}</title>[^]*/loading\\.js"`));
  assert.ok(read(dir, "client/public/loading.js").includes(`const NAME = ${JSON.stringify(NAME)};`));
  assert.deepEqual(JSON.parse(read(dir, "client/public/servers.json")).map(({ name }) => name), [NAME, "Far"]);
  assert.ok(read(dir, "client/config/clientEnv.ts").includes(`?? ${JSON.stringify(NAME)},`));
  assert.ok(read(dir, "client/game/login/renderer/constants.ts").includes(`name: ${JSON.stringify(NAME)},`));
  for (const [file, edits] of TITLE_EDITS) for (const [, to] of edits) assert.ok(read(dir, file).includes(to), file);
});

test("the welcome page tells players how they play and who is on", (t) => {
  const dir = fakeTsps(t);
  install(dir);
  const { words } = createRequire(import.meta.url)(join(dir, "server/plugins/imported/title/Title.plugin.js"));
  assert.match(words("easy", "hardcore", 1).left, /Hardcore Ironman<.*Easy XP \(100 x\)/);
  assert.match(words("easy", "none", 1, 3).left, /Easy XP \(50 x\)/);
  assert.match(words("easy", "none", 1).right, />1<\/col> player</);
  assert.match(words(null, "none", 2).left, /^Choose/);
  assert.match(words(null, "none", 2).right, />2<\/col> players</);
  assert.ok(readFileSync(join(dir, "server/data/sprites/30106-welcome.png")).length > 1000);
});

test("the prestige items join the game's extra items, once however often it runs", (t) => {
  const dir = fakeTsps(t), file = "server/data/definitions/custom-items.json";
  install(dir);
  const first = read(dir, file);
  install(dir);
  assert.equal(read(dir, file), first);
  assert.deepEqual(JSON.parse(first).map(({ id }) => id), [50000, 50001, 51036, 51037, 51038, ...Array.from({ length: 10 }, (_, i) => 51026 + i), ...Array.from({ length: 16 }, (_, i) => 51040 + i), ...Array.from({ length: 4 }, (_, i) => 51070 + i), 51110, 51039, 51022, 51001, 51023, 51021, 51024, 51025, ...Array.from({ length: 7 }, (_, i) => 51056 + i), ...Array.from({ length: 9 }, (_, i) => 51012 + i), ...Array.from({ length: 9 }, (_, i) => 51003 + i)]);
  const { PETS, BOONS, SEAL, WEAPONS } = createRequire(import.meta.url)(join(dir, "server/plugins/imported/prestige/Ranks.Prestige.js"));
  const named = new Map(JSON.parse(first).map(({ id, objType }) => [id, objType?.name]));
  assert.deepEqual([...Object.values(PETS), SEAL].map(({ item }) => named.get(item)), ["Monkey (T1)", "Imp (T2)", "Gargoyle (T3)", "Royal seal"]);
  for (const { items, name } of [...BOONS, ...WEAPONS]) assert.deepEqual(Object.values(items).map((item) => named.get(item)), ["T1", "T2", "T3"].map((tier) => `${name} (${tier})`));
  for (const [file, edits] of [...LOST_EDITS, ...SHADOW_EDITS, ...ADDON_EDITS, ...BAR_EDITS, ...PAGE_EDITS, ...LOOK_EDITS, ...KEEP_EDITS, ...EFFECT_EDITS, ...SKY_EDITS, ...SURFACE_EDITS, ...SUN_EDITS, ...GROUND_EDITS, ...SMOOTH_EDITS, ...SHOP_EDITS, ...RAID_EDITS, ...ROOM_EDITS, ...UPGRADE_EDITS, ...STORE_EDITS, ...RELIC_EDITS, ...ICON_EDITS, ...NAME_EDITS, ...COMPLETIONIST_EDITS, ...CONTRACT_EDITS, ...STAFF_EDITS]) for (const [, to] of edits) assert.equal(read(dir, file).split(to).length, 2, file);
  const { BOLTS } = createRequire(import.meta.url)(join(dir, "server/plugins/imported/prestige/Weapons.Prestige.js"));
  const { assets } = JSON.parse(read(dir, "server/data/definitions/custom-definitions.json"));
  assert.deepEqual(assets.map(({ id }) => id), [50000, ...Object.values(BOLTS).flat()]);
  assert.equal(new Set(assets.slice(1).map(({ file }) => read(dir, `server/data/assets/${file}/spotanim.dat`))).size, 9);
  assert.throws(() => addShots('{"assets": [{"kind": "graphic", "id": 51001, "name": "theirs"}]}'));
  assert.throws(() => addItems('[\n  {"id": 51001, "objType": {"name": "Something else"}}\n]'));
});

test("the loading bar follows what the game says it is doing", () => {
  const { progress, lights, TIPS } = loading;
  assert.equal(progress(undefined, {}).part, null);
  assert.deepEqual(progress(-1, { downloadCurrent: 50, downloadTotal: 100, downloadLabel: "Maps" }), { part: 0.35, words: "Maps" });
  assert.equal(progress(0, { loadingPercent: 50 }, false).part, 0.5);
  assert.equal(progress(0, { loadingPercent: 0 }, true).part, 0.7);
  assert.equal(progress(10, {}), null);
  assert.equal(progress(20, {}), null);
  assert.equal(progress(25, {}).part, null);
  assert.equal(progress(30, {}), null);
  assert.ok(TIPS.length > 4);
  // The stones light up one after the other.
  assert.deepEqual([lights(0), lights(0.5), lights(1)].map((stones) => stones.reduce((sum, light) => sum + light)), [0, 6, 12]);
  assert.equal(lights(0.375)[4], 0.5);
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
  // From a start after the one that puts in `once` (test/uhd.test.mjs).
  const saved = new Map([["rl.config.hd.shadowMode", "OFF"], ["rl.config.pluginHub.hdplugin", "false"], ["dominion.uhdForEveryone", "1"]]);
  look.apply({ getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) });
  assert.equal(saved.get("rl.config.hd.shadowMode"), "OFF");
  assert.equal(saved.get("rl.config.pluginHub.hdplugin"), "false");
  assert.equal(saved.get("rl.config.hd.seasonalTheme"), "SUMMER");
  assert.equal(JSON.parse(saved.get("osrs.sidebar.v1")).collapsed, false);
});

test("Summoning and Dungeoneering join the skills and Sailing leaves", (t) => {
  const dir = fakeTsps(t);
  install(dir);
  const skill = read(dir, SKILL);
  const list = (name) => skill.split(`readonly ${name}`)[1].split("= [")[1].split("]")[0].match(/[\w.]+/g);
  assert.deepEqual(list("VALUES"), ["Skill.HUNTER", "Skill.SUMMONING", "Skill.DUNGEONEERING"]);
  // Names are found by the order the skills are made in, so both orders must match.
  assert.deepEqual([...skill.matchAll(/static (\w+) = new Skill/g)].map(([, name]) => name.toLowerCase()), list("NAMES").map((name) => name.toLowerCase()));
  assert.deepEqual(read(dir, "server/plugins/quests/Quests.plugin.js").match(/continue|Pandemonium/g), ["Pandemonium", "continue"]);
});

test("the game's tables get our skills in Sailing's place", () => {
  const order = Array.from({ length: 24 }, (_, i) => [i + 1, i]);
  const ours = skills.changed(681, order);
  assert.deepEqual(ours.slice(-3), [[23, 22], [24, skills.SUMMONING], [25, skills.DUNGEONEERING]]);
  assert.deepEqual(skills.changed(681, ours), ours);
  assert.equal(skills.changed(680, [[22, "Construction"], [23, "Sailing"]]).some(([, name]) => name === "Sailing"), false);
});

test("Slayer masters give Frost Dragons without Sailing, and Gryphons and Aquanites to nobody", () => {
  const frost = { statsAll: [{ skill: 23, level: 87 }] }, gryphons = { statsAll: [{ skill: 18, level: 51 }] }, aquanites = { statsAll: [{ skill: 18, level: 78 }, { skill: 23, level: 73 }] };
  skills.changeTasks({ taskById: new Map([[130, frost], [128, gryphons], [129, aquanites]]) });
  assert.deepEqual(frost.statsAll, []);
  assert.deepEqual(gryphons.statsAll, [{ skill: 18, level: 51 }, { skill: 23, level: Infinity }]);
  assert.deepEqual(aquanites.statsAll, [{ skill: 18, level: 78 }, { skill: 23, level: Infinity }]);
});

test("the Slayer shop sells our ten items", () => {
  const { GOODS } = skills;
  assert.deepEqual(GOODS.map(([item, price]) => [item, price]), [[21183, 30], [21177, 30], [4170, 50], [8901, 400], [4081, 150], [13116, 300], [23083, 40], [23490, 60], [989, 25], [12863, 500]]);
  for (const [, , info] of GOODS) assert.match(info, /^[A-Z].*\.$/);
});

test("the Slayer shop loses what Gryphon and Aquanite tasks needed, and opens every block slot", async () => {
  const { changeShop } = await import("../skills/shop.mjs");
  const row = (name, at) => { const data = Buffer.alloc(8); data.writeInt32BE(at[0], 0); data.writeInt32BE(at[1], 4); return Buffer.concat([Buffer.from(`\0${name}\0`), Buffer.from([6, 2, 0, 0, 1]), data, Buffer.from([255])]); };
  const GONE = [-1, -1];
  const shop = (change = {}) => new Map(Object.entries({
    5: ["Other", [1, 25]], 9417: ["Lured In", [0, 21]], 9420: ["Wings Spread", [0, 22]], 16387: ["Chance of Heavy Frost", [0, 23]],
    9418: ["Let's Stay All Aquanite", [1, 26]], 9642: ["Gryphon and on", [1, 27]], 16388: ["I see Dragons", [1, 28]], ...change,
  }).map(([id, [name, at]]) => [Number(id), row(name, at)]));
  const script = (...steps) => new Map([[0, Buffer.concat([[9, 1], ...steps, [9, 2]].map(([kind, value]) => { const data = Buffer.alloc(6); data.writeUInt16BE(kind, 0); data.writeInt32BE(value, 2); return data; }))]]);
  const run = (rows, drawn) => { const kept = {}; changeShop({ files: (index) => (index === 2 ? rows : drawn), put: (index, group, files) => { kept[`${index}:${group}`] = files; } }); return kept; };
  assert.deepEqual(run(shop(), script([25, 4538], [1, 101])), {
    "2:38": shop({ 9417: ["Lured In", GONE], 9420: ["Wings Spread", GONE], 16387: ["Chance of Heavy Frost", [0, 21]],
      9418: ["Let's Stay All Aquanite", GONE], 9642: ["Gryphon and on", GONE], 16388: ["I see Dragons", [1, 26]] }),
    "12:426": script([0, 1], [0, 300]),
  });
  assert.throws(() => run(shop({ 9642: ["Something else", [1, 27]] }), script([25, 4538], [1, 101])), /Gryphon and on/);
  assert.throws(() => run(shop(), script([25, 4538])), /quest points/);
});

test("Sailing can't be trained and always reads level 1", () => {
  const Skill = { SAILING: {}, HUNTER: {} };
  class SkillManager {}
  const names = ["getCurrentLevel", "getMaxLevel", "getRestingLevel", "getExperience", "canGainExperience", "isBoosted", "addExperience", "addExperiences",
    "updateSkill", "setLevel", "setMaxLevelCap", "setCurrentLevel", "setCurrentLevels", "setCurrentLevelCombat", "setMaxLevel", "setMaxLevels",
    "setExperience", "setExperiences", "increaseCurrentLevel", "increaseCurrentLevelMax", "decreaseCurrentLevel", "decreaseLevelMax"];
  for (const name of names) SkillManager.prototype[name] = (skill, ...rest) => [name, ...rest];
  skills.forgetSailing({ Skill, SkillManager });
  const manager = new SkillManager();
  assert.equal(manager.getMaxLevel(Skill.SAILING), 1);
  assert.equal(manager.getExperience(Skill.SAILING), 0);
  assert.equal(manager.addExperience(Skill.SAILING, 50), manager);
  assert.deepEqual(manager.addExperience(Skill.HUNTER, 50), ["addExperience", 50]);
});

test("the game's own files are fetched when they aren't there, and a failure says what to do", async (t) => {
  const { installStore } = await import("../dungeoneering/build.mjs");
  const dir = mkdtempSync(join(tmpdir(), "tsps-"));
  t.after(() => rmSync(dir, { recursive: true }));
  mkdirSync(join(dir, "server"), { recursive: true });
  writeFileSync(join(dir, "server/target.txt"), "osrs-1_2026-01-01\n");
  const asked = [];
  await assert.rejects(installStore(dir, { bzip2: null, wanted: {}, log() {}, fetchStock: (tsps) => asked.push(tsps) }), /aren't there/);
  assert.deepEqual(asked, [dir]);
});

test("an update that leaves the game's files alone still says that ours are used", async (t) => {
  const { installStore, VERSION } = await import("../dungeoneering/build.mjs");
  const dir = mkdtempSync(join(tmpdir(), "tsps-")), put = (name, text) => { mkdirSync(join(dir, name, ".."), { recursive: true }); writeFileSync(join(dir, name), text); };
  t.after(() => rmSync(dir, { recursive: true }));
  const from = "osrs-1_2026-01-01", name = `osrs-1_${new Date(Date.UTC(2010, 11, VERSION)).toISOString().slice(0, 10)}`;
  for (const one of [from, name]) put(`server/caches/${one}/info.json`, "{}");
  put("server/plugins/imported/dungeoneering/store.json", JSON.stringify({ name, from }));
  put("server/target.txt", `${from}\n`);
  assert.equal(await installStore(dir, { bzip2: null }), false);
  assert.equal(readFileSync(join(dir, "server/target.txt"), "utf8"), `${name}\n`);
});

test("the add-ons that come with the game are whole, and ask for nothing that isn't there", () => {
  const { api, plugins } = JSON.parse(readFileSync(new URL("../addons/catalogue.json", import.meta.url), "utf8"));
  assert.equal(api, 1);
  assert.deepEqual(plugins.map(({ id }) => id).sort(), ["animation-smoothing", "hd"]);
  for (const { id, sha256, deps } of plugins) {
    assert.equal(createHash("sha256").update(readFileSync(new URL(`../addons/${id}.mjs`, import.meta.url))).digest("hex"), sha256, id);
    assert.ok(!deps.some((dep) => dep.startsWith("plugin:")), id);
  }
});

test("the 2010 pictures are asked for until they are there, once for everybody", async () => {
  const code = stripTypeScriptTypes(readFileSync(new URL("../frame/pictures.ts", import.meta.url), "utf8"));
  const { pictures } = await import(`data:text/javascript,${encodeURIComponent(code)}`);
  const whole = { images: { 1: "a" }, skills: { 2: "b" } }, answers = [() => { throw new Error("off"); }, () => ({ ok: false, status: 404 }), () => ({ ok: true, json: () => ({ skills: {} }) }), () => ({ ok: true, json: () => ({ version: 4, ...whole }) })];
  const warn = console.warn, waits = [];
  console.warn = () => {};
  const first = pictures(async () => answers.shift()(), async (ms) => { waits.push(ms); });
  assert.equal(pictures(), first);
  assert.deepEqual(await first, whole);
  console.warn = warn;
  assert.deepEqual(waits, [1000, 2000, 4000]);
});

test("nobody is shut in behind a barrier at Daemonheim's hall", () => {
  const { behind } = createRequire(import.meta.url)("../dungeoneering/server/Castle.Dungeoneering.js");
  const place = (x, y) => ({ getX: () => x, getY: () => y }), barrier = { getLocation: () => place(3457, 3725), getFace: () => 3 };
  const from = (x, y) => behind({ getLocation: () => place(x, y) }, barrier);
  assert.deepEqual([from(3457, 3724), from(3459, 3722), from(3457, 3725), from(3450, 3729)], [true, true, false, false]);
});
