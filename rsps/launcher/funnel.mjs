/** Our address on the internet: Tailscale Funnel gives this PC one that doesn't change, and brings who opens it to the door. Only this PC needs Tailscale. */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const WINDOWS = process.platform === "win32", wait = (time) => new Promise((done) => setTimeout(done, time));
export const GET = "https://tailscale.com/download/windows";
/** Something only the person at this PC can do. `need` says which button helps. */
export class Needs extends Error { constructor(need, words) { super(words); this.need = need; } }

export class Funnel {
  constructor({ port, log, program = process.env.DOMINION_TAILSCALE ?? (WINDOWS ? join(process.env.ProgramFiles ?? "C:\\Program Files", "Tailscale", "tailscale.exe") : "tailscale") }) { Object.assign(this, { program, log, target: `http://127.0.0.1:${port}` }); }
  run(args, { say, time = 20_000 } = {}) {
    if (WINDOWS && !existsSync(this.program)) return Promise.reject(new Needs("install", "This needs Tailscale, a free program that gives your PC its own address. Install it, sign in, and press the button again."));
    return new Promise((done, stop) => {
      const child = spawn(this.program, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }), timer = setTimeout(() => child.kill(), time);
      let out = "", err = "";
      child.stdout.setEncoding("utf8").on("data", (text) => { out += text; say?.(out); });
      child.stderr.setEncoding("utf8").on("data", (text) => { err += text; });
      child.on("error", (error) => { clearTimeout(timer); stop(error.code === "ENOENT" ? new Needs("install", "Tailscale isn't installed on this computer.") : error); });
      child.on("close", (code) => { clearTimeout(timer); if (!/--json/.test(args.join(" ")) || code) this.log(`\n[tailscale] ${args.join(" ")}: ${code}\n${out}${err}\n`); done({ code, out, err }); });
    });
  }
  async ask(...args) { const { code, out } = await this.run([...args, "--json"]); try { return code ? {} : JSON.parse(out) ?? {}; } catch { return {}; } }
  /** Where our address leads now: "ours", "free", or "other" when Tailscale already uses it for something else. */
  async leads(host) {
    const { TCP = {}, Web = {}, AllowFunnel = {} } = await this.ask("funnel", "status"), at = `${host}:443`, handlers = Web?.[at]?.Handlers ?? {};
    if (!TCP?.[443] && !Web?.[at]) return "free";
    return Object.keys(handlers).length === 1 && handlers["/"]?.Proxy === this.target ? (AllowFunnel?.[at] ? "ours" : "free") : "other";
  }
  async host() {
    let now = {};
    for (let i = 0; i < 20; i++) { now = await this.ask("status"); if (!["Starting", "NoState"].includes(now.BackendState)) break; await wait(1000); }
    if (now.BackendState !== "Running") throw new Needs("sign", "Tailscale is installed, but not connected. Open it next to the clock, sign in, and press the button again.");
    const host = String(now.Self?.DNSName ?? "").replace(/\.$/, "").toLowerCase();
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) throw new Error("Tailscale didn't say what this PC's address is.");
    return host;
  }
  /** Opens it and says our address. Tailscale asks for a yes on its own page the first time: `page(url)` shows that, and without it this stops there. */
  async open(page) {
    const host = await this.host(), now = await this.leads(host);
    if (now === "ours") return host;
    if (now === "other") throw new Error("Tailscale already uses this PC's address for something else. Turn that off first.");
    let shown = false;
    const say = (text) => { const [url] = /https:\/\/login\.tailscale\.com\/[\w\-./?=&%]+(?=\s)/.exec(text) ?? []; if (url && !shown) { shown = true; page?.(url); } };
    const { code, err } = await this.run(["funnel", "--bg", "--yes", "--https=443", this.target], { say, time: page ? 300_000 : 20_000 });
    if (await this.leads(host) === "ours") return host;
    if (shown) throw new Needs("yes", "Tailscale needs your yes on the page it opened in your browser. Press the button again when you've done that.");
    throw new Error(`Tailscale couldn't open the address${code && err.trim() ? `: ${err.trim().split("\n")[0].slice(0, 160)}` : "."}`);
  }
  async close() { const host = await this.host(); if (await this.leads(host) === "ours") await this.run(["funnel", "--https=443", "off"]); }
}
