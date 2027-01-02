/** The launcher: a window that gets the game, keeps it new, starts the world on this PC and opens the game in a window of its own. */
import { app, BrowserWindow, clipboard, dialog, ipcMain, powerSaveBlocker, session, shell } from "electron";
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { closeConsole, openConsole, say } from "./console.mjs";
import { openDoor } from "./door.mjs";
import { Friends, idAt, makeLink } from "./friends.mjs";
import { Funnel, GET } from "./funnel.mjs";
import { Server } from "./join.mjs";
import { build, place, putApp, renew, update } from "./setup.mjs";
import { GAME, SITE, World } from "./world.mjs";

const here = dirname(fileURLToPath(import.meta.url)), home = process.env.DOMINION_HOME ?? join(process.env.LOCALAPPDATA ?? app.getPath("appData"), "DominionPS");
mkdirSync(home, { recursive: true });
app.setPath("userData", join(home, "window"));
app.setAppUserModelId("DominionPS");
app.commandLine.appendSwitch("force_high_performance_gpu");
const book = join(home, "launcher.log"), log = (text) => { try { appendFileSync(book, text); } catch { /* a full disk shouldn't stop the game */ } };
const at = place(home, log), friends = new Friends(join(home, "friends.json")), world = new World(at, (name, address) => { const id = idAt(address); if (id !== undefined && friends.named(id, name)) showFriends(); }), server = new Server(home, { session }), ICON = join(here, "icon.ico");
const PORT = 8433, funnel = new Funnel({ port: PORT, log });
let door, host, awakeFor, opening = false, trouble = {};
let watching, closing;
let window, game, part, busy = false, leaving = false, state = { kind: "busy", until: 0, seconds: 1, words: "Starting" };

const show = (next) => { state = next; log(`\n[launcher] ${new Date().toTimeString().slice(0, 8)} ${next.words ?? next.kind}\n`); if (!window?.isDestroyed()) window?.webContents.send("state", state); };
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
    if (server.on) {
      part = null;
      tell(0.4, 3, "Looking for updates");
      if (await renew(at, tell)) return again();
      tell(0.95, 4, "Looking for DominionPS");
      part = await server.ask();
      watch();
      show({ kind: "ready", words: "DominionPS is on", far: true });
      return void (busy = false);
    }
    if (world.child && !world.over) { show({ kind: "ready", words: "The world is awake" }); return void (busy = false); }
    shutDoor();
    await world.stop();
    // A newer launcher may know how to close what this one can't.
    try { await world.clear(tell); } catch (error) { if (await renew(at, tell)) return again(); throw error; }
    if (await update(at, tell)) return again();
    await build(at, tell);
    tell(0.95, 5, "Keeping a copy of all players");
    await at.run("A copy of all players", at.nodeProgram, [join(at.ours, "rsps", "host", "dominion.mjs"), "daily"], { more: { DOMINION_HOME: home, NODE_NO_WARNINGS: "1" } }).catch((error) => log(`[launcher] no copy: ${error.message}\n`));
    tell(0.97, 30, "Waking the world");
    await world.start();
    show({ kind: "ready", words: "The world is awake" });
    if (friends.read().open) openUp();
  } catch (error) {
    if (error.off) { show({ kind: "waiting", words: error.message, far: true }); watch(); }
    else show({ kind: "wrong", words: error.message, far: server.on });
  }
  busy = false;
}
/** A friend's launcher keeps asking whether the server is on. When it goes off the game closes, and when it's back Play lights up by itself. */
function watch() {
  clearTimeout(watching);
  let missed = 0;
  const look = async () => {
    const away = state.kind === "waiting";
    try { if (away) { part = await server.ask(); return ready(); } } catch (error) { if (!error.off) return ready(); }
    // One bad moment of the internet doesn't end a game.
    if (!away) missed = await server.awake(part) ? 0 : missed + 1;
    if (missed >= 3) { game?.destroy(); return ready(); }
    watching = setTimeout(look, 5000);
  };
  watching = setTimeout(look, 5000);
}
/** Turns the server off for everybody, and leaves the launcher open. */
async function shut() {
  if (busy || closing || server.on || state.kind !== "ready") return;
  const playing = door?.playing().size ?? 0, choices = playing ? ["Keep it on", "In 1 minute", "Now"] : ["Keep it on", "Shut down"];
  const { response } = await dialog.showMessageBox(window, { type: "question", title: "DominionPS", message: "Shut the server down?", buttons: choices, defaultId: 0, cancelId: 0, noLink: true,
    detail: `${playing ? `${playing === 1 ? "A friend is" : `${playing} friends are`} playing. ` : ""}Everybody is saved and signed out. Your friends' launchers wait, and let them in again once you press Start.` });
  if (!response || busy || closing || leaving || state.kind !== "ready") return;
  closing = true;
  if (choices[response] === "In 1 minute") {
    show({ kind: "busy", until: 1, seconds: 25, words: "Shutting down in 1 minute. Everybody playing has been told" });
    for (const [words, time] of [["The server shuts down in 1 minute. Please finish what you are doing.", 50_000], ["The server shuts down in 10 seconds.", 10_000]]) {
      await say(at.game, words).catch((error) => log(`[shut] ${error.message}\n`));
      await new Promise((done) => setTimeout(done, time));
      if (leaving) return;
    }
  }
  show({ kind: "busy", until: 1, seconds: 4, words: "Saving everybody and shutting down" });
  closeConsole();
  game?.destroy();
  await world.stop();
  closing = false;
  show({ kind: "off", words: "The server is off. Press Start to open it again" });
}
/** The owner's console. The launcher hides while the game is open, so F10 opens it from there. */
const manage = () => state.kind === "ready" && !server.on && openConsole({ BrowserWindow, game: at.game, icon: ICON })?.catch((error) => log(`[console] ${error.message}\n`));
function play() {
  if (state.kind !== "ready") return;
  if (game) { game.show(); return game.focus(); }
  game = new BrowserWindow({ width: 1280, height: 800, minWidth: 800, minHeight: 560, title: server.on ? "DominionPS" : "DominionPS   (F10: console)", icon: ICON, backgroundColor: "#000000", show: false, webPreferences: part ? { session: part } : {} });
  game.setMenu(null);
  game.maximize();
  game.loadURL(server.on ? server.url : GAME);
  game.webContents.on("will-prevent-unload", (event) => event.preventDefault());
  game.webContents.on("before-input-event", (event, key) => { if (key.type === "keyDown" && key.key === "F11") { game.setFullScreen(!game.isFullScreen()); event.preventDefault(); } if (key.type === "keyDown" && key.key === "F10" && !server.on) { manage(); event.preventDefault(); } });
  game.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  game.on("page-title-updated", (event) => event.preventDefault());
  game.on("closed", () => { game = null; if (!leaving) { window.show(); window.focus(); } });
  window.hide();
}
/** What the Friends window shows. */
const friendsNow = () => {
  const book = friends.read(), playing = door?.playing() ?? new Set();
  return { open: Boolean(door), opening, ...trouble, link: door ? makeLink(host, friends.link()) : "", friends: book.friends.map(({ id, names, since }) => ({ id, name: names[0] ?? "", also: names.slice(1), since, playing: playing.has(id) })) };
};
const showFriends = () => { if (!leaving && !window?.isDestroyed()) window?.webContents.send("friends", friendsNow()); };
/** Lets friends in. `asked` is a press on the button: only then may Tailscale's page open. */
async function openUp(asked) {
  if (opening || door || server.on || state.kind !== "ready") return;
  opening = true; trouble = {}; showFriends();
  try {
    host = await funnel.open(asked && ((url) => shell.openExternal(url)));
    const made = openDoor({ friends, host: () => host, setup: join(at.ours, "rsps", "setup", "DominionSetup.exe"), port: PORT, log: (text) => log(`${text}\n`), changed: showFriends });
    await new Promise((done, stop) => { made.server.once("listening", done).once("error", stop); }).catch((error) => { made.close(); throw new Error(`The way in couldn't open: ${error.message}`); });
    door = made;
    friends.change((book) => { book.open = true; });
    awakeFor = powerSaveBlocker.start("prevent-app-suspension");
  } catch (error) { trouble = { words: error.message, need: error.need }; log(`[friends] ${error.message}\n`); }
  opening = false;
  showFriends();
}
function shutDoor() {
  door?.close();
  if (door) powerSaveBlocker.stop(awakeFor);
  door = undefined;
}
async function closeUp() {
  shutDoor();
  friends.change((book) => { book.open = false; });
  trouble = {};
  showFriends();
  await funnel.close().catch((error) => log(`[friends] ${error.message}\n`));
}
async function leave() {
  if (leaving) return;
  const playing = door?.playing().size ?? 0;
  if (playing && dialog.showMessageBoxSync(game ?? window, { type: "question", title: "DominionPS", message: playing === 1 ? "A friend is playing." : `${playing} friends are playing.`, detail: "Closing the launcher turns the game off for them too. Everybody is saved first.", buttons: ["Keep it on", "Close anyway"], defaultId: 0, cancelId: 0, noLink: true }) !== 1) return;
  leaving = true;
  if (world.child && !world.gone) show({ kind: "busy", until: 1, seconds: 4, words: "Saving your player" });
  shutDoor();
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
  ipcMain.handle("friends", friendsNow);
  ipcMain.on("remove", (_, id) => { if (!Number.isInteger(id) || !friends.remove(id)) return; door?.look(); showFriends(); });
  const actions = { play, again: ready, small: () => window.minimize(), close: leave, log: () => shell.openPath(book), site: () => state.kind === "ready" && !server.on && shell.openExternal(SITE),
    shut, console: manage,
    "open-friends": () => openUp(true), "close-friends": closeUp, "new-link": () => { friends.newLink(); showFriends(); }, "copy-link": () => door && clipboard.writeText(friendsNow().link), "get-tailscale": () => shell.openExternal(GET) };
  for (const [name, act] of Object.entries(actions)) ipcMain.on(name, () => act());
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
