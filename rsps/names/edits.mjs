/** What names over players' heads, and titles after them in the chat, change in TSPS's game page: [file, [[from, to]…]]. */
const HEAD = "        playerDefaultHeightTiles: number | undefined,\n    ): void {\n\n", REST = "        if (output.length >= maxEntries) return;\n        if (!host.shouldRenderPlayerIndex(index)) return;";
export const NAME_EDITS = [
  // Everything players say over their heads goes through here, for both ways of drawing.
  ["client/render/render/overlays3.ts", [
    ['import { OverheadTextOverlay } from "../../ui/devoverlay/OverheadTextOverlay";', 'import { appendName } from "../../game/plugins/names2010/names";\nimport { OverheadTextOverlay } from "../../ui/devoverlay/OverheadTextOverlay";'],
    [HEAD + REST, `${HEAD}        appendName(host, index, output, maxEntries, RENDER_CONSTANTS.PLAYER_FOOTPRINT_RADIUS, playerDefaultHeightTiles);\n${REST}`],
  ]],
  // The chat asks for a name's title right before the colon after it. Its menus (Add friend, Message) keep the bare name, and so do private messages.
  ["client/rs/cs2/runeliteScripts.ts", [
    ["    [...RUNELITE_BANK_SCRIPTS, ...RUNELITE_CHAT_SCRIPTS].map((s) => [s.id, s]),\n",
      `    [...RUNELITE_BANK_SCRIPTS, ...RUNELITE_CHAT_SCRIPTS.map((s) => (s.name === "ChatBuilder" ? { ...s, source: s.source.replace(/(?<!sconst +"(?:From|To) "\\n)( +oload +19\\n)(?= +sconst +":"\\n)/g, '$1   sconst "chatTitle"\\n   runelite_callback\\n') } : s))].map((s) => [s.id, s]),\n`],
  ]],
];
