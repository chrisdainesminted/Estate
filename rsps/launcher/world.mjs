/** Starts and stops the world. */
import { spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const GAME = "http://localhost:3000", SITE = "http://localhost:8080";
const wait = (time) => new Promise((done) => setTimeout(done, time));
export const answers = async (url) => { try { await fetch(url, { signal: AbortSignal.timeout(4000) }); return true; } catch { return false; } };

export class World {
  constructor(at) { this.at = at; this.sign = join(at.home, "stop"); this.saved = false; }
  async start() {
    rmSync(this.sign, { force: true });
    this.saved = this.over = false;
    const { at } = this, hook = join(at.app, "stop.cjs").replaceAll("\\", "/");
    this.child = at.start(at.npm[0], [...at.npm.slice(1), "exec", "--yes", "--package", "@yarnpkg/cli-dist@4.12.0", "--", "yarn", "start"],
      { cwd: at.game, more: { NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --require "${hook}"`.trim(), DOMINION_STOP: this.sign }, say: (text) => { if (text.includes("[shutdown] Player persistence completed")) this.saved = true; } });
    this.child.on("error", () => { this.over = true; }).on("close", () => { this.over = true; });
    for (let i = 0; i < 300; i++) {
      if (this.over) throw new Error("The world stopped while it was starting.");
      if (await answers(GAME) && await answers(SITE)) return;
      await wait(1000);
    }
    throw new Error("The world didn't start in five minutes.");
  }
  /** Saves everybody, and then ends it all. */
  async stop() {
    if (!this.child || this.over) return;
    writeFileSync(this.sign, "");
    for (let i = 0; i < 60 && !this.saved && !this.over; i++) await wait(250);
    if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(this.child.pid), "/t", "/f"], { windowsHide: true });
    else try { process.kill(-this.child.pid, "SIGKILL"); } catch { /* it ended by itself */ }
    for (let i = 0; i < 20 && !this.over; i++) await wait(100);
    rmSync(this.sign, { force: true });
  }
}
