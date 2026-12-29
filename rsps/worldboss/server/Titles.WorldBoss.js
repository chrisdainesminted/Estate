/** Who was often among the best three against a world boss gets a title: after their name in the chat. */
const { TITLE } = require("./Rules.WorldBoss");

const KILLS = "worldboss2010:kills", HIDES = "worldboss2010:hides-title", CHANNEL = "worldboss2010:titles";
let api = null;

const isReal = (player) => Boolean(player?.isRegistered?.()) && !player.isPlayerBot?.();
const killsOf = (player) => player.getAttribute(KILLS) ?? 0;
const has = (player) => killsOf(player) >= TITLE.kills;
const shows = (player) => has(player) && !player.getAttribute(HIDES);

/** Tells every game page who has one: { name: title }. */
function tell(only) {
  const players = [...api.core.World.getPlayers()].filter(isReal), titles = Object.fromEntries(players.filter(shows).map((player) => [player.getDisplayName(), TITLE.name]));
  for (const player of only ? [only] : players) player.getSession()?.sendClientPacket?.(api.core.encodePluginMessage(CHANNEL, titles));
}
/** One more time among the best three. */
function count(player) {
  const kills = killsOf(player) + 1;
  player.setAttribute(KILLS, kills);
  if (kills < TITLE.kills) player.sendMessage(`<col=b08000>You were one of the best three! That makes ${kills} of ${TITLE.kills} for the title ${TITLE.name}.</col>`);
  else if (kills > TITLE.kills) player.sendMessage(`<col=b08000>You were one of the best three! That makes ${kills.toLocaleString("en")} times.</col>`);
  else {
    player.sendMessage(`<col=b08000>You were one of the best three for the ${kills}th time. You are now ${player.getDisplayName()} the ${TITLE.name}! You can switch it off in your journal, under Icons.</col>`);
    for (const other of api.core.World.getPlayers()) if (isReal(other) && other !== player) other.getPacketSender().sendTypedMessage(api.core.ChatType.BROADCAST, `${player.getDisplayName()} has earned the title ${TITLE.name}!`);
    tell();
  }
}
function attach(given) {
  api = given;
  api.persistAttribute(KILLS, 0);
  api.persistAttribute(HIDES, false);
  api.onCustomEvent("worldboss2010:title", (query) => Object.assign(query, { ...TITLE, done: killsOf(query.player), has: has(query.player), shows: shows(query.player) }));
  api.onCustomEvent("worldboss2010:switch-title", ({ player }) => {
    if (!has(player)) return void player.sendMessage(`The title ${TITLE.name} is for players who were among the best three against Solgrim ${TITLE.kills} times. You have done that ${killsOf(player)} times.`);
    player.setAttribute(HIDES, !player.getAttribute(HIDES));
    tell();
  });
  api.onPlayerLogin(({ player }) => queueMicrotask(() => { if (isReal(player)) { if (shows(player)) tell(); else tell(player); } }));
}

module.exports = { attach, count, tell, KILLS };
