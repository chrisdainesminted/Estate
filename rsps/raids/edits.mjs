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
  // The pyramid over the Tombs of Amascut stands open to all, not only after the quest Beneath Cursed Sands.
  ["server/plugins/quests/beneathcursedsands/Common.BeneathCursedSands.js", [[
    "sender.sendVarbit(VARBIT.TOA_ENTRANCE_OPEN, stage(player) >= STAGE.COMPLETE ? 1 : 0);",
    "sender.sendVarbit(VARBIT.TOA_ENTRANCE_OPEN, 1);",
  ]]],
  // Going in counts as the look at it that the quest asks for.
  ["server/plugins/quests/beneathcursedsands/Ruins.BeneathCursedSands.js", [[
    "        if (stage(player) >= STAGE.COMPLETE) return;\n        blockedEntry(player); handled = true; break;\n",
    "        if (stage(player) >= STAGE.NECROPOLIS && stage(player) <= STAGE.GUARD_SCENE) common.setFlag(player, \"INVESTIGATED_ENTRY\");\n        return;\n",
  ]]],
  // The spirit by the sarcophagus has forms with names, but its own is "null", and the chat box showed that.
  ["server/plugins/minigames/toa/Rewards.TombsOfAmascut.js", [[
    `new NpcDialogue(index, SPIRIT, text)`,
    `new NpcDialogue(index, SPIRIT, text, "Spirit")`,
  ]]],
  // The Gauntlet needs no quest and no talk first. A familiar has to stay outside it, like a pet.
  ["server/plugins/minigames/gauntlet/Lobby.Gauntlet.js", [[
    `  const quest = { player, key: "song_of_the_elves", complete: null };
  Shared.api().emitCustomEvent("quest:is-complete", quest);
  if (quest.complete !== true) {
    Shared.statement(player, "You need to complete Song of the Elves to enter the Gauntlet.");
    return true;
  }
  if (player.getAttribute(ATTR_SPOKEN_TO_BRYN) !== true) {
    Shared.npcSay(player, Shared.NPC.BRYN, BRYN.NOT_SPOKEN);
    return true;
  }
`,
    `  if (player.getAttribute("summoning2010:out")) {
    Shared.statement(player, "Your familiar can't come into the Gauntlet. Send it away first.");
    return true;
  }
`,
  ]]],
  // The way out of the Gauntlet asks in one line, and that one was cut off at both ends.
  ["server/plugins/minigames/gauntlet/Run.Gauntlet.js", [[
    "Are you sure you wish to exit the Gauntlet? All of your progress will be lost and you will start again upon re-entering.",
    "Leave the Gauntlet? You will lose all your progress.",
  ], [
    // The run says "you are dead" itself, so the death doesn't have to say it as well.
    "  api.onPlayerDeath(dieInRun);\n",
    "  api.onPlayerBeforeDeath?.((death) => { const run = runIn(death.player); if (run && !run.echo) death.announce = false; });\n  api.onPlayerDeath(dieInRun);\n",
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
