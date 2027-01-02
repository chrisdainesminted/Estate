/** The owner's console, a window with two pages. Players is the players' page of the world's own control page, which only answers on this PC, with the key the world keeps in a file. Updates is ours (`console.html`). */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PAGE = "http://localhost:49600", here = dirname(fileURLToPath(import.meta.url));
/** How high the row with the names of the pages is, as in `console.html`. */
const TOP = 56;
/** Only players and messages to everybody: the page's other parts can stop or change the world behind the launcher's back. */
export const ONLY = "#sidebar,#menu-toggle,#menu-backdrop,#server-power,#server-restart,#banners,footer{display:none!important}.layout{grid-template-columns:minmax(0,1fr)!important}";
export const keyOf = (game) => readFileSync(join(game, "server/data/definitions/world-admin.token"), "utf8").trim();

let window, players;
/** Which of the two pages is seen. */
export const turnTo = (name) => players?.setVisible(name === "players");
export const closeConsole = () => window?.destroy();
/** A message to everybody who plays. */
export const say = (game, message) => fetch(`${PAGE}/api/broadcast`, { method: "POST", headers: { authorization: `Bearer ${keyOf(game)}`, "content-type": "application/json" }, body: JSON.stringify({ message }), signal: AbortSignal.timeout(4000) }).then(({ ok, status }) => { if (!ok) throw new Error(`The message wasn't sent: ${status}`); });
export function openConsole({ BrowserWindow, WebContentsView, game, icon }) {
  if (window) { window.show(); return window.focus(); }
  const key = keyOf(game);
  window = new BrowserWindow({ width: 1100, height: 800, minWidth: 700, minHeight: 480, title: "DominionPS console", icon, backgroundColor: "#140a07", webPreferences: { preload: join(here, "console.cjs") } });
  window.setMenu(null);
  players = new WebContentsView();
  window.contentView.addChildView(players);
  const fit = () => { const { width, height } = window.getContentBounds(); players.setBounds({ x: 0, y: TOP, width, height: Math.max(0, height - TOP) }); }, page = players.webContents;
  fit();
  window.on("resize", fit);
  for (const one of [page, window.webContents]) one.setWindowOpenHandler(() => ({ action: "deny" }));
  page.on("dom-ready", () => { page.insertCSS(ONLY); page.executeJavaScript('document.querySelector("#tab-players")?.click()').catch(() => {}); });
  window.on("page-title-updated", (event) => event.preventDefault());
  window.on("closed", () => { if (!page.isDestroyed()) page.close(); window = players = null; });
  return Promise.all([window.loadFile(join(here, "console.html")), page.loadURL(`${PAGE}/?token=${encodeURIComponent(key)}`)]);
}
