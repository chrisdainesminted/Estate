/** The launcher: a window that gets the game, keeps it new, starts the world on this PC and opens the game in a window of its own. */
import { app, BrowserWindow, ipcMain, shell } from "electron";
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { place, putApp, update } from "./setup.mjs";
import { answers, GAME, SITE, World } from "./world.mjs";

const here = dirname(fileURLToPath(import.meta.url)), home = process.env.DOMINION_HOME ?? join(process.env.LOCALAPPDATA ?? app.getPath("appData"), "DominionPS");
mkdirSync(home, { recursive: true });
app.setPath("userData", join(home, "window"));
app.setAppUserModelId("DominionPS");
app.commandLine.appendSwitch("force_high_performance_gpu");
const book = join(home, "launcher.log"), log = (text) => { try { appendFileSync(book, text); } catch { /* a full disk shouldn't stop the game */ } };
const at = place(home, log), world = new World(at), ICON = join(here, "icon.ico");
let window, game, busy = false, leaving = false, state = { kind: "busy", until: 0, seconds: 1, words: "Starting" };

const show = (next) => { state = next; log(`\n[launcher] ${next.words ?? next.kind}\n`); if (!window?.isDestroyed()) window?.webContents.send("state", state); };
const tell = (until, seconds, words) => show({ kind: "busy", until, seconds, words });

/** Opened from the download: takes its place in `app`, puts itself on the desktop and in the Start menu, and goes on from there. */
function settle() {
  putApp(resolve(here, "../.."), at.app);
  if (process.platform === "win32") {
    for (const folder of [app.getPath("desktop"), join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs")]) {
      shell.writeShortcutLink(join(folder, "DominionPS.lnk"), "create", { target: process.execPath, args: `"${at.app}"`, cwd: home, icon: join(at.app, "icon.ico"), iconIndex: 0, description: "Play DominionPS", appUserModelId: "DominionPS" });
    }
  }
}
const again = () => { app.relaunch({ args: [...process.argv.slice(1).filter((one) => one === "--no-sandbox"), at.app] }); app.exit(0); };

async function ready() {
  if (busy) return;
  busy = true;
  try {
    // On already, as when the older download's window is still open: then that one is played.
    if (!(await answers(GAME))) {
      if (await update(at, tell)) return again();
      tell(0.97, 60, "Waking the world");
      await world.start();
    }
    show({ kind: "ready", words: "The world is awake" });
  } catch (error) { show({ kind: "wrong", words: error.message }); }
  busy = false;
}
function play() {
  if (state.kind !== "ready") return;
  if (game) { game.show(); return game.focus(); }
  game = new BrowserWindow({ width: 1280, height: 800, minWidth: 800, minHeight: 560, title: "DominionPS", icon: ICON, backgroundColor: "#000000", show: false });
  game.setMenu(null);
  game.maximize();
  game.loadURL(GAME);
  game.webContents.on("will-prevent-unload", (event) => event.preventDefault());
  game.webContents.on("before-input-event", (event, key) => { if (key.type === "keyDown" && key.key === "F11") { game.setFullScreen(!game.isFullScreen()); event.preventDefault(); } });
  game.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  game.on("page-title-updated", (event) => event.preventDefault());
  game.on("closed", () => { game = null; if (!leaving) { window.show(); window.focus(); } });
  window.hide();
}
async function leave() {
  if (leaving) return;
  leaving = true;
  if (world.child && !world.over) show({ kind: "busy", until: 1, seconds: 4, words: "Saving your player" });
  await world.stop();
  app.exit(0);
}

if (here !== resolve(at.app)) { settle(); again(); }
else if (!app.requestSingleInstanceLock()) app.exit(0);
else {
  writeFileSync(book, "");
  app.on("second-instance", () => { const top = game ?? window; if (top?.isMinimized()) top.restore(); top?.show(); top?.focus(); });
  app.on("before-quit", (event) => { event.preventDefault(); leave(); });
  app.on("window-all-closed", () => leave());
  rmSync(join(home, "first"), { recursive: true, force: true });
  ipcMain.handle("state", () => state);
  ipcMain.handle("news", () => { try { return JSON.parse(readFileSync(join(here, "news.json"), "utf8")); } catch { return []; } });
  for (const [name, act] of Object.entries({ play, again: ready, small: () => window.minimize(), close: leave, log: () => shell.openPath(book), site: () => state.kind === "ready" && shell.openExternal(SITE) })) ipcMain.on(name, () => act());
  // Not awaited out here: the program only gets ready once this file has run to its end.
  app.whenReady().then(open);
}
async function open() {
  window = new BrowserWindow({ width: 1120, height: 680, resizable: false, maximizable: false, frame: false, title: "DominionPS", icon: ICON, backgroundColor: "#080305", webPreferences: { preload: join(here, "preload.cjs") } });
  window.setMenu(null);
  window.on("close", (event) => { if (!leaving) { event.preventDefault(); leave(); } });
  await window.loadFile(join(here, "index.html"));
  ready();
}
