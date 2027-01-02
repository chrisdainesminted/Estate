import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { backup, backups, daily } from "../host/dominion.mjs";
import { openDoor } from "../launcher/door.mjs";
import { addressOf, Friends, idAt, makeLink, readLink, TAIL, withLink } from "../launcher/friends.mjs";
import { Funnel } from "../launcher/funnel.mjs";
import { Server } from "../launcher/join.mjs";

const here = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url)), on = (server) => new Promise((done) => server.listen(0, "127.0.0.1", () => done(server.address().port)));
function home(t) { const folder = mkdtempSync(join(tmpdir(), "door-")); t.after(() => rmSync(folder, { recursive: true, force: true })); return folder; }
/** The door with three made-up services behind it. */
async function behind(t) {
  const folder = home(t), friends = new Friends(join(folder, "friends.json")), seen = [], setup = join(folder, "setup.exe");
  writeFileSync(setup, "MZsetup");
  const back = (name) => createServer((asked, answer) => { seen.push({ name, url: asked.url, headers: asked.headers }); answer.end(name); });
  const page = back("page"), game = back("game"), site = back("site");
  game.on("upgrade", (asked, socket) => { seen.push({ name: "line", headers: asked.headers }); socket.on("error", () => {}); socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n"); socket.on("data", (data) => socket.write(`back:${data}`)); });
  const ports = { page: await on(page), game: await on(game), site: await on(site) }, door = openDoor({ friends, host: () => "pc.tail1.ts.net", setup, port: 0, ...ports, log() {} });
  await new Promise((done) => door.server.once("listening", done));
  t.after(() => { door.close(); for (const one of [page, game, site]) { one.close(); one.closeAllConnections(); } });
  const port = door.server.address().port;
  const ask = (path, cookie, { method = "GET", ...headers } = {}) => new Promise((done) => { const asked = request({ host: "127.0.0.1", port, agent: false, path, method, headers: { ...(cookie && { cookie }), ...headers } }, (said) => { const parts = []; said.on("data", (part) => parts.push(part)).on("end", () => done({ code: said.statusCode, headers: said.headers, body: Buffer.concat(parts).toString("latin1") })); }); asked.on("error", (error) => done({ gone: error.code })).end(); });
  const line = (cookie) => new Promise((done) => { const asked = request({ host: "127.0.0.1", port, agent: false, path: "/", headers: { ...(cookie && { cookie }), connection: "Upgrade", upgrade: "websocket" } }); asked.on("upgrade", (_, socket) => done(socket)).on("response", () => done(null)).on("error", () => done(null)).end(); });
  const enter = async () => JSON.parse((await ask("/door/join", "", { method: "POST", "x-dominion-link": friends.link() })).body).secret;
  return { ask, line, seen, friends, door, enter, folder };
}
test("who has no link gets nothing: not the game, not the website, not the setup", async (t) => {
  const { ask, line, seen, friends, enter } = await behind(t), secret = await enter(), link = friends.link();
  for (const cookie of ["", `dominion=${"x".repeat(32)}`, `dominion=${link}`, `visit=${secret}`, `visit=${"x".repeat(32)}`, `dominion=${secret}0`]) {
    for (const path of ["/", "/download", "/caches/caches.json", "/api/world-info", "/api/now", "/regions", "/door/me", `/join/${"x".repeat(32)}`]) assert.equal((await ask(path, cookie)).code, 404, `${cookie} ${path}`);
    assert.equal(await line(cookie), null);
  }
  for (const wrong of [undefined, "x".repeat(32), secret, link.slice(1)]) assert.equal((await ask("/door/join", "", { method: "POST", ...(wrong && { "x-dominion-link": wrong }) })).code, 404);
  assert.equal(seen.length, 0);
  assert.equal(friends.read().friends.length, 1);
});
test("the link leads to the website, and its download knows the way in", async (t) => {
  const { ask, line, seen, friends } = await behind(t), link = friends.link(), first = await ask(`/join/${link}`);
  assert.equal(first.code, 302);
  assert.match(first.headers["set-cookie"][0], /HttpOnly; Secure; SameSite=Lax/);
  const cookie = first.headers["set-cookie"][0].split(";")[0];
  assert.equal((await ask("/", cookie, { "x-forwarded-for": "1.2.3.4", "tailscale-user-login": "me" })).body, "site");
  assert.equal(seen[0].headers["x-dominion-visit"], "1");
  for (const name of ["cookie", "x-forwarded-for", "tailscale-user-login"]) assert.equal(seen[0].headers[name], undefined);
  const { body, headers } = await ask("/download", cookie);
  assert.match(headers["content-disposition"], /DominionSetup\.exe/);
  assert.ok(body.startsWith("MZsetup") && body.length === 7 + TAIL);
  assert.deepEqual(readLink(body.slice(-TAIL).replace("DPSJOIN ", "")), { host: "pc.tail1.ts.net", secret: link });
  // The website is all a browser gets: the game is for the launcher.
  assert.equal(await line(cookie), null);
  assert.equal((await ask("/api/signup", cookie, { method: "POST" })).code, 404);
  friends.newLink();
  assert.equal((await ask("/", cookie)).code, 404);
});
test("each PC has a secret and an address of its own, and one that's removed is out at once and can't walk in again", async (t) => {
  const { ask, line, seen, friends, door, enter } = await behind(t), old = friends.link(), [ann, bob] = [await enter(), await enter()].map((secret) => `dominion=${secret}`);
  assert.ok(ann !== bob && !readFileSync(friends.file, "utf8").includes(ann.slice(9)));
  assert.equal((await ask("/static/a.js", ann, { "x-real-ip": "1.2.3.4" })).body, "page");
  for (const path of ["/api/world-info", "/regions/12.pack"]) assert.equal((await ask(path, bob)).body, "game", path);
  assert.deepEqual(seen.map(({ headers }) => headers["x-real-ip"]), ["10.66.0.1", "10.66.0.2", "10.66.0.2"]);
  assert.deepEqual(JSON.parse((await ask("/door/me", ann)).body), { awake: true });
  assert.deepEqual(JSON.parse((await ask("/door/join", ann, { method: "POST" })).body), { known: true });
  const [a, b] = [await line(ann), await line(bob)], said = new Promise((done) => b.once("data", done));
  assert.deepEqual([...door.playing()], [1, 2]);
  const ended = new Promise((done) => a.once("close", done));
  assert.equal(friends.remove(1), true);
  await ended;
  b.write("hello");
  assert.equal(String(await said), "back:hello");
  assert.equal((await ask("/", ann)).code, 404);
  assert.equal((await ask("/", bob)).body, "page");
  assert.notEqual(friends.link(), old);
  assert.equal((await ask("/door/join", "", { method: "POST", "x-dominion-link": old })).code, 404);
  // A number is never given twice, or a ban would meet somebody new.
  await enter();
  assert.deepEqual(friends.read().friends.map(({ id }) => id), [2, 3]);
  b.destroy();
});
test("the link lets only so many in within an hour", async (t) => {
  const { ask, friends } = await behind(t), codes = [];
  for (let i = 0; i < 42; i++) codes.push((await ask("/door/join", "", { method: "POST", "x-dominion-link": friends.link() })).code);
  assert.deepEqual([codes.filter((code) => code === 200).length, codes.at(-1)], [40, 429]);
});
test("the list knows who plays on which PC, and links and addresses are read strictly", (t) => {
  const friends = new Friends(join(home(t), "friends.json"));
  friends.add();
  for (const name of ["ann", "ann", "bob"]) friends.named(1, name);
  assert.deepEqual(friends.read().friends[0].names, ["bob", "ann"]);
  assert.equal(friends.named(9, "x"), false);
  for (const id of [1, 255, 256, 5000]) assert.equal(idAt(addressOf(id)), id);
  for (const other of ["127.0.0.1", "10.66.1", undefined]) assert.equal(idAt(other), undefined);
  const secret = "B-_9".repeat(8);
  assert.deepEqual(readLink(` ${makeLink("a.ts.net", secret)}\n`), { host: "a.ts.net", secret });
  for (const wrong of ["", undefined, makeLink("a.b@evil", secret), makeLink("a.b/c", secret), makeLink("a.b", "x"), `http://a.b/join/${secret}`]) { assert.equal(readLink(wrong), undefined); assert.throws(() => withLink(Buffer.alloc(0), wrong)); }
});
test("a friend's launcher uses the setup's link once, keeps its own secret, and says plainly what's wrong", async (t) => {
  const { ask, friends, folder, door } = await behind(t), at = join(folder, "pc");
  mkdirSync(at);
  let jar = {};
  const part = { setPermissionRequestHandler() {}, clearStorageData: async () => { jar = {}; }, cookies: { set: async ({ name, value }) => { jar[name] = value; } },
    fetch: async (url, { method, headers } = {}) => { const { code, body, gone } = await ask(new URL(url).pathname, Object.entries(jar).map((one) => one.join("=")).join("; "), { method, ...headers }); if (gone) throw new Error(gone); return { status: code, ok: code === 200, json: async () => JSON.parse(body) }; } };
  const server = new Server(at, { session: { fromPartition: () => part } }), invite = () => writeFileSync(join(at, "invite.txt"), makeLink("pc.tail1.ts.net", friends.link()).padEnd(400));
  await assert.rejects(server.ask(), /Open the link/);
  invite();
  await server.ask();
  assert.ok(!existsSync(join(at, "invite.txt")) && server.url === "https://pc.tail1.ts.net");
  await server.ask(); invite(); await server.ask();
  assert.equal(friends.read().friends.length, 1);
  friends.remove(1); door.look();
  await assert.rejects(server.ask(), /newest link/);
  invite(); await server.ask();
  assert.deepEqual(friends.read().friends.map(({ id }) => id), [2]);
  door.close();
  await assert.rejects(server.ask(), /off right now/);
});
test("Tailscale: what's missing is said, its page opens once, and another use of the address is left alone", async (t) => {
  const folder = home(t), program = join(folder, "tailscale"), file = join(folder, "state.json"), put = (state) => writeFileSync(file, JSON.stringify(state)), got = () => JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(program, `#!${process.execPath}
const fs=require("fs"),s=JSON.parse(fs.readFileSync(${JSON.stringify(file)})),a=process.argv.slice(2).join(" "),H="pc.tail1.ts.net:443";
if(a==="status --json")console.log(JSON.stringify({BackendState:s.state,Self:{DNSName:"pc.tail1.ts.net."}}));
else if(a==="funnel status --json")console.log(JSON.stringify(s.config));
else if(a==="funnel --https=443 off"){s.config={};fs.writeFileSync(${JSON.stringify(file)},JSON.stringify(s));}
else if(a.startsWith("funnel --bg --yes --https=443 ")){if(s.ask)console.log("\\nFunnel is not enabled.\\nTo enable, visit:\\n\\n         https://login.tailscale.com/f/funnel?node=abc\\n");if(s.ask==="stop")process.exit(0);s.config={TCP:{443:{HTTPS:true}},Web:{[H]:{Handlers:{"/":{Proxy:process.argv.at(-1)}}}},AllowFunnel:{[H]:true}};fs.writeFileSync(${JSON.stringify(file)},JSON.stringify(s));}
else process.exit(1);`);
  chmodSync(program, 0o755);
  const funnel = new Funnel({ port: 8433, log() {}, program }), pages = [], page = (url) => pages.push(url);
  await assert.rejects(new Funnel({ port: 1, log() {}, program: join(folder, "none") }).open(page), { need: "install" });
  put({ state: "NeedsLogin", config: {} });
  await assert.rejects(funnel.open(page), { need: "sign" });
  put({ state: "Running", ask: "stop", config: {} });
  await assert.rejects(funnel.open(page), { need: "yes" });
  put({ state: "Running", ask: "wait", config: {} });
  assert.equal(await funnel.open(page), "pc.tail1.ts.net");
  assert.deepEqual(pages, Array(2).fill("https://login.tailscale.com/f/funnel?node=abc"));
  assert.equal(await funnel.open(), "pc.tail1.ts.net");
  await funnel.close();
  assert.deepEqual(got().config, {});
  const other = { TCP: { 443: { HTTPS: true } }, Web: { "pc.tail1.ts.net:443": { Handlers: { "/": { Proxy: "http://127.0.0.1:5000" } } } } };
  put({ state: "Running", config: other });
  await assert.rejects(funnel.open(page), /something else/);
  await funnel.close();
  assert.deepEqual(got().config, other);
});
test("a copy of the players is whole, comes once a day, and old ones go", (t) => {
  const folder = home(t), saves = join(folder, "tsps/server/data/saves"), day = (n, hour = 0) => new Date(Date.UTC(2027, 0, n, hour));
  assert.equal(daily(folder), undefined);
  mkdirSync(saves, { recursive: true });
  writeFileSync(join(saves, "Bans.txt"), "x");
  const book = new DatabaseSync(join(saves, "players.sqlite"));
  book.exec("PRAGMA journal_mode=WAL; CREATE TABLE player_saves(username TEXT); INSERT INTO player_saves VALUES('tester')");
  for (let n = 1; n <= 16; n++) assert.ok(daily(folder, day(n, 5)));
  assert.equal(daily(folder, day(16, 9)), undefined);
  assert.ok(backup(folder, day(16, 9)));
  book.close();
  assert.equal(backups(folder).length, 14);
  const out = join(folder, "out"); mkdirSync(out);
  execFileSync("tar", ["-xzf", join(folder, "backups", backups(folder)[0]), "-C", out]);
  assert.equal(new DatabaseSync(join(out, "players.sqlite")).prepare("SELECT username FROM player_saves").get().username, "tester");
  assert.equal(readFileSync(join(out, "Bans.txt"), "utf8"), "x");
});
test("nothing but Tailscale leads in from outside", () => {
  const text = readFileSync(here("host/install.sh"), "utf8"), world = readFileSync(here("launcher/world.mjs"), "utf8"), door = readFileSync(here("launcher/door.mjs"), "utf8");
  for (const line of text.split("\n").filter((one) => /^Environment=.*HOST=/.test(one))) assert.match(line, /HOST=127\.0\.0\.1/);
  assert.doesNotMatch(text, /iptables|--dport/);
  assert.match(world, /HERE = "127\.0\.0\.1"/);
  assert.match(door, /server\.listen\(port, BACK,/);
  for (const name of ["install.sh", "dominion.sh"]) assert.equal(spawnSync("bash", ["-n", here(`host/${name}`)]).status, 0, name);
});
