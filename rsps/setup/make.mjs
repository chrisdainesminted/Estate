/** Makes DominionSetup.exe, the one file to open on a Windows PC. It carries the launcher and fetches Electron. With `friend` it is the one that friends get: the door puts their link in its end (launcher/friends.mjs), and it joins with that. That one is kept as setup/DominionSetup.exe, because the PC that gives it out can't make it; the launcher in it renews itself. Needs NSIS (makensis). */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { putApp } from "../launcher/setup.mjs";

/** Electron as the setup fetches it, in `PIECES` pieces. */
export const SHELL = "v45.8.3", SUM = "ecd177071a451c969516cc945187ea1c9dcd5c95804c852081e8d36a994c7600", SIZE = 158593296, PIECES = 20;
export const pieces = () => Array.from({ length: PIECES }, (_, i) => { const at = (n) => Math.ceil(SIZE / PIECES * n); return [at(i), Math.min(at(i + 1), SIZE) - 1, Math.round(i / PIECES * 100)]; });
export function makeSetup(out, { friend = false } = {}) {
  const work = mkdtempSync(join(tmpdir(), "setup-")), app = join(work, "app"), here = (name) => fileURLToPath(new URL(name, import.meta.url));
  try {
    mkdirSync(app);
    putApp(here("../.."), app);
    writeFileSync(join(work, "pieces.nsh"), pieces().map((one) => `!insertmacro Piece ${one.join(" ")}\n`).join(""));
    execFileSync("makensis", ["-V2", "-WX", `-DAPP=${app}`, `-DPIECES=${join(work, "pieces.nsh")}`, `-DOUT=${resolve(out)}`, `-DSHELL=${SHELL}`, `-DSUM=${SUM}`, ...(friend ? ["-DJOIN"] : []), here("setup.nsi")], { stdio: ["ignore", "inherit", "inherit"] });
  } finally { rmSync(work, { recursive: true, force: true }); }
  return readFileSync(out);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(`${process.argv[2]}: ${makeSetup(process.argv[2], { friend: process.argv.includes("friend") }).length} bytes`);
