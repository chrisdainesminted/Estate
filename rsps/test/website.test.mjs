import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const require = createRequire(import.meta.url);
// In the game all of our folders lie side by side, without the `server` they have here.
const Module = require("node:module"), usual = Module._load;
Module._load = function load(name, ...rest) {
  if (name.endsWith("interface/data/kill-log.json")) return { boss: { rows: [{ name: "Zulrah", varp: "zulrah" }] } };
  const [, folder, file] = name.match(/^\.\.\/(icons|relics|modes|worldboss|prestige|upgrade|dungeoneering|home|teleports|completionist)\/([^/]+)$/) ?? [];
  return usual.call(this, folder ? new URL(`../${folder}/server/${file}`, import.meta.url).pathname : name, ...rest);
};
const Boards = require("../website/server/Boards.Website.js"), Book = require("../website/server/Book.Website.js"), Http = require("../website/server/Http.Website.js");
const Moments = require("../website/server/Moments.Website.js"), Signup = require("../website/server/Signup.Website.js"), { limit } = require("../website/server/Limits.Website.js");

const SKILLS = ["Attack", "Cooking"];
const folderFor = (t) => { const folder = mkdtempSync(join(tmpdir(), "website-")); t.after(() => rmSync(folder, { recursive: true, force: true })); return folder; };
/** A save, with only what the website reads. */
const save = (levels, { counts = {}, done = [], ...more } = {}, attributes = {}) => ({ skills: { maxLevel: levels, experience: levels.map((level) => level * level + 0.9) }, attributes: { "modes2010:rate": "hard", "relics2010:progress": { counts, done }, ...attributes }, ...more });

test("a save becomes what everybody may see, and nothing else of it", () => {
  const one = Boards.playerOf("ash", { ...save([99, 60], { displayName: "Ash", counts: { boss: 7, "boss name=Zulrah": 4, "boss name=Tombs of Amascut: Expert Mode": 3 } }, { "ironman:mode": "ironman", "account-summary:play-time": 7_300_000, "worldboss2010:kills": 2 }), passwordHashWithSalt: "secret", hostAddress: "10.0.0.1" });
  assert.deepEqual([one.name, one.mode, one.rate, one.total, one.hours, one.kills, one.raids, one.worldKills], ["Ash", "ironman", "hard", 159, 2, 7, 3, 2]);
  assert.deepEqual(one.bosses, { Zulrah: 4, "Tombs of Amascut: Expert Mode": 3 });
  assert.doesNotMatch(JSON.stringify(one), /secret|10\.0\.0\.1/);
});

test("staff, and accounts that never started, are in no list", () => {
  assert.equal(Boards.playerOf("boss", save([99, 99], { rights: { id: 4 } })), null);
  assert.equal(Boards.playerOf("new", save([1, 1], { unmade: true })), null);
  assert.equal(Boards.playerOf("new", save([1, 1], {}, { "modes2010:rate": undefined })), null);
});

test("the lists sort by what was asked, with the second number between equals, 25 to a page", () => {
  const all = [["ash", [99, 1], { boss: 5, "boss name=Zulrah": 5 }], ["pell", [50, 50], { boss: 9, "boss name=Theatre of Blood": 9 }], ["kes", [10, 90], {}]].map(([name, levels, counts]) => Boards.playerOf(name, save(levels, { counts })));
  const names = (question) => Boards.board(all, question, SKILLS).rows.map(({ name }) => name);
  assert.deepEqual(names({ side: "skill" }), ["ash", "kes", "pell"]);
  assert.deepEqual(names({ side: "skill", by: "Cooking" }), ["kes", "pell", "ash"]);
  assert.deepEqual(names({ side: "boss" }), ["pell", "ash"]);
  assert.deepEqual(names({ side: "boss", by: "raids" }), ["pell"]);
  assert.deepEqual(names({ side: "boss", by: "Zulrah" }), ["ash"]);
  assert.deepEqual(names({ side: "boss", by: "constructor" }), []);
  assert.deepEqual(names({ side: "skill", rate: "easy" }), []);
  const many = Array.from({ length: 60 }, (_, i) => Boards.playerOf(`p${i}`, save([99 - i, 1])));
  const last = Boards.board(many, { side: "skill", page: "99" }, SKILLS);
  assert.deepEqual([last.page, last.rows.length, last.rows[0].rank, last.all], [2, 10, 51, 60]);
  assert.equal(Boards.board(many, { side: "skill", page: "-4" }, SKILLS).page, 0);
  assert.equal(Boards.ranks(many, many[3], SKILLS).total, 4);
});

const FORM = { name: "Wren Hollow", password: "longenough", again: "longenough", mode: "ironman", rate: "hard" };
test("sign-up says what is wrong, by the field it is in", () => {
  assert.equal(Signup.wrong(FORM), null);
  for (const [change, field] of [[{ name: "" }, "name"], [{ name: "thirteenchars" }, "name"], [{ name: "a:b" }, "name"], [{ name: "two  spaces" }, "name"], [{ name: "Mod Ash" }, "name"], [{ name: "Seren" }, "name"], [{ name: 5 }, "name"],
    [{ password: "short" }, "password"], [{ password: "x".repeat(65) }, "password"], [{ password: "wren hollow" }, "password"], [{ again: "different" }, "again"], [{ mode: "admin" }, "mode"], [{ rate: "300" }, "rate"]]) assert.equal(Signup.wrong({ ...FORM, ...change })?.field, field, JSON.stringify(change));
  assert.equal(Signup.wrong({ ...FORM, name: "Modern Man" }), null);
});

/** Just as much of the game as signing up touches. */
function game() {
  const saved = new Map(), store = { exists: (name) => saved.has(name.toLowerCase()), heldFromLogin: () => false, encryptPassword: async (word) => `hash of ${word.length}`, saveOffline: (name, what) => saved.set(name.toLowerCase(), what), noteOfflineWrite() {}, writeDone: async () => {} };
  class Player { setUsername(name) { this.name = name; } setLongUsername() {} setPasswordHashWithSalt(hash) { this.hash = hash; } }
  const core = {
    Player, BotPlayerSession: class {}, Misc: { formatNameForProtocol: (name) => name.toLowerCase().replace(/ /g, "_"), formatDisplayName: (name) => name.trim(), stringToLongBigInt: () => 0n },
    Accounts: { accountOf: () => undefined, isDeleted: (name) => name === "Gone" }, DisplayNames: { ownerOf: () => undefined, key: (name) => name.toLowerCase(), shownByAnother: (name) => name === "Renamed" },
    World: { getPlayerByName: () => undefined, getAddPlayerQueue: () => [] }, GameConstants: { PLAYER_PERSISTENCE: store, DEFAULT_LOCATION: { clone: () => ({}) } },
    PlayerSave: { fromPlayer: ({ name, hash }) => ({ name, hash, unmake() { this.unmade = true; } }) },
  };
  return { core, saved };
}
test("an account needs the invite code, is made once, and keeps only a hash", async (t) => {
  const { core, saved } = game(), book = Book.open(join(folderFor(t), "website.json")), { signUp, taken } = Signup.make(core, book, (name) => name === "Banned"), code = book.code().toLowerCase().replace("-", " ");
  assert.equal((await signUp({ ...FORM, code: "nope" }, "a")).status, 403);
  assert.equal(saved.size, 0);
  // Twice at the same moment: only one gets it.
  const both = await Promise.all([signUp({ ...FORM, code }, "a"), signUp({ ...FORM, code }, "a")]);
  assert.deepEqual(both.map(({ status }) => status).sort(), [201, 409]);
  assert.deepEqual([saved.get("wren hollow").unmade, saved.get("wren hollow").hash], [true, "hash of 10"]);
  assert.deepEqual(book.chosen("wren hollow"), { mode: "ironman", rate: "hard" });
  for (const name of ["Wren Hollow", "Gone", "Renamed", "Banned"]) assert.match(taken(name), /already/, name);
  assert.equal(taken("Somebody"), null);
  for (let i = 0; i < 9; i++) await signUp({ ...FORM, code: "nope" }, "a");
  assert.equal((await signUp({ ...FORM, name: "Other", code }, "a")).status, 429);
  assert.equal((await signUp({ ...FORM, name: "Other", code }, "b")).status, 201);
  for (let i = 0; i < 4; i++) assert.equal((await signUp({ ...FORM, name: `Other ${i}`, code }, "b")).status, 201);
  assert.equal((await signUp({ ...FORM, name: "Too many", code }, "b")).status, 429);
});

test("while accounts are shut nobody can sign up, whatever is sent", async () => {
  let made = 0;
  const signUp = async () => { made++; return { status: 201 }; };
  assert.equal((await Signup.gate(false, signUp)(FORM, "a")).status, 403);
  assert.equal(made, 0);
  assert.equal((await Signup.gate(true, signUp)(FORM, "a")).status, 201);
});

test("a limit forgets after a while, and counts each address alone", () => {
  const two = limit(2, 100);
  two.count("a", 0); two.count("a", 50);
  assert.deepEqual([two.full("a", 60), two.full("b", 60), two.full("a", 120)], [true, false, false]);
});

test("an administrator can change the invite code and the Discord link by typing", (t) => {
  const book = Book.open(join(folderFor(t), "website.json")), said = [], player = { sendMessage: (text) => said.push(text) };
  const { invite, discord } = require("../website/server/Commands.Website.js").make(() => book), code = book.code();
  // The way the game gives it: every word, the command's own name first.
  const type = (run, line) => run({ player, raw: line, base: line.split(" ")[0], parts: line.split(" ") });
  type(discord, "discord");
  type(discord, "discord nonsense");
  assert.equal(book.discord(), null);
  type(discord, "discord https://discord.gg/AbC");
  type(discord, "discord");
  assert.equal(book.discord(), "https://discord.gg/AbC");
  assert.match(said[0], /no Discord link yet/);
  assert.match(said[1], /isn't a Discord invite/);
  assert.equal(said[3], "https://discord.gg/AbC");
  type(invite, "invite");
  assert.ok(said[4].includes(code) && book.code() === code);
  type(invite, "invite new");
  assert.ok(book.code() !== code && said[5].includes(book.code()));
});

test("what the website remembers is still there after a restart", (t) => {
  const file = join(folderFor(t), "website.json"), book = Book.open(file), code = book.code();
  assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(book.setDiscord("https://evil.example/discord.gg/abc"), false);
  assert.equal(book.setDiscord("https://discord.gg/abc"), true);
  book.choose("ash", { mode: "none", rate: "easy" });
  for (let i = 0; i < 50; i++) book.add({ at: i });
  const again = Book.open(file);
  assert.deepEqual([again.code(), again.discord(), again.chosen("ash"), again.moments().length, again.moments()[0].at], [code, "https://discord.gg/abc", { mode: "none", rate: "easy" }, 40, 49]);
  // A name that every object has of itself isn't a choice somebody made.
  assert.equal(again.chosen("constructor"), null);
  again.forget("ash");
  assert.equal(Book.open(file).chosen("ash"), null);
  assert.notEqual(again.renew(), code);
});

async function opened(t) {
  const folder = folderFor(t), page = join(folder, "page"), sent = [];
  mkdirSync(join(page, "f"), { recursive: true });
  writeFileSync(join(page, "index.html"), "<p>home"); writeFileSync(join(page, "f/a.js"), "1"); writeFileSync(join(folder, "secret.json"), "secret");
  const site = Http.make({ folder: page, pages: (at) => at === "/" || at === "/news", leave: (at) => (at === "/discord" ? "https://discord.gg/abc" : null), ask: { now: () => ({ online: 1 }), none: () => undefined }, take: { signup: (form, address) => { sent.push([form, address]); return { status: 201, name: form.name }; } } });
  await new Promise((done) => site.server.listen(0, "127.0.0.1", done));
  t.after(() => site.close());
  const port = site.server.address().port;
  /** As plain as it gets: the address goes out just as it is written here. */
  const get = (path, { method = "GET", headers = {}, body } = {}) => new Promise((resolve, reject) => {
    const asked = request({ host: "127.0.0.1", port, path, method, headers: { connection: "close", ...headers } }, (answer) => { const parts = []; answer.on("data", (part) => { parts.push(part); }); answer.on("end", () => resolve({ status: answer.statusCode, headers: answer.headers, text: Buffer.concat(parts).toString() })); });
    asked.on("error", reject);
    asked.end(body);
  });
  return { site, get, sent, port };
}
test("the web server hands out its own pages and nothing around them", async (t) => {
  const { get } = await opened(t);
  assert.deepEqual([(await get("/")).status, (await get("/news")).text, (await get("/f/a.js")).text], [200, "<p>home", "1"]);
  for (const path of ["/../secret.json", "/%2e%2e/secret.json", "/f/../../secret.json", "/..%2fsecret.json", "/nothing"]) { const said = await get(path); assert.equal(said.status, 404, path); assert.doesNotMatch(said.text, /secret/); }
  assert.deepEqual([(await get("/%")).status, (await get("//")).status, (await get("/", { method: "DELETE" })).status], [400, 400, 405]);
  const first = await get("/");
  assert.match(first.headers["content-security-policy"], /default-src 'self'/);
  assert.equal((await get("/", { headers: { "if-none-match": first.headers.etag } })).status, 304);
  assert.deepEqual([(await get("/discord")).status, (await get("/discord")).headers.location], [302, "https://discord.gg/abc"]);
  assert.deepEqual([(await get("/api/now")).text, (await get("/api/none")).status, (await get("/api/constructor")).status], ['{"online":1}', 404, 404]);
});
test("only the website's own pages can send something, and not much of it", async (t) => {
  const { get, sent, port } = await opened(t), json = { "content-type": "application/json" }, body = '{"name":"Ash"}';
  const post = (headers, what = body, path = "/api/signup") => get(path, { method: "POST", headers, body: what }).then(({ status }) => status);
  assert.deepEqual([await post({}), await post({ ...json, origin: "http://evil.example" }), await post({ ...json, origin: "null" }), await post(json, "{"), await post(json, body, "/api/constructor")], [403, 403, 403, 400, 404]);
  assert.equal(sent.length, 0);
  assert.equal(await post({ ...json, origin: `http://127.0.0.1:${port}` }), 201);
  assert.deepEqual(sent, [[{ name: "Ash" }, "127.0.0.1"]]);
  assert.equal(await post(json, JSON.stringify({ name: "x".repeat(5000) })), 413);
});
test("what happens in the game reaches the open pages at once", async (t) => {
  const { site, port } = await opened(t);
  const heard = await new Promise((resolve, reject) => {
    const asked = request({ host: "127.0.0.1", port, path: "/api/live" }, (answer) => { let all = ""; answer.on("data", (part) => { all += part; if (all.includes("moment")) { asked.destroy(); resolve(all); } else site.tell("moment", { name: "Ash" }); }); answer.on("error", () => {}); });
    asked.on("error", reject);
    asked.end();
  });
  assert.match(heard, /event: moment\ndata: \{"name":"Ash"\}\n\n/);
});

test("only the big things are told, and of nobody who isn't shown", async () => {
  const heard = {}, events = new Map(), told = [], skills = SKILLS.map((name) => ({ getName: () => name })), player = (name, levels, counts = {}) => ({ name, levels, counts, getSkillManager() { return { getMaxLevel: (skill) => this.levels[skills.indexOf(skill)] }; }, getAttribute() { return { counts: this.counts }; } });
  Moments.register({ core: { Skill: { values: () => skills } }, onPlayerLogin: (run) => { heard.login = run; }, onPlayerLevelUp: (run) => { heard.level = run; }, onCustomEvent: (name, run) => events.set(name, run) }, { shown: ({ name }) => name !== "staff", tell: ({ name }, side, text) => told.push([name, side, text]) });
  const ash = player("ash", [98, 98]), staff = player("staff", [98, 98]);
  for (const one of [ash, staff]) { heard.login({ player: one }); one.levels = [99, 98]; heard.level({ player: one }); }
  ash.levels = [99, 99]; heard.level({ player: ash }); heard.level({ player: ash });
  events.get("prestige2010:done")({ player: ash, rank: 1 });
  for (const times of [1, 2, 100]) { ash.counts["boss name=Zulrah"] = times; events.get("prestige2010:killed")({ player: ash, boss: "Zulrah" }); await null; }
  events.get("relics2010:finished")({ player: ash, done: [{ name: "Small", points: 5, group: "Skilling" }, { name: "Large", points: 50, group: "Bosses" }] });
  assert.deepEqual(told, [["ash", "skill", "reached 99 Attack"], ["ash", "skill", "reached 99 in every skill"], ["ash", "skill", "prestiged for the first time"], ["ash", "boss", "beat Zulrah for the first time"], ["ash", "boss", "beat Zulrah 100 times"], ["ash", "boss", "finished the achievement Large"]]);
});

test("the pages say whose game it is, and load nothing from anywhere else", () => {
  const read = (file) => readFileSync(new URL(`../website/page/${file}`, import.meta.url), "utf8"), files = ["index.html", "site.css", "site.js", "guides.js", "split.js", "hero.js"].map(read);
  assert.match(files[0], /fan project. It isn.t made or approved by Jagex/);
  for (const one of files) assert.doesNotMatch(one.replace(/http:\/\/www\.w3\.org\S*/g, ""), /(?:src|href|url|import|fetch)\s*[=(]?\s*["'(]*https?:/);
});

test("the guide to the wheel knows which things stop at III, and what they take", () => {
  const { upgrade } = require("../website/server/Facts.Website.js").make({ Skill: { values: () => [] } });
  assert.equal(upgrade.groups.length, upgrade.tries.length);
  assert.deepEqual(upgrade.tries.map(({ melee }) => melee.length), [3, 5, 5, 5, 5, 5]);
  assert.deepEqual(upgrade.tries[0].melee.map(({ chance, costs: [tokens] }) => [chance, tokens.need]), [[90, 10], [75, 20], [60, 30]]);
});
