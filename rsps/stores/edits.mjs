/** What the player stores change in TSPS's own files: [file, [[from, to]…]]. The game's exchange, which made up buyers and sellers, hands over to them. */
const ask = (more = "") => `  const stores = { player${more}, handled: false };\n  pluginApi.emitCustomEvent("stores2010:open", stores);\n  if (stores.handled) return true;\n`;
export const STORE_EDITS = [["server/plugins/interface/GrandExchange.plugin.js", [
  ["  if (pin.locked) return true;\n  if ([GE, GE_HISTORY, GE_COLLECT].includes(player.getInterfaceId())) {\n    player.getPacketSender().sendInterfaceRemoval();\n    historyOpen.delete(player);\n  }\n  if (player.busy()) {\n    player.sendMessage(\"Finish what you are doing before opening the Grand Exchange.\");",
    `  if (pin.locked) return true;\n${ask()}  if ([GE, GE_HISTORY, GE_COLLECT].includes(player.getInterfaceId())) {\n    player.getPacketSender().sendInterfaceRemoval();\n    historyOpen.delete(player);\n  }\n  if (player.busy()) {\n    player.sendMessage("Finish what you are doing before opening the Grand Exchange.");`],
  // What the old exchange still owes somebody can be collected as before.
  ["  if (pin.locked) return true;\n  const sender = player.getPacketSender();\n  if ([GE, GE_HISTORY, GE_COLLECT]", `  if (pin.locked) return true;\n  if (!Object.keys(completedOffers(player)).length) {\n  ${ask(", mine: true").replaceAll("\n  ", "\n    ")}  }\n  const sender = player.getPacketSender();\n  if ([GE, GE_HISTORY, GE_COLLECT]`],
  ["History\": openHistory });", "History\": openGrandExchange });"],
]]];
