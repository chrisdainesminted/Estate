/** Plays in a friend's world: the setup brought the link (invite.txt), and with it this PC gets a secret of its own once (friend.json). */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readLink } from "./friends.mjs";

const read = (file) => (existsSync(file) ? readFileSync(file, "utf8").trim() : "");
export class Server {
  constructor(home, electron) { this.file = (name) => join(home, name); this.electron = electron; }
  /** Whether this PC plays in a friend's world, or has the world itself. The setup says which. */
  get on() { return read(this.file("mode.txt")) === "server"; }
  get pass() { try { const { host, secret } = JSON.parse(read(this.file("friend.json"))); return { host, secret }; } catch { return undefined; } }
  get url() { return `https://${this.pass.host}`; }
  async part({ host, secret }) {
    const part = this.electron.session.fromPartition("persist:server");
    part.setPermissionRequestHandler((_, what, answer) => answer(["fullscreen", "pointerLock", "clipboard-sanitized-write"].includes(what)));
    await part.clearStorageData({ storages: ["cookies"] });
    if (secret) await part.cookies.set({ url: `https://${host}`, name: "dominion", value: secret, secure: true, httpOnly: true, sameSite: "strict", expirationDate: Date.now() / 1000 + 10 * 365 * 86_400 });
    return part;
  }
  /** A newer setup brings a newer link. It's used up once the server took it. */
  async join() {
    const link = readLink(read(this.file("invite.txt")));
    if (!link) return;
    const was = this.pass, part = await this.part(was?.host === link.host ? was : { host: link.host });
    const said = await this.fetch(part, `https://${link.host}/door/join`, { method: "POST", headers: { "x-dominion-link": link.secret } });
    if (said.status === 404) { if (was) return; throw new Error("This setup's link has changed. Ask your friend for the newest link, and download the setup again."); }
    if (said.status === 429) throw new Error("Too many people are joining right now. Try again in an hour.");
    const { secret, known } = said.ok ? await said.json() : {};
    if (!secret && !known) throw off();
    if (secret) writeFileSync(this.file("friend.json"), JSON.stringify({ host: link.host, secret }), { mode: 0o600 });
    rmSync(this.file("invite.txt"));
  }
  async fetch(part, url, more) { try { return await part.fetch(url, { ...more, cache: "no-store", signal: AbortSignal.timeout(20_000) }); } catch { throw off(); } }
  /** Whether the server is on, asked while somebody plays: nothing else is touched. */
  async awake(part) { try { const said = await this.fetch(part, `${this.url}/door/me`); return said.ok && (await said.json()).awake === true; } catch { return false; } }
  async ask() {
    await this.join();
    if (!this.pass) throw new Error("Open the link your friend sent you, and download the setup there.");
    const part = await this.part(this.pass), said = await this.fetch(part, `${this.url}/door/me`);
    if (said.status === 404) throw new Error("You can't get in any more. Ask your friend for the newest link, and download the setup again.");
    if (!said.ok || !(await said.json()).awake) throw off();
    return part;
  }
}
const off = () => Object.assign(new Error("The server is off right now. Leave this open: you can play as soon as it's back"), { off: true });
