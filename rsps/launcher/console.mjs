/** The owner's console: the players' page of the world's own control page, in a window of its own. It only answers on this PC, with the key the world keeps in a file. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const PAGE = "http://localhost:49600";
/** Only players and messages to everybody: the page's other parts can stop or change the world behind the launcher's back. */
export const ONLY = "#sidebar,#menu-toggle,#menu-backdrop,#server-power,#server-restart,#banners,footer{display:none!important}.layout{grid-template-columns:minmax(0,1fr)!important}";
export const keyOf = (game) => readFileSync(join(game, "server/data/definitions/world-admin.token"), "utf8").trim();

let window;
export const closeConsole = () => window?.destroy();
/** A message to everybody who plays. */
export const say = (game, message) => fetch(`${PAGE}/api/broadcast`, { method: "POST", headers: { authorization: `Bearer ${keyOf(game)}`, "content-type": "application/json" }, body: JSON.stringify({ message }), signal: AbortSignal.timeout(4000) }).then(({ ok, status }) => { if (!ok) throw new Error(`The message wasn't sent: ${status}`); });
export function openConsole({ BrowserWindow, game, icon }) {
  if (window) { window.show(); return window.focus(); }
  window = new BrowserWindow({ width: 1100, height: 760, minWidth: 700, minHeight: 480, title: "DominionPS console", icon, backgroundColor: "#151619" });
  window.setMenu(null);
  const page = window.webContents;
  page.setWindowOpenHandler(() => ({ action: "deny" }));
  page.on("dom-ready", () => { page.insertCSS(ONLY); page.executeJavaScript('document.querySelector("#tab-players")?.click()').catch(() => {}); });
  window.on("page-title-updated", (event) => event.preventDefault());
  window.on("closed", () => { window = null; });
  return window.loadURL(`${PAGE}/?token=${encodeURIComponent(keyOf(game))}`);
}
