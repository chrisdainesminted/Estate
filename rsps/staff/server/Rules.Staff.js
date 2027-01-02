/**
 * Who may kick, mute and ban whom: only somebody of a lower rank, never yourself. Ranks are the game's ids, from 0 for a player to 4 for a developer.
 * The game's own commands ask here (edits.mjs). No game code: the world is handed in.
 */
const may = (actor, target, self) => !self && target < actor;

/** Every name of the account this one belongs to: a ban meets them all, and one of them may be the staff's. */
function namesOf({ Accounts }, name) {
  const account = Accounts.accountOf(name);
  return [name, ...(account ? Accounts.charactersOf(account).map((one) => one.name) : [])];
}

/** The highest rank any of these names has, online or saved. */
function rankOf({ World, GameConstants }, names) {
  const saves = GameConstants.PLAYER_PERSISTENCE, profiles = [...new Set(["main", GameConstants.WORLD_PROFILE ?? "main"])];
  return Math.max(0, ...names.flatMap((name) => {
    const online = World.getPlayerByName(name);
    const saved = profiles.filter((profile) => saves.exists(name, profile)).map((profile) => saves.load(name, profile));
    return [online, ...saved].map((one) => one?.getRights?.()?.getId?.() ?? one?.rights?.id ?? 0);
  }));
}

/** True, and says why, when `player` may not use ::command on this name. Every use goes in the server's log. */
function refused(core, player, name, command) {
  const names = namesOf(core, name), keys = names.map((one) => core.DisplayNames.key(one));
  const self = keys.includes(core.DisplayNames.key(player.getUsername()));
  const no = !may(player.getRights().getId(), self ? 0 : rankOf(core, names), self);
  console.info(`[staff] ${player.getUsername()} used ::${command} on ${name}${no ? " (refused)" : ""}`);
  if (no) player.sendMessage(self ? `You can't use ::${command} on yourself.` : `You can't use ::${command} on ${name}. Their rank is not below yours.`);
  return no;
}

module.exports = { may, refused };
