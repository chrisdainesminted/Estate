/** The only way in from outside. Whoever has no key gets no answer at all; the game, its page and its files stand behind it and listen to this computer only. */
import { createReadStream, readdirSync, readFileSync, statSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:https";
import { connect } from "node:net";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readKeys, whose } from "./keys.mjs";

const BACK = "127.0.0.1", secretIn = (asked) => /(?:^|;\s*)dominion=([\w-]{32})(?:;|$)/.exec(asked.headers.cookie ?? "")?.[1];
const isGame = (url) => /^\/(api\/|regions(\/|$|\?))/.test(url);
/** `home` holds cert.pem, key.pem, keys.json and backups/. `page` and `game` are the ports behind the door. */
export function openDoor({ home, port = 443, page = 3000, game = 43594, log = console.log }) {
  const file = join(home, "keys.json"), open = new Set();
  let stamp = "", keys = [];
  // A key that is taken away counts at once, also for who is playing with it.
  const look = () => {
    let now = "none";
    try { const { mtimeMs, size, ino } = statSync(file); now = `${mtimeMs} ${size} ${ino}`; } catch { /* no keys yet */ }
    if (now === stamp) return;
    try { keys = readKeys(file); stamp = now; } catch (error) { return log(`[door] the keys can't be read: ${error.message}`); }
    for (const one of open) if (!keys.some(({ hash }) => hash === one.hash)) one.end();
  };
  look();
  const timer = setInterval(look, 1000), who = (asked) => whose(keys, secretIn(asked));
  // What the game believes about where a player comes from is only what this door says.
  const pass = (asked) => { const { cookie, "x-forwarded-for": a, "x-real-ip": b, forwarded, ...rest } = asked.headers; return { ...rest, "x-real-ip": (asked.socket.remoteAddress ?? "").replace(/^::ffff:/, "") }; };
  const awake = () => new Promise((done) => { const line = connect(game, BACK, () => { line.destroy(); done(true); }); line.on("error", () => done(false)).setTimeout(3000, () => { line.destroy(); done(false); }); });
  const server = createServer({ cert: readFileSync(join(home, "cert.pem")), key: readFileSync(join(home, "key.pem")), minVersion: "TLSv1.2", handshakeTimeout: 10_000, headersTimeout: 10_000, requestTimeout: 30_000, maxHeaderSize: 16_384 }, async (asked, answer) => {
    const friend = who(asked);
    if (!friend || !["GET", "HEAD"].includes(asked.method)) return asked.socket.destroy();
    if (asked.url === "/door/me") { answer.setHeader("content-type", "application/json"); answer.setHeader("cache-control", "no-store"); return answer.end(JSON.stringify({ name: friend.name, owner: friend.owner, awake: await awake() })); }
    if (asked.url.startsWith("/door/")) {
      const newest = asked.url === "/door/backup" && friend.owner ? backups(home)[0] : undefined;
      if (!newest) return answer.writeHead(404).end();
      answer.writeHead(200, { "content-type": "application/gzip", "content-length": statSync(join(home, "backups", newest)).size, "x-name": newest, "cache-control": "no-store" });
      return createReadStream(join(home, "backups", newest)).on("error", () => answer.destroy()).pipe(answer);
    }
    const on = request({ host: BACK, port: isGame(asked.url) ? game : page, path: asked.url, method: asked.method, headers: pass(asked) }, (said) => { answer.writeHead(said.statusCode, said.headers); said.on("error", () => answer.destroy()).pipe(answer); });
    on.on("error", () => (answer.headersSent ? answer.destroy() : answer.writeHead(502).end()));
    answer.on("close", () => on.destroy());
    on.end();
  });
  server.on("upgrade", (asked, socket, early) => {
    const friend = who(asked);
    socket.on("error", () => socket.destroy());
    if (!friend) return socket.destroy();
    const on = request({ host: BACK, port: game, path: asked.url, headers: pass(asked) });
    on.on("error", () => socket.destroy()).on("response", () => socket.destroy()).on("upgrade", (said, back, first) => {
      const one = { hash: friend.hash, end: () => { socket.destroy(); back.destroy(); } };
      socket.write(`HTTP/1.1 101 Switching Protocols\r\n${Object.entries(said.headers).map(([name, value]) => `${name}: ${value}\r\n`).join("")}\r\n`);
      if (first.length) socket.write(first);
      if (early.length) back.write(early);
      socket.setNoDelay(true); back.setNoDelay(true); socket.setTimeout(0); socket.setKeepAlive(true, 30_000);
      open.add(one);
      log(`[door] ${friend.name} is in`);
      back.on("error", one.end).on("close", one.end);
      socket.on("close", () => { if (open.delete(one)) log(`[door] ${friend.name} is out`); back.destroy(); });
      // The key may have been taken away while the line was being made.
      if (!keys.some(({ hash }) => hash === friend.hash)) return one.end();
      socket.pipe(back).pipe(socket);
    });
    on.end();
  });
  server.on("tlsClientError", (_, socket) => socket.destroy()).on("clientError", (_, socket) => socket.destroy()).on("close", () => clearInterval(timer));
  server.maxConnections = 2000;
  server.listen(port, () => log(`[door] open on ${server.address().port}`));
  return server;
}
export const backups = (home) => { try { return readdirSync(join(home, "backups")).filter((name) => /^players-[\d-]+\.tar\.gz$/.test(name)).sort().reverse(); } catch { return []; } };
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) openDoor({ home: process.env.DOMINION_HOME ?? "/opt/dominion" });
