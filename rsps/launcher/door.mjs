/**
 * The only way in from outside. It listens to this computer alone; Tailscale Funnel brings the visitors to it (funnel.mjs).
 * Who opens the link sees the website with the download. A launcher that knows the link gets a secret of its own, and with that the game. Everybody else gets "nothing here".
 */
import { readFileSync, statSync } from "node:fs";
import { createServer, request } from "node:http";
import { connect } from "node:net";
import { addressOf, makeLink, withLink } from "./friends.mjs";

const BACK = "127.0.0.1", HOUR = 3_600_000, JOINS = 40, cookie = (asked, name) => new RegExp(`(?:^|;\\s*)${name}=([\\w-]{32})(?:;|$)`).exec(asked.headers.cookie ?? "")?.[1];
const isGame = (url) => /^\/(api\/|regions(\/|$|\?))/.test(url);
const NOTHING = '<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Nothing here</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#080305;color:#f6e9dc;font:20px system-ui"><p style="max-width:22em;padding:24px;text-align:center">This link doesn\'t work. Ask your friend for the newest one.</p>';
/** `friends` is the list (friends.mjs), `host` says our public address, `setup` is the file of the setup. `page`, `game` and `site` are the ports behind the door. */
export function openDoor({ friends, host, setup, port = 8433, page = 3000, game = 43594, site = 8080, log = console.log, changed = () => {} }) {
  const open = new Set();
  let stamp = "", known = [], joins = [];
  // Who is taken off the list is out at once, also while playing.
  const look = () => {
    let now = "none";
    try { const { mtimeMs, size, ino } = statSync(friends.file); now = `${mtimeMs} ${size} ${ino}`; } catch { /* nobody yet */ }
    if (now === stamp) return;
    try { known = friends.read().friends; stamp = now; } catch (error) { return log(`[door] the list can't be read: ${error.message}`); }
    for (const one of open) if (!known.some(({ id }) => id === one.id)) one.end();
  };
  look();
  const timer = setInterval(look, 1000), who = (asked) => friends.whose(cookie(asked, "dominion"), known);
  // What is passed on about a visitor is only what this door says.
  const pass = (asked, more) => ({ ...Object.fromEntries(Object.entries(asked.headers).filter(([name]) => !/^(cookie|forwarded|x-real-ip|x-forwarded-.*|x-dominion-.*|tailscale-.*)$/.test(name))), ...more });
  const awake = () => new Promise((done) => { const line = connect(game, BACK, () => { line.destroy(); done(true); }); line.on("error", () => done(false)).setTimeout(3000, () => { line.destroy(); done(false); }); });
  const json = (answer, code, said) => answer.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(said));
  const nothing = (answer) => answer.writeHead(404, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(NOTHING);
  function bring(asked, answer, to, more) {
    const on = request({ host: BACK, port: to, path: asked.url, method: asked.method, headers: pass(asked, more) }, (said) => { answer.writeHead(said.statusCode, said.headers); said.on("error", () => answer.destroy()).pipe(answer); });
    on.on("error", () => (answer.headersSent ? answer.destroy() : answer.writeHead(502).end()));
    answer.on("close", () => on.destroy());
    on.end();
  }
  function join(asked, answer, friend) {
    if (friend) return json(answer, 200, { known: true });
    const now = Date.now();
    if (!friends.opens(asked.headers["x-dominion-link"])) return nothing(answer);
    joins = joins.filter((at) => now - at < HOUR);
    const secret = joins.length < JOINS ? friends.add() : undefined;
    if (!secret) return json(answer, 429, {});
    joins.push(now);
    look();
    log("[door] a new PC came in with the link");
    changed();
    return json(answer, 200, { secret });
  }
  const server = createServer({ headersTimeout: 10_000, requestTimeout: 30_000, maxHeaderSize: 16_384 }, async (asked, answer) => {
    answer.setHeader("x-robots-tag", "noindex");
    const friend = who(asked), { url, method } = asked;
    if (method === "POST" && url === "/door/join") return join(asked, answer, friend);
    if (!["GET", "HEAD"].includes(method)) return nothing(answer);
    if (friend) {
      if (url === "/door/me") return json(answer, 200, { awake: await awake() });
      return url.startsWith("/door/") ? nothing(answer) : bring(asked, answer, isGame(url) ? game : page, { "x-real-ip": addressOf(friend.id) });
    }
    const [, link] = /^\/join\/([\w-]{32})\/?$/.exec(url) ?? [], visit = cookie(asked, "visit");
    if (link && friends.opens(link)) return answer.writeHead(302, { location: "/", "cache-control": "no-store", "referrer-policy": "no-referrer", "set-cookie": `visit=${link}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax` }).end();
    if (link || url.startsWith("/door/") || !friends.opens(visit)) return nothing(answer);
    if (url === "/download") {
      let file;
      try { file = withLink(readFileSync(setup), makeLink(host(), visit)); } catch (error) { log(`[door] no setup to give: ${error.message}`); return answer.writeHead(503).end(); }
      return answer.writeHead(200, { "content-type": "application/octet-stream", "content-disposition": 'attachment; filename="DominionSetup.exe"', "content-length": file.length, "cache-control": "no-store" }).end(method === "HEAD" ? undefined : file);
    }
    return bring(asked, answer, site, { "x-dominion-visit": "1" });
  });
  server.on("upgrade", (asked, socket, early) => {
    const friend = who(asked);
    socket.on("error", () => socket.destroy());
    if (!friend) return socket.destroy();
    const on = request({ host: BACK, port: game, path: asked.url, headers: pass(asked, { "x-real-ip": addressOf(friend.id) }) });
    on.on("error", () => socket.destroy()).on("response", () => socket.destroy()).on("upgrade", (said, back, first) => {
      const one = { id: friend.id, end: () => { socket.destroy(); back.destroy(); } };
      socket.write(`HTTP/1.1 101 Switching Protocols\r\n${Object.entries(said.headers).map(([name, value]) => `${name}: ${value}\r\n`).join("")}\r\n`);
      if (first.length) socket.write(first);
      if (early.length) back.write(early);
      socket.setNoDelay(true); back.setNoDelay(true); socket.setTimeout(0); socket.setKeepAlive(true, 30_000);
      open.add(one);
      changed();
      back.on("error", one.end).on("close", one.end);
      socket.on("close", () => { if (open.delete(one)) changed(); back.destroy(); });
      // They may have been taken off the list while the line was being made.
      if (!known.some(({ id }) => id === friend.id)) return one.end();
      socket.pipe(back).pipe(socket);
    });
    on.end();
  });
  server.on("clientError", (_, socket) => socket.destroy()).on("close", () => clearInterval(timer));
  server.maxConnections = 2000;
  server.listen(port, BACK, () => log(`[door] open on ${server.address().port}`));
  return { server, look, playing: () => new Set([...open].map(({ id }) => id)), close: () => { clearInterval(timer); for (const one of open) one.end(); server.close(); server.closeAllConnections(); } };
}
