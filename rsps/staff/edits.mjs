/** What kicking, muting and banning for lower staff changes in the game's own commands: [file, [[from, to]…]]. */
const ask = (name, command) => `require("../imported/staff/Rules.Staff").refused(PluginManager.getCoreApi(), player, ${name}, ${command})`;
const rank = (command, handler, words, to) => [`api.registerCommand("${command}", ${handler}, PlayerRights.OWNER, "${words}");`, `api.registerCommand("${command}", ${handler}, PlayerRights.${to}, "${words}");`];

export const STAFF_EDITS = [["server/plugins/commands/AdminCommands.plugin.js", [
  rank("kick", "kickCommand", "Disconnect player", "MODERATOR"),
  rank("mute", "accountPunishmentCommand", "Mute player", "MODERATOR"),
  // ::permamute is a mute that also counts in clan chat.
  ((([from, to]) => [from, `${to}\n    api.registerCommand("permamute", accountPunishmentCommand, PlayerRights.MODERATOR, "Mute player, also in clan chat");`])(rank("unmute", "accountPunishmentCommand", "Unmute player", "MODERATOR"))),
  ['  const status = mute ? "muted" : "banned";\n  const active = PlayerPunishment[status](name);\n',
    '  const status = command === "permamute" ? "permamuted" : mute ? "muted" : "banned";\n  const active = PlayerPunishment[status](name);\n'],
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
]], ["server/src/main/typescript/elvarg/util/PlayerPunishment.ts", [
  ["    public static AccountsMuted: string[] = [];\n", "    public static AccountsMuted: string[] = [];\n    /** Muted everywhere: these can't talk in clan chat either. All of them are in AccountsMuted too. */\n    public static AccountsPermamuted: string[] = [];\n"],
  ['        PlayerPunishment.AccountsMuted = PlayerPunishment.AccountsMuted.map(PlayerPunishment.accountName);\n',
    '        PlayerPunishment.AccountsMuted = PlayerPunishment.AccountsMuted.map(PlayerPunishment.accountName);\n        PlayerPunishment.AccountsPermamuted = [];\n        PlayerPunishment.initializeList(PlayerPunishment.MUTE_DIRECTORY, "Permamutes", PlayerPunishment.AccountsPermamuted);\n        PlayerPunishment.AccountsPermamuted = PlayerPunishment.AccountsPermamuted.map(PlayerPunishment.accountName);\n'],
  ["    public static banned(player: string): boolean {\n", `    public static permamute(p: string) {
        p = Misc.formatPlayerName(p.toLowerCase());
        if (!this.AccountsPermamuted.includes(p)) {
            this.addToFile(\`\${this.MUTE_DIRECTORY}Permamutes.txt\`, p);
            this.AccountsPermamuted.push(p);
        }
        if (!this.muted(p)) this.mute(p);
    }

    public static permamuted(player: string): boolean {
        return this.AccountsPermamuted.includes(Misc.formatPlayerName(player.toLowerCase()));
    }

    public static banned(player: string): boolean {
`],
  ["        this.AccountsMuted = this.AccountsMuted.filter(p => p !== player);\n", `        this.AccountsMuted = this.AccountsMuted.filter(p => p !== player);
        if (this.permamuted(player)) this.deleteFromFile(\`\${this.MUTE_DIRECTORY}Permamutes.txt\`, player, PlayerPunishment.accountName);
        this.AccountsPermamuted = this.AccountsPermamuted.filter(p => p !== player);
`],
// A mute stops public chat, friends chat, yelling and private messages. Clan chat and a Group Ironman group's own chat go on.
]], ["server/plugins/interface/FriendsChatManager.js", [
  ["    static allowChat(player, text) {\n        if (PlayerPunishment.muted(player.getUsername()) ||", "    static allowChat(player, text, clan = false) {\n        if (PlayerPunishment[clan ? \"permamuted\" : \"muted\"](player.getUsername()) ||"],
]], ...["interface/clans/Clans.plugin.js", "modes/groupironman/Chat.GroupIronman.js"].map((file) => [`server/plugins/${file}`, [
  ["FriendsChatManager.allowChat(player, text)) return;", "FriendsChatManager.allowChat(player, text, true)) return;"],
]])];
