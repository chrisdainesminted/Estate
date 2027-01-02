/** Starts and stops the world, and the page it's played on. Both listen to this PC only. */
import { spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { totalmem } from "node:os";
import { join } from "node:path";

export const GAME = "http://localhost:3000", SITE = "http://localhost:8080", LIST = "http://localhost:43594/api/world-info";
const HERE = "127.0.0.1", wait = (time) => new Promise((done) => setTimeout(done, time));
export const answers = async (url) => { try { await fetch(url, { signal: AbortSignal.timeout(4000) }); return true; } catch { return false; } };

export class World {
  /** `heard(name, address)` is told who logs in. */
  constructor(at, heard) { this.at = at; this.heard = heard; this.sign = join(at.home, "stop"); this.saved = false; this.parts = []; }
  /** A launcher that was cut off leaves its world on. That one saves everybody and stops first, so that this launcher has one of its own. */
  async clear() {
    if (!await answers(GAME) && !await answers(SITE)) return;
    writeFileSync(this.sign, "");
    for (let i = 0; i < 40 && (await answers(GAME) || await answers(SITE)); i++) await wait(500);
    rmSync(this.sign, { force: true });
    if (await answers(GAME) || await answers(SITE)) throw new Error("The game is still on from before. Restart your PC, and open the launcher again.");
  }
  async start() {
    rmSync(this.sign, { force: true });
    this.saved = this.over = this.gone = false;
    const { at } = this, hook = join(at.app, "stop.cjs").replaceAll("\\", "/"), memory = Math.max(2048, Math.min(6144, Math.floor(totalmem() / 2 ** 21)));
    const stop = { NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --require "${hook}"`.trim(), DOMINION_STOP: this.sign };
    let line = "";
    const say = (text) => {
      line += text;
      const lines = line.split("\n");
      line = lines.pop().slice(-2000);
      for (const one of lines) {
        if (one.includes("[shutdown] Player persistence completed")) this.saved = true;
        const [, name, address] = /\[World\] Registering player - \[username, host\] : \[([^,\]]{1,16}), ([\d.]+)\]/.exec(one) ?? [];
        if (name) this.heard?.(name, address);
      }
    };
    this.child = at.start(at.nodeProgram, ["../scripts/run-with-env.mjs", "-", `--max-old-space-size=${memory}`, "--max-semi-space-size=16", "./dist/Server.js", "1"], { cwd: join(at.game, "server"), say,
      more: { HOST: HERE, WEBSOCKET_BIND_HOST: HERE, BOT_RUNTIME_EVENT_LOGGING: "0", BOT_RUNTIME_TELEMETRY_ENABLED: "0", BOT_TASK_PROFILER_ENABLED: "0", TASK_SLOW_WARN_ENABLED: "0", ...stop } });
    const page = at.start(at.nodeProgram, ["scripts/serve-build.mjs"], { cwd: join(at.game, "client"), more: { HOST: HERE, PORT: "3000", ...stop } });
    this.parts = [this.child, page];
    for (const one of this.parts) one.on("error", () => { this.over = true; }).on("close", () => { this.over = true; });
    this.child.on("close", () => { this.gone = true; });
    for (let i = 0; i < 300; i++) {
      if (this.over) { this.end(); throw new Error("The world stopped while it was starting."); }
      if (await answers(GAME) && await answers(SITE) && await answers(LIST)) return;
      await wait(1000);
    }
    throw new Error("The world didn't start in five minutes.");
  }
  end() {
    for (const { pid, exitCode } of this.parts) {
      if (!pid || exitCode !== null) continue;
      if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(pid), "/t", "/f"], { windowsHide: true });
      else try { process.kill(-pid, "SIGKILL"); } catch { /* it ended by itself */ }
    }
    this.parts = [];
  }
  /** Saves everybody, and then ends it all. */
  async stop() {
    if (!this.child || this.gone) return this.end();
    writeFileSync(this.sign, "");
    for (let i = 0; i < 120 && !this.saved && !this.gone; i++) await wait(250);
    this.end();
    for (let i = 0; i < 20 && !this.gone; i++) await wait(100);
    rmSync(this.sign, { force: true });
  }
}
