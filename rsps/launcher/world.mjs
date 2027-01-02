/** Starts and stops the world, and the page it's played on. Both listen to this PC only. */
import { spawnSync } from "node:child_process";
import { readdirSync, readlinkSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { totalmem } from "node:os";
import { join, sep } from "node:path";

export const GAME = "http://localhost:3000", SITE = "http://localhost:8080", LIST = "http://localhost:43594/api/world-info";
const HERE = "127.0.0.1", wait = (time) => new Promise((done) => setTimeout(done, time));
export const answers = async (url) => { try { await fetch(url, { signal: AbortSignal.timeout(4000) }); return true; } catch { return false; } };

const ON = [GAME, SITE, LIST], WINDOWS = process.platform === "win32";
const shell = (script, more) => spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], { windowsHide: true, encoding: "utf8", timeout: 30_000, env: { ...process.env, ...more } }).stdout?.trim() ?? "";
/** Ends every program that runs with the Node of our own folder, and nothing else. */
export const ENDS = "Get-Process -Name node -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($env:DOMINION_NODE, [StringComparison]::OrdinalIgnoreCase) } | Stop-Process -Force -ErrorAction SilentlyContinue";
const WHO = "Get-NetTCPConnection -State Listen -LocalPort 3000,8080,43594 -ErrorAction SilentlyContinue | ForEach-Object { (Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue).ProcessName } | Sort-Object -Unique";
export function endOurs({ node, game }) {
  if (WINDOWS) return void shell(ENDS, { DOMINION_NODE: realpathSync.native(node) + sep });
  for (const pid of readdirSync("/proc").filter((name) => /^\d+$/.test(name) && Number(name) !== process.pid)) {
    try { if (/node$/.test(readlinkSync(`/proc/${pid}/exe`)) && `${readlinkSync(`/proc/${pid}/cwd`)}/`.startsWith(`${game}/`)) process.kill(Number(pid), "SIGKILL"); } catch { /* not ours, or gone */ }
  }
}

export class World {
  /** `heard(name, address)` is told who logs in. */
  constructor(at, heard) { this.at = at; this.heard = heard; this.sign = join(at.home, "stop"); this.saved = false; this.parts = []; }
  /** A launcher that was cut off leaves its world on. That one is asked to save everybody and stop. What doesn't listen is ended, so nobody has to restart the PC. */
  async clear(tell = () => {}, patience = 40_000) {
    const on = async () => (await Promise.all(ON.map(answers))).includes(true);
    if (!await on()) return;
    tell(0.05, 20, "Closing the server from before. Everybody is saved first");
    writeFileSync(this.sign, "");
    // A world takes 30 seconds to save at most.
    for (const end = Date.now() + patience; Date.now() < end && await on();) await wait(500);
    rmSync(this.sign, { force: true });
    if (!await on()) return;
    endOurs(this.at);
    for (let i = 0; i < 20 && await on(); i++) await wait(500);
    if (!await on()) return;
    const who = WINDOWS ? shell(WHO).split(/\s+/).filter(Boolean).join(", ") : "";
    throw new Error(`Another program${who && ` (${who})`} is in the game's place. Close it, and press Try again.`);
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
