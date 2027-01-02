/** Plays on a server far away: keeps the key, knows the server by its certificate, and shows the key at its door. */
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { readKey } from "./key.mjs";

const DAY = 86_400_000, KEEP = 14, read = (file) => (existsSync(file) ? readFileSync(file, "utf8").trim() : "");
export class Server {
  constructor(home, electron) { this.home = home; this.electron = electron; }
  /** Whether the launcher plays on the server ("server") or on this PC ("here", as it was made for). */
  get on() { return read(join(this.home, "mode.txt")) === "server"; }
  set on(yes) { writeFileSync(join(this.home, "mode.txt"), yes ? "server" : "here"); }
  get pasted() { return read(join(this.home, "key.txt")); }
  get key() { return readKey(this.pasted); }
  get url() { return `https://${this.key.host}`; }
  keep(pasted) { writeFileSync(join(this.home, "key.txt"), pasted.replace(/\s+/g, ""), { mode: 0o600 }); }

  /** The part of the browser that knows this one server. Its certificate is its own, so what counts is that it's the one in the key. */
  async door({ host, print, secret }) {
    const part = this.electron.session.fromPartition("persist:server"), name = host.replace(/:\d+$/, "").toLowerCase(), want = `sha256/${Buffer.from(print, "base64url").toString("base64")}`;
    part.setCertificateVerifyProc((asked, answer) => answer(asked.hostname.toLowerCase() !== name ? -3 : asked.certificate.fingerprint === want ? 0 : -2));
    part.setPermissionRequestHandler((_, what, answer) => answer(["fullscreen", "pointerLock", "clipboard-sanitized-write"].includes(what)));
    await part.cookies.set({ url: `https://${host}`, name: "dominion", value: secret, secure: true, httpOnly: true, sameSite: "strict", expirationDate: Date.now() / 1000 + 10 * 365 * 86_400 });
    return part;
  }
  async ask(key = this.key) {
    const part = await this.door(key);
    let said;
    try { said = await (await part.fetch(`https://${key.host}/door/me`, { signal: AbortSignal.timeout(15_000) })).json(); } catch { throw new Error("The server didn't answer. It may be off, or this key isn't valid any more."); }
    if (!said.awake) throw new Error("The world is off or still starting. Try again in a few minutes.");
    return { ...said, part };
  }
  /** The owner's PC keeps a copy of all players too, one a day, in case the server is ever lost. */
  async copy(part) {
    const to = join(this.home, "backups"), mine = () => readdirSync(to).filter((name) => /^players-[\d-]+\.tar\.gz$/.test(name)).sort().reverse();
    mkdirSync(to, { recursive: true });
    const [, day] = /^players-(\d{4}-\d\d-\d\d)/.exec(mine()[0]) ?? [];
    if (day && Date.now() - Date.parse(day) < DAY) return;
    const said = await part.fetch(`${this.url}/door/backup`), name = said.headers.get("x-name") ?? "";
    if (!said.ok || !/^players-[\d-]+\.tar\.gz$/.test(name)) return;
    await pipeline(Readable.fromWeb(said.body), createWriteStream(join(to, "coming")));
    renameSync(join(to, "coming"), join(to, name));
    for (const old of mine().slice(KEEP)) rmSync(join(to, old));
  }
}
