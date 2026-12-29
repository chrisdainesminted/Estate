/** Who was often among the best three against a world boss gets a title: after their name in the chat. With more than one they choose. */
const { BOSSES, SOLGRIM } = require("./Rules.WorldBoss");

const NONE = "none", WEARS = "worldboss2010:wears-title", CHANNEL = "worldboss2010:titles";
const KILLS = (boss) => (boss === SOLGRIM ? "worldboss2010:kills" : `worldboss2010:kills-${boss.key}`);
let api = null;

const isReal = (player) => Boolean(player?.isRegistered?.()) && !player.isPlayerBot?.();
const killsOf = (player, boss) => player.getAttribute(KILLS(boss)) ?? 0;
const has = (player, boss) => Boolean(boss.title.name) && killsOf(player, boss) >= boss.title.kills;
const owned = (player) => BOSSES.filter((boss) => has(player, boss));
/** The boss whose title shows, or undefined. Until they choose, it is the first they got. */
function shown(player) {
  const mine = owned(player), choice = player.getAttribute(WEARS);
  return choice === NONE ? undefined : mine.find(({ key }) => key === choice) ?? mine[0];
}

/** Tells every game page who has one: { name: { name, colour } }. */
function tell(only) {
  const players = [...api.core.World.getPlayers()].filter(isReal), titles = Object.fromEntries(players.flatMap((player) => { const boss = shown(player); return boss ? [[player.getDisplayName(), { name: boss.title.name, colour: boss.title.colour }]] : []; }));
  for (const player of only ? [only] : players) player.getSession()?.sendClientPacket?.(api.core.encodePluginMessage(CHANNEL, titles));
}
/** One more time among the best three against `boss`. */
function count(player, boss) {
  const { title, colour, name } = boss, kills = killsOf(player, boss) + 1, say = (text) => player.sendMessage(`<col=${colour}>You were one of the best three${text}</col>`);
  player.setAttribute(KILLS(boss), kills);
  if (!title.name || kills > title.kills) say(` against ${name}! That makes ${kills.toLocaleString("en")} time${kills === 1 ? "" : "s"}.`);
  else if (kills < title.kills) say(`! That makes ${kills} of ${title.kills} for the title ${title.name}.`);
  else {
    say(` for the ${kills}th time. You are now ${player.getDisplayName()} the ${title.name}! You can switch it off in your journal, under Icons.`);
    for (const other of api.core.World.getPlayers()) if (isReal(other) && other !== player) other.getPacketSender().sendTypedMessage(api.core.ChatType.BROADCAST, `${player.getDisplayName()} has earned the title ${title.name}!`);
    tell();
  }
}
/** What the journal shows: the title they wear, or the one they are nearest to: { name, colour, kills, done, has, shows, owns }. */
function standing(player) {
  const mine = owned(player), named = BOSSES.filter(({ title }) => title.name), part = (boss) => killsOf(player, boss) / boss.title.kills;
  const boss = shown(player) ?? mine[0] ?? named.reduce((best, one) => (part(one) > part(best) ? one : best));
  return { ...boss.title, done: killsOf(player, boss), has: mine.length > 0, shows: Boolean(shown(player)), owns: mine.length };
}
/** On to the next of theirs, and after the last to none. */
function next(player) {
  const mine = owned(player);
  if (!mine.length) {
    for (const boss of BOSSES) if (boss.title.name) player.sendMessage(`The title ${boss.title.name} is for players who were among the best three against ${boss.name} ${boss.title.kills} times. You have done that ${killsOf(player, boss)} times.`);
    return;
  }
  const now = shown(player);
  player.setAttribute(WEARS, now ? mine[mine.indexOf(now) + 1]?.key ?? NONE : mine[0].key);
  tell();
}
function attach(given) {
  api = given;
  for (const boss of BOSSES) api.persistAttribute(KILLS(boss), 0);
  api.persistAttribute(WEARS, null);
  api.onCustomEvent("worldboss2010:title", (query) => Object.assign(query, standing(query.player)));
  api.onCustomEvent("worldboss2010:switch-title", ({ player }) => next(player));
  api.onPlayerLogin(({ player }) => queueMicrotask(() => { if (isReal(player)) { if (shown(player)) tell(); else tell(player); } }));
}

module.exports = { attach, count, tell, KILLS };
