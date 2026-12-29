/**
 * The website of the world: its lists and news come straight out of the game, and an account made there works in it. It
 * listens where the game does, on port 8080 (WEBSITE_PORT), so on its own computer only until that is changed.
 */
const fs = require("fs"), path = require("path");
const Boards = require("./Boards.Website"), Book = require("./Book.Website"), Http = require("./Http.Website"), Moments = require("./Moments.Website");
const Saves = require("./Saves.Website"), Signup = require("./Signup.Website"), Facts = require("./Facts.Website"), { limit } = require("./Limits.Website");

const HOME = path.join(process.cwd(), "data", "website"), PORT = Number(process.env.WEBSITE_PORT) || 8080, HOST = process.env.WEBSOCKET_BIND_HOST || "127.0.0.1";
const PAGES = /^\/(leaderboard|player\/[^/]+|signup|guides|news|rules)?$/;
let api, core, book, saves, site, signup, facts;

const isReal = (player) => Boolean(player?.isPlayer?.()) && !player.isPlayerBot?.();
const isStaff = (player) => (player.getRights?.()?.getId?.() ?? player.getRights?.()?.id ?? 0) > 0;
const isShown = (player) => isReal(player) && !isStaff(player);
const here = () => [...core.World.getPlayers()].filter((player) => player && isShown(player) && player.isRegistered());
const same = (name) => (player) => player.name.toLowerCase() === String(name ?? "").toLowerCase();

const now = () => ({ online: here().length, names: here().slice(0, 40).map((player) => player.getDisplayName()), moments: book.moments(), discord: Boolean(book.discord()), game: Number(process.env.PORT) || 3000 });
function look({ name }) {
  const all = saves.players(), player = all.find(same(name));
  if (!player) return undefined;
  const { key, ...said } = player;
  return { ...said, ranks: Boards.ranks(all, player, facts.skills), online: here().some((one) => one.getDisplayName().toLowerCase() === said.name.toLowerCase()) };
}
function find({ q = "" }) {
  const want = q.trim().toLowerCase().slice(0, 12);
  if (!want) return [];
  return saves.players().filter(({ name }) => name.toLowerCase().includes(want)).sort((a, b) => a.name.toLowerCase().indexOf(want) - b.name.toLowerCase().indexOf(want) || a.name.localeCompare(b.name)).slice(0, 8).map(({ name, icon, total }) => ({ name, icon, total }));
}

function open() {
  if (!fs.existsSync(path.join(HOME, "page/index.html"))) return void console.warn("[website] Its pages aren't there. Run the installer again.");
  const store = core.GameConstants.PLAYER_PERSISTENCE, at = store?.constructor?.DATABASE_PATH;
  if (!at) return void console.warn("[website] It needs the players kept in SQLite.");
  book = Book.open(path.join(path.dirname(at), "website.json"));
  saves = Saves.open(at);
  facts = Facts.make(core);
  signup = Signup.make(core, book, (name) => Boolean(api.getPlayerPunishment?.()?.banned(name)));
  const names = limit(60, 60_000);
  site = Http.make({
    folder: path.join(HOME, "page"), pages: (one) => PAGES.test(one), leave: (one) => (one === "/discord" ? book.discord() ?? "/?discord=soon" : null),
    ask: {
      now, facts: () => facts, player: look, find,
      board: (question) => Boards.board(saves.players(), question, facts.skills),
      free: ({ name = "" }, address) => { if (names.full(address)) return { no: null }; names.count(address); return { no: signup.taken(name) }; },
    },
    take: { signup: (form, address) => signup.signUp(form, address) },
  });
  site.server.on("error", (error) => console.error(`[website] It can't open: ${error.message}`));
  site.server.listen(PORT, HOST, () => console.log(`[website] http://${HOST === "127.0.0.1" ? "localhost" : HOST}:${PORT} — invite code for new players: ${book.code()}`));
}
function tell(player, side, text) {
  if (!book) return;
  const icon = saves.players().find(same(player.getDisplayName()))?.icon ?? null, moment = { at: Date.now(), name: player.getDisplayName(), icon, side, text };
  book.add(moment);
  site.tell("moment", moment);
}
const count = () => queueMicrotask(() => { if (site) site.tell("online", { online: here().length }); });

/** `::invite` shows the code, `::invite new` makes another one. */
function invite({ player, args = [] }) {
  if (!book) return player.sendMessage("The website isn't open."), true;
  const fresh = args[0] === "new";
  player.sendMessage(`${fresh ? "The old code is gone. The new" : "The"} invite code is <col=a00000>${fresh ? book.renew() : book.code()}</col>. Players need it to sign up on the website.`);
  return true;
}
function discord({ player, args = [] }) {
  if (!book) return player.sendMessage("The website isn't open."), true;
  if (args[0]) player.sendMessage(book.setDiscord(args[0]) ? "The website's Discord button goes there now." : "That isn't a Discord invite. It looks like https://discord.gg/something.");
  else player.sendMessage(book.discord() ?? "The website has no Discord link yet: ::discord https://discord.gg/something");
  return true;
}

module.exports = {
  name: "Website",
  description: "The world's own website: leaderboard, player pages, sign-up and what is happening now.",
  register(given) {
    api = given;
    core = api.core;
    Moments.register(api, { shown: isShown, tell });
    api.onPlayerLogin(count);
    api.onPlayerLogout(count);
    api.onCustomEvent("modes2010:wanted", (asked) => { asked.wanted ??= book?.chosen(core.DisplayNames.key(asked.player.getUsername())) ?? null; });
    api.onCustomEvent("modes2010:chosen", ({ player }) => {
      const key = core.DisplayNames.key(player.getUsername());
      if (book?.chosen(key)) { book.forget(key); if (isShown(player)) tell(player, "skill", "started playing"); }
    });
    api.registerCommand("invite", invite, core.PlayerRights.ADMINISTRATOR, "Show the website's invite code, or make a new one with ::invite new");
    api.registerCommand("discord", discord, core.PlayerRights.ADMINISTRATOR, "See or set where the website's Discord button goes");
    api.onServerStartup(open);
    api.onServerShutdown(() => { site?.close(); saves?.close(); site = saves = book = undefined; });
  },
};
