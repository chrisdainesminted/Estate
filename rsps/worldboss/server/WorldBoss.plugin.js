/** The world bosses. Solgrim, the black dragon, sleeps on the Fallen throne until enough bosses have been killed. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Place = require("./Place.WorldBoss");
const Solgrim = require("./Solgrim.WorldBoss");
const { Sleep } = require("./Wake.WorldBoss");
const Board = require("./Board.WorldBoss");
const Loot = require("./Loot.WorldBoss");

/** From how many tiles away he is seen. */
const SEEN = 40;
/** Ticks between the news that he wakes and his coming, so that everybody can get there. */
const COMES = 100;
/** Whose sky somebody is under. The next place may put up its own before this one takes its down (home/server/Home.plugin.js). */
const SKY = "sky2010:over";
let api, sleep, fight = null, coming = false;

const players = () => [...api.core.World.getPlayers()].filter((player) => player?.isRegistered?.() && !player.isPlayerBot?.());
function everybody(text) { for (const player of players()) player.getPacketSender().sendTypedMessage(api.core.ChatType.BROADCAST, text); }

function wake() {
  if (fight || coming) return;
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
  const best = Loot.share(over);
  everybody(`Solgrim has fallen! Most of the damage was done by ${best.join(", ")}.`);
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
    sleep = new Sleep("solgrim", { online: () => players().length, wake, tell: (left) => everybody(`Solgrim stirs in his sleep. ${left} more boss kills will wake him.`) });
    Board.makeWindow(api);
    Solgrim.attach(api);
    Loot.attach(api);
    const zone = { ...Place.ZONE, levels: [0] };
    api.onZoneEnter(zone, arrive);
    api.onZoneExit(zone, leave);
    api.onCustomEvent("prestige2010:killed", () => sleep.kill());
    api.onCustomEvent("worldboss2010:standing", (query) => Object.assign(query, { awake: Boolean(fight), coming, kills: sleep.kills, needed: sleep.needed }));
    // Any player may fight him at the same time as the others.
    api.onServerStartup(() => { if (sleep.awake) wake(); });
    api.registerCommand("solgrim", ({ player }) => { if (fight || coming) player.sendMessage("Solgrim is awake already."); else sleep.rouse(); }, core.PlayerRights.DEVELOPER, "Wakes Solgrim.");
  },
};
