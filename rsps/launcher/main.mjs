/** The launcher: a window that gets the game, keeps it new, starts the world on this PC and opens the game in a window of its own. */
import { app, BrowserWindow, ipcMain, session, shell } from "electron";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Server } from "./join.mjs";
import { readKey } from "./key.mjs";
import { place, putApp, renew, update } from "./setup.mjs";
import { answers, GAME, SITE, World } from "./world.mjs";

const here = dirname(fileURLToPath(import.meta.url)), home = process.env.DOMINION_HOME ?? join(process.env.LOCALAPPDATA ?? app.getPath("appData"), "DominionPS");
mkdirSync(home, { recursive: true });
app.setPath("userData", join(home, "window"));
app.setAppUserModelId("DominionPS");
app.commandLine.appendSwitch("force_high_performance_gpu");
const book = join(home, "launcher.log"), log = (text) => { try { appendFileSync(book, text); } catch { /* a full disk shouldn't stop the game */ } };
const at = place(home, log), world = new World(at), server = new Server(home, { session }), ICON = join(here, "icon.ico");
let window, game, part, busy = false, leaving = false, state = { kind: "busy", until: 0, seconds: 1, words: "Starting" };

const show = (next) => { state = next; log(`\n[launcher] ${next.words ?? next.kind}\n`); if (!window?.isDestroyed()) window?.webContents.send("state", state); };
const tell = (until, seconds, words) => show({ kind: "busy", until, seconds, words });

/** Opened from the download: takes its place in `app`, puts itself on the desktop and in the Start menu, and goes on from there. */
function settle() {
  if (process.argv.includes("--join")) server.on = true;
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
    if (server.on) {
      part = null;
      tell(0.4, 3, "Looking for updates");
      if (await renew(at, tell)) return again();
      if (!server.key) { show({ kind: "key", words: "" }); return void (busy = false); }
      tell(0.95, 4, "Looking for the server");
      const said = await server.ask();
      part = said.part;
      if (said.owner) { tell(0.99, 10, "Keeping a copy of all players"); await server.copy(part).catch((error) => log(`[launcher] no copy: ${error.message}\n`)); }
      show({ kind: "ready", words: "The server is on", far: true });
      return void (busy = false);
    }
    // On already, as when the older download's window is still open: then that one is played.
    if (!(await answers(GAME))) {
      if (await update(at, tell)) return again();
      tell(0.97, 60, "Waking the world");
      await world.start();
    }
    show({ kind: "ready", words: "The world is awake" });
  } catch (error) { show({ kind: "wrong", words: error.message, far: server.on }); }
  busy = false;
}
function play() {
  if (state.kind !== "ready") return;
  if (game) { game.show(); return game.focus(); }
  game = new BrowserWindow({ width: 1280, height: 800, minWidth: 800, minHeight: 560, title: "DominionPS", icon: ICON, backgroundColor: "#000000", show: false, webPreferences: part ? { session: part } : {} });
  game.setMenu(null);
  game.maximize();
  game.loadURL(server.on ? server.url : GAME);
  game.webContents.on("will-prevent-unload", (event) => event.preventDefault());
  game.webContents.on("before-input-event", (event, key) => { if (key.type === "keyDown" && key.key === "F11") { game.setFullScreen(!game.isFullScreen()); event.preventDefault(); } });
  game.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  game.on("page-title-updated", (event) => event.preventDefault());
  game.on("closed", () => { game = null; if (!leaving) { window.show(); window.focus(); } });
  window.hide();
}
/** A key was pasted. It's kept once the server took it. Says what's wrong with it, or nothing. */
async function useKey(pasted) {
  const key = readKey(pasted);
  if (!key) return "That isn't a whole key. Copy all of it, from DPS1 to the end.";
  if (busy) return "Wait until the launcher is done, then try again.";
  try { await server.ask(key); } catch (error) { return error.message; }
  game?.close();
  if (world.child && !world.over) { tell(0.5, 5, "Saving your player on this PC"); await world.stop(); }
  server.keep(pasted);
  server.on = true;
  ready();
  return "";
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
  ipcMain.handle("key", (_, pasted) => useKey(pasted));
  ipcMain.handle("kept", () => ({ key: server.pasted, far: server.on, here: existsSync(at.note) }));
  for (const [name, act] of Object.entries({ here: () => { if (!busy && existsSync(at.note)) { game?.close(); server.on = false; ready(); } }, play, again: ready, small: () => window.minimize(), close: leave, log: () => shell.openPath(book), site: () => state.kind === "ready" && !server.on && shell.openExternal(SITE) })) ipcMain.on(name, () => act());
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
