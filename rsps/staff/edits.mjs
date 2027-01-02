/** What kicking, muting and banning for lower staff changes in the game's own commands: [file, [[from, to]…]]. */
const ask = (name, command) => `require("../imported/staff/Rules.Staff").refused(PluginManager.getCoreApi(), player, ${name}, ${command})`;
const rank = (command, handler, words, to) => [`api.registerCommand("${command}", ${handler}, PlayerRights.OWNER, "${words}");`, `api.registerCommand("${command}", ${handler}, PlayerRights.${to}, "${words}");`];

export const STAFF_EDITS = [["server/plugins/commands/AdminCommands.plugin.js", [
  rank("kick", "kickCommand", "Disconnect player", "MODERATOR"),
  rank("mute", "accountPunishmentCommand", "Mute player", "MODERATOR"),
  rank("unmute", "accountPunishmentCommand", "Unmute player", "MODERATOR"),
  rank("ban", "accountPunishmentCommand", "Ban player", "ADMINISTRATOR"),
  rank("unban", "accountPunishmentCommand", "Unban player", "ADMINISTRATOR"),
  ['  else if (!target) player.sendMessage(`Player ${name} is not online.`);\n  else {\n    target.requestLogout();',
    `  else if (!target) player.sendMessage(\`Player \${name} is not online. Use ::kick player.\`);\n  else if (!${ask("name", '"kick"')}) {\n    target.requestLogout();`],
  ["    player.sendMessage(`Player ${name} does not exist.`);\n    return true;\n  }\n",
    `    player.sendMessage(\`Player \${name} does not exist. Use ::\${command} player.\`);\n    return true;\n  }\n  if (${ask("name", "command")}) return true;\n`],
  // By address: nobody of the same rank or higher may be standing at it, and it is never your own.
  ['  const status = mute ? "muted" : "banned";\n  const active = mute ? PlayerPunishment.IPMuted(address) : PlayerPunishment.IPBanned(address);\n',
    `  const there = target ? [target.getUsername()] : [];\n  World.getPlayers().forEach((other) => { if (other && PlayerPunishment.canonicalIP(other.getHostAddress()) === address) there.push(other.getUsername()); });\n  if (address === PlayerPunishment.canonicalIP(player.getHostAddress())) there.push(player.getUsername());\n  if (there.some((name) => ${ask("name", "command")})) return true;\n  const status = mute ? "muted" : "banned";\n  const active = mute ? PlayerPunishment.IPMuted(address) : PlayerPunishment.IPBanned(address);\n`],
  ["      target.getPacketSender().sendExit();\n", `      if (${ask("targetName", '"exit"')}) return true;\n      target.getPacketSender().sendExit();\n`],
]]];
