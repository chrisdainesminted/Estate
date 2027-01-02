/** The web server itself: it hands out the pages and answers their questions. It knows nothing about the game. */
const fs = require("fs"), http = require("http"), path = require("path"), zlib = require("zlib");
const { createHash } = require("crypto");

const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
const SQUEEZED = new Set([".html", ".css", ".js", ".json", ".svg"]);
const SAFE = {
  "Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", "Cross-Origin-Opener-Policy": "same-origin",
};
const BIGGEST = 4096, WATCHING = 200;

/** The files in `folder`, by the address they are at. */
function filesOf(folder, at = "/") {
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? filesOf(path.join(folder, entry.name), `${at}${entry.name}/`) : [[`${at}${entry.name}`, path.join(folder, entry.name)]]));
}
function read(file) {
  const kind = path.extname(file), body = fs.readFileSync(file);
  return { type: TYPES[kind] ?? "application/octet-stream", body, small: SQUEEZED.has(kind) ? zlib.gzipSync(body, { level: 9 }) : null, tag: `"${createHash("sha1").update(body).digest("base64url")}"` };
}
function bodyOf(request) {
  return new Promise((resolve, reject) => {
    const parts = [];
    let size = 0;
    request.on("data", (part) => { size += part.length; if (size > BIGGEST) { reject(Object.assign(new Error("too big"), { status: 413 })); request.pause(); } else parts.push(part); });
    request.on("end", () => { try { resolve(JSON.parse(Buffer.concat(parts).toString("utf8"))); } catch { reject(Object.assign(new Error("not JSON"), { status: 400 })); } });
    request.on("error", reject);
  });
}

/**
 * `folder` holds the pages, `ask` answers what they ask by name: { name: (question, address) => answer }, `take` what they send.
 * `pages` says which addresses are pages, `leave` where an address leads elsewhere. An answer of undefined is "not found".
 */
function make({ folder, ask, take, pages, leave }) {
  const files = new Map(filesOf(folder)), kept = new Map(), watching = new Set();
  const fileAt = (at) => { if (!kept.has(at)) kept.set(at, read(files.get(at))); return kept.get(at); };
  const send = (response, status, body, headers = {}) => { response.writeHead(status, { ...SAFE, ...headers }); response.end(body); };
  const json = (response, status, what) => send(response, status, JSON.stringify(what), { "Content-Type": TYPES[".json"], "Cache-Control": "no-store" });
  function file(request, response, at, status = 200) {
    const { type, body, small, tag } = fileAt(at), headers = { "Content-Type": type, ETag: tag, "Cache-Control": "no-cache", Vary: "Accept-Encoding" };
    if (request.headers["if-none-match"] === tag) return send(response, 304, undefined, headers);
    const squeezed = small && /\bgzip\b/.test(request.headers["accept-encoding"] ?? "");
    send(response, status, request.method === "HEAD" ? undefined : squeezed ? small : body, { ...headers, "Content-Length": (squeezed ? small : body).length, ...(squeezed ? { "Content-Encoding": "gzip" } : {}) });
  }
  function watch(request, response) {
    if (watching.size >= WATCHING) return json(response, 503, { error: "Too many people are watching." });
    response.writeHead(200, { ...SAFE, "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
    response.write("retry: 5000\n\n");
    watching.add(response);
    response.on("close", () => watching.delete(response));
  }
  async function answer(request, response) {
    if (!URL.canParse(request.url, "http://here")) return send(response, 400, "");
    const url = new URL(request.url, "http://here"), at = decodeURIComponent(url.pathname), address = request.socket.remoteAddress ?? "";
    if (at.startsWith("/api/")) {
      const name = at.slice(5);
      if (request.method === "POST") {
        if (!Object.hasOwn(take, name)) return json(response, 404, { error: "There's nothing here." });
        // Only our own pages may send something: another website's can't.
        const from = request.headers.origin;
        if ((from && (!URL.canParse(from) || new URL(from).host !== request.headers.host)) || !/^application\/json\b/.test(request.headers["content-type"] ?? "")) return json(response, 403, { error: "That didn't come from this website." });
        const { status = 200, ...said } = await take[name](await bodyOf(request) ?? {}, address);
        return json(response, status, said);
      }
      if (request.method !== "GET") return json(response, 405, { error: "That can't be done here." });
      if (name === "live") return watch(request, response);
      const said = Object.hasOwn(ask, name) ? await ask[name](Object.fromEntries(url.searchParams), address, request.headers["x-dominion-visit"] === "1") : undefined;
      return said === undefined ? json(response, 404, { error: "There's nothing here." }) : json(response, 200, said);
    }
    if (request.method !== "GET" && request.method !== "HEAD") return send(response, 405, "");
    const to = leave(at);
    if (to) return send(response, 302, "", { Location: to, "Cache-Control": "no-store" });
    if (files.has(at) && at !== "/index.html") return file(request, response, at);
    return file(request, response, "/index.html", pages(at) ? 200 : 404);
  }
  const server = http.createServer((request, response) => {
    answer(request, response).catch((error) => {
      if (!error.status && !(error instanceof URIError)) console.error("[website]", error);
      if (response.headersSent) return response.destroy();
      json(response, error.status ?? (error instanceof URIError ? 400 : 500), { error: "Something went wrong. Try again." });
    });
  });
  server.requestTimeout = 15_000;
  server.headersTimeout = 10_000;
  const beat = setInterval(() => { for (const one of watching) one.write(": still here\n\n"); }, 25_000);
  beat.unref();
  return {
    server,
    tell(name, what) { for (const one of watching) one.write(`event: ${name}\ndata: ${JSON.stringify(what)}\n\n`); },
    close() { clearInterval(beat); for (const one of watching) one.end(); server.close(); server.closeAllConnections?.(); },
  };
}
module.exports = { make };
