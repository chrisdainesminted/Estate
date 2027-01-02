// So that checking your task also says how your contract stands: the gem, ring and helmet, and a master's Assignment.
const SLAYER = "server/plugins/skills/slayer";
export const CONTRACT_EDITS = [
  [`${SLAYER}/Checks.Slayer.js`, [["  remote(player);\n}", "  api.emitCustomEvent(\"contracts2010:checked\", { player });\n  remote(player);\n}"]]],
  [`${SLAYER}/Masters.Slayer.js`, [["  spokeTo(event.player, master);\n  if (master.id === MORTIMER", "  spokeTo(event.player, master);\n  api.emitCustomEvent(\"contracts2010:checked\", { player: event.player });\n  if (master.id === MORTIMER"]]],
];
