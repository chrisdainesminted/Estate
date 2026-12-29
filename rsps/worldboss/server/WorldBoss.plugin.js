/** The world bosses. Solgrim, the black dragon, sleeps on the Fallen throne until enough bosses have been killed. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Place = require("./Place.WorldBoss");
const Solgrim = require("./Solgrim.WorldBoss");
const { Sleep, load, save } = require("./Wake.WorldBoss");
const { Owed } = require("./Owed.WorldBoss");
const { Vault } = require("./Vault.WorldBoss");
const Casket = require("./Casket.WorldBoss");
const Titles = require("./Titles.WorldBoss");
const Board = require("./Board.WorldBoss");
const Loot = require("./Loot.WorldBoss");
const { CASKET } = require("./Rules.WorldBoss");

/** From how many tiles away he is seen. */
const SEEN = 40;
/** Ticks between the news that he wakes and his coming, so that everybody can get there. */
const COMES = 100;
/** Whose sky somebody is under. The next place may put up its own before this one takes its down (home/server/Home.plugin.js). */
const SKY = "sky2010:over";
/** Ticks between his end and the stairs: his body is gone by then. */
const OPENS = 3;
let api, sleep, vault, fight = null, coming = false, waits = false;

const players = () => [...api.core.World.getPlayers()].filter((player) => player?.isRegistered?.() && !player.isPlayerBot?.());
function everybody(text) { for (const player of players()) player.getPacketSender().sendTypedMessage(api.core.ChatType.BROADCAST, text); }

function wake() {
  if (fight || coming) return;
  // Everybody still has their time in the vault first.
  if (vault.open) { waits = true; return; }
  coming = true;
  everybody("Solgrim is waking! He comes to the Fallen throne in one minute. It's under World bosses, in the B teleports.");
  Common.later(COMES, begin);
}
function begin() {
  coming = false;
  if (fight) return;
  everybody("Solgrim is awake on the Fallen throne! He is under World bosses, in the B teleports.");
  fight = new Solgrim.Fight({ ended, players });
}
function ended(over, beaten) {
  fight = null;
  sleep.rest();
  if (!beaten) { everybody("Nobody could beat Solgrim, and he sleeps again."); return; }
  const best = Loot.share(over.damage);
  everybody(`Solgrim has fallen! ${best.length ? `Most of the damage was done by ${best.join(", ")}.` : ""}`.trim());
  Common.later(OPENS, () => {
    vault.begin();
    for (const player of players()) if (Loot.waits(player)) player.sendMessage("<col=b08000>A staircase opens under the throne. Go down within five minutes: your casket is waiting. Whatever you leave behind goes to your bank.</col>");
  });
}
/** The stairs under the throne are closed again. */
function closed() {
  Loot.forgotten();
  if (waits) { waits = false; wake(); }
}

function arrive({ player }) {
  player.setAttribute(SKY, "throne");
  player.getPacketSender().sendCameraSkybox(fight?.dark ? Place.ECLIPSE : Place.SKY);
  player.setNpcViewDistance(SEEN);
  if (fight) fight.board(player);
  else if (coming) player.sendMessage("The ground trembles. Solgrim will be here any moment.");
  else player.sendMessage(`Solgrim sleeps. ${sleep.kills} of the ${sleep.needed} boss kills that wake him are done, by all players together.`);
}
function leave({ player }) {
  if (player.getAttribute(SKY) === "throne") {
    player.getPacketSender().sendCameraSkybox(-1);
    player.setNpcViewDistance(null);
  }
  Board.hide(player);
}

module.exports = {
  name: "WorldBoss",
  description: "World bosses that all players wake together: Solgrim, on the Fallen throne.",
  register(given) {
    api = given;
    Common.init(api);
    const { core } = api;
    const all = load(), owed = new Owed(all, save), window = Casket.make((player) => Loot.take(player));
    vault = new Vault({ lid: Place.LID, loot: { waits: Loot.waits, open: Loot.openVault }, players, shut: closed });
    sleep = new Sleep("solgrim", { all, online: () => players().length, wake, tell: (left) => everybody(`Solgrim stirs in his sleep. ${left} more boss kills will wake him.`) });
    Board.makeWindow(api);
    Solgrim.attach(api);
    Loot.attach(api, { owed, window });
    Titles.attach(api);
    window.panel.register(api);
    Common.everyTick(() => { window.watch(); });
    const zone = { ...Place.ZONE, levels: [0] };
    api.onZoneEnter(zone, arrive);
    api.onZoneExit(zone, leave);
    api.onZoneEnter({ ...Place.VAULT_ZONE, levels: [0] }, ({ player }) => vault.arrive(player));
    api.onBeforeObjectInteraction((event) => { if (vault.use(event.player, event.objectId)) event.handled = true; });
    api.onItemAction((event) => {
      if (event.itemId !== CASKET.item || event.option !== "Open") return;
      event.handled = true;
      Loot.openOwn(event.player, event.slot);
    });
    api.onPlayerLogin(({ player }) => queueMicrotask(() => { if (player.isRegistered() && !player.isPlayerBot?.()) Loot.back(player, vault.open); }));
    api.onCustomEvent("prestige2010:killed", () => sleep.kill());
    api.onCustomEvent("worldboss2010:standing", (query) => Object.assign(query, { awake: Boolean(fight), coming, kills: sleep.kills, needed: sleep.needed }));
    // Any player may fight him at the same time as the others.
    api.onServerStartup(() => { if (sleep.awake) wake(); });
    api.registerCommand("solgrim", ({ player }) => { if (fight || coming) player.sendMessage("Solgrim is awake already."); else sleep.rouse(); }, core.PlayerRights.DEVELOPER, "Wakes Solgrim.");
  },
};
