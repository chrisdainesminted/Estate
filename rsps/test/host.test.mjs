import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { get } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { openDoor } from "../host/door.mjs";
import { backup, keyFor, PAGE } from "../host/dominion.mjs";
import { addKey, readKeys, removeKey } from "../host/keys.mjs";
import { makeKey, readKey } from "../launcher/key.mjs";

const here = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url)), on = (server) => new Promise((done) => server.listen(0, "127.0.0.1", () => done(server.address().port)));
function home(t) {
  const folder = mkdtempSync(join(tmpdir(), "door-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  execFileSync("openssl", ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-days", "2", "-subj", "/CN=server", "-keyout", join(folder, "key.pem"), "-out", join(folder, "cert.pem")], { stdio: "ignore" });
  writeFileSync(join(folder, "address.txt"), "203.0.113.9\n");
  return folder;
}
async function behind(t, folder) {
  const seen = [], back = (name) => createServer((asked, answer) => { seen.push({ name, url: asked.url, headers: asked.headers }); answer.setHeader("x-is", name); answer.end(name); });
  const page = back("page"), game = back("game");
  game.on("upgrade", (asked, socket) => { seen.push({ name: "line", headers: asked.headers }); socket.on("error", () => {}); socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n"); socket.on("data", (data) => socket.write(`back:${data}`)); });
  const ports = { page: await on(page), game: await on(game) }, door = openDoor({ home: folder, port: 0, ...ports, log() {} });
  await new Promise((done) => door.once("listening", done));
  t.after(() => { for (const one of [door, page, game]) { one.close(); one.closeAllConnections(); } });
  const port = door.address().port, options = (cookie, headers) => ({ host: "127.0.0.1", port, rejectUnauthorized: false, agent: false, headers: { ...(cookie && { cookie: `dominion=${cookie}` }), ...headers } });
  const ask = (path, cookie, { method = "GET", ...headers } = {}) => new Promise((done) => { const asked = get({ ...options(cookie, headers), path, method }, (said) => { const parts = []; said.on("data", (part) => parts.push(part)).on("end", () => done({ code: said.statusCode, headers: said.headers, body: Buffer.concat(parts).toString() })); }); asked.on("error", (error) => done({ gone: error.code })); });
  const line = (cookie) => new Promise((done) => { const asked = get({ ...options(cookie, { connection: "Upgrade", upgrade: "websocket" }), path: "/" }); asked.on("upgrade", (_, socket) => done(socket)).on("response", () => done(null)).on("error", () => done(null)); });
  return { ask, line, seen };
}
test("a key goes through a message and comes out whole, and half a key doesn't", () => {
  const key = { host: "203.0.113.9", print: "a".repeat(43), secret: "B-_9".repeat(8) }, said = makeKey(key);
  assert.deepEqual(readKey(`  ${said.slice(0, 50)}\n ${said.slice(50)} `), key);
  for (const wrong of [said.slice(0, -1), said.slice(4), "", undefined, `${said}x`, makeKey({ ...key, host: "a.b/c@evil" })]) assert.equal(readKey(wrong), undefined);
});
test("without a key nobody gets an answer, not even a no", async (t) => {
  const folder = home(t), { secret } = addKey(join(folder, "keys.json"), "Bob"), { ask, line, seen } = await behind(t, folder);
  for (const wrong of [undefined, "x".repeat(32), secret.slice(1), `${secret}0`]) {
    for (const path of ["/", "/caches/caches.json", "/api/world-info", "/door/me", "/door/backup"]) assert.equal((await ask(path, wrong)).gone, "ECONNRESET", path);
    assert.equal(await line(wrong), null);
  }
  assert.equal((await ask("/", secret, { method: "POST" })).gone, "ECONNRESET");
  assert.equal(seen.length, 0);
});
test("with a key the page, the game's lists and the line to the world work, and the world learns the true address", async (t) => {
  const folder = home(t), { secret } = addKey(join(folder, "keys.json"), "Bob"), { ask, line, seen } = await behind(t, folder);
  assert.equal((await ask("/static/a.js?b=1", secret, { "x-real-ip": "1.2.3.4", "x-forwarded-for": "1.2.3.4" })).body, "page");
  for (const path of ["/api/world-info", "/regions", "/regions/12.pack"]) assert.equal((await ask(path, secret)).body, "game", path);
  assert.deepEqual(JSON.parse((await ask("/door/me", secret)).body), { name: "Bob", owner: false, awake: true });
  const socket = await line(secret), said = new Promise((done) => socket.once("data", done));
  socket.write("hello");
  assert.equal(String(await said), "back:hello");
  for (const { headers } of seen.filter((one) => one.headers)) { assert.equal(headers["x-real-ip"], "127.0.0.1"); assert.equal(headers["x-forwarded-for"], undefined); assert.equal(headers.cookie, undefined); }
  // Taken away while playing: the line ends by itself.
  const ended = new Promise((done) => socket.once("close", done));
  assert.equal(removeKey(join(folder, "keys.json"), "bob"), true);
  await ended;
  assert.equal((await ask("/", secret)).gone, "ECONNRESET");
});
test("keys: one each, kept only as a print, and a new one ends the old", (t) => {
  const folder = home(t), file = join(folder, "keys.json"), first = readKey(keyFor(folder, "Ann Lee").key), second = keyFor(folder, "ann lee", true);
  assert.equal(first.host, "203.0.113.9");
  assert.equal(second.replaced, true);
  assert.ok(readKeys(file).length === 1 && readKeys(file)[0].owner);
  for (const { secret } of [first, readKey(second.key)]) assert.ok(!readFileSync(file, "utf8").includes(secret));
  assert.equal(removeKey(file, "nobody"), false);
  for (const wrong of ["", "a/b", "x".repeat(25), "$(reboot)"]) assert.throws(() => keyFor(folder, wrong));
});
test("a copy of the players is whole, old copies go, and only the owner can fetch it", async (t) => {
  const folder = home(t), saves = join(folder, "tsps/server/data/saves");
  assert.equal(backup(folder), undefined);
  mkdirSync(saves, { recursive: true });
  writeFileSync(join(saves, "Bans.txt"), "x");
  const book = new DatabaseSync(join(saves, "players.sqlite"));
  book.exec("PRAGMA journal_mode=WAL; CREATE TABLE player_saves(username TEXT); INSERT INTO player_saves VALUES('tester')");
  for (let day = 1; day <= 16; day++) backup(folder, new Date(Date.UTC(2027, 0, day)));
  book.close();
  const friend = addKey(join(folder, "keys.json"), "Bob").secret, owner = addKey(join(folder, "keys.json"), "Me", true).secret, { ask } = await behind(t, folder);
  assert.equal((await ask("/door/backup", friend)).code, 404);
  const said = await ask("/door/backup", owner);
  assert.equal(said.headers["x-name"], "players-2027-01-16-00-00-00.tar.gz");
  const out = join(folder, "out"); mkdirSync(out);
  assert.equal(execFileSync("ls", [join(folder, "backups")]).toString().trim().split("\n").length, 14);
  execFileSync("tar", ["-xzf", join(folder, "backups", said.headers["x-name"]), "-C", out]);
  assert.equal(new DatabaseSync(join(out, "players.sqlite")).prepare("SELECT username FROM player_saves").get().username, "tester");
  assert.equal(readFileSync(join(out, "Bans.txt"), "utf8"), "x");
});
test("only the door listens to the outside", () => {
  const text = readFileSync(here("host/install.sh"), "utf8");
  for (const line of text.split("\n").filter((one) => /HOST=(?!.*DOMINION)/.test(one) && one.startsWith("Environment"))) assert.match(line, /HOST=127\.0\.0\.1/);
  assert.deepEqual([...text.matchAll(/--dport (\d+)/g)].map(([, port]) => port), ["443", "443"]);
  assert.match(text, /\.\/dist\/Server\.js 1\n/);
  assert.ok(Object.values(PAGE).every((value) => !/:\d/.test(value.replace("wss://", ""))));
  for (const name of ["install.sh", "dominion.sh"]) assert.equal(spawnSync("bash", ["-n", here(`host/${name}`)]).status, 0, name);
});
