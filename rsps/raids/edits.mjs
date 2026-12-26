/** What changes in the game's own raids: [the file, [[text it has, text it gets], ...]]. */
export const RAID_EDITS = [
  // "Make party" puts you in your own chat-channel when you are in none. server/Raids.plugin.js does that.
  ["server/plugins/minigames/cox/Lobby.ChambersOfXeric.js", [[
    "function makeParty(player) {\n  const channel",
    "function makeParty(player) {\n  Shared.api().emitCustomEvent(\"raids2010:channel\", { player });\n  const channel",
  ]]],
  // The Theatre of Blood's board and door work at once, without a talk with the Mysterious Stranger first.
  ["server/plugins/minigames/tob/Lobby.TheatreOfBlood.js", [[
    "function hasMetStranger(player) {\n",
    "function hasMetStranger(player) {\n  return true;\n",
  ]]],
  // The Olm's floor changes all the time, and each change had the game page build the room again, on top of the
  // builds still waiting. After the fight those came first, so the next place stayed black for minutes. Now the
  // changes made during a build wait for its end, and are built together.
  ["client/render/render/instance.ts", [[
    "            if (!host.instanceActive || !host.instanceTemplateChunks) return;\n",
    "            if (!host.instanceActive || !host.instanceTemplateChunks) return;\n            if (host.instanceBuildsInFlight > 0) return host.scheduleInstanceLocRebuild();\n",
  ]]],
  // A build that is still waiting starts over by itself when something changed: it needs no second one beside it.
  ["client/render/render/locs2.ts", [[
    "            const batch = Array.from(host.pendingLocReloadMaps.values());\n",
    "            const building = new Set(Array.from(host.pendingLocReloadBatches.values(), ({ pendingMapIds }) => [...pendingMapIds]).flat());\n            const batch = Array.from(host.pendingLocReloadMaps.values()).filter((map) => !building.has(getMapSquareId(map.mapX, map.mapY)));\n",
  ]]],
];
