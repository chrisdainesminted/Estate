/** What relics and achievements change in TSPS's own files: [file, [[from, to]…]]. */
const asks = (up) => `require("${up}imported/relics/Has.Relics.js")`;
/** A clue scroll in the hands of a Clue Master: every step is done, and what is left is the casket. */
const FINISH = `/** The relic Clue Master: every step that is left, at once. Answers whether it did. */
function finishAll(player, slot) {
  if (!${asks("../../")}(core, player, "clue-master")) return false;
  for (let trail = stateOf(player, slot); trail; trail = stateOf(player, slot)) {
    const last = trail.state.completed + 1 >= trail.state.length;
    if (!advance(player, trail, Math.random, {}, last) || last) break;
  }
  return true;
}

`;
const FINISH_BEGINNER = `/** The relic Clue Master: every step that is left, at once. Answers whether it did. */
function finishAll(player, item, slot) {
  if (!${asks("../../")}(core, player, "clue-master")) return false;
  for (;;) {
    const state = stateOf(item, player), last = state.completed + 1 >= state.length;
    if (!advance(player, { item, slot, state }) || last) break;
  }
  return true;
}

`;
export const RELIC_EDITS = [
  ["server/plugins/treasuretrails/trails/Runtime.TreasureTrails.js", [
    ["function read(event) {\n", `${FINISH}function read(event) {\n`],
    ["  const trail = stateOf(event.player, event.slot);\n  event.player.setAttribute(LAST_READ_ATTRIBUTE,", "  const trail = stateOf(event.player, event.slot);\n  if (finishAll(event.player, event.slot)) return true;\n  event.player.setAttribute(LAST_READ_ATTRIBUTE,"],
  ]],
  ["server/plugins/treasuretrails/beginner/Runtime.BeginnerTreasureTrails.js", [
    ["function read(event) {\n", `${FINISH_BEGINNER}function read(event) {\n`],
    ["  const state = stateOf(item, event.player);\n  const step = data().byRow.get(state.row);\n  const sender", "  const state = stateOf(item, event.player);\n  if (finishAll(event.player, item, event.slot)) return true;\n  const step = data().byRow.get(state.row);\n  const sender"],
  ]],
  // Boss Hunter: half the kills for the doors of the God Wars.
  ["server/plugins/bosses/godwars/Chambers.GodWars.js", [[
    "    required: Common.data.essence.required,", `    required: Common.data.essence.required / (${asks("../../")}(Common.core, player, "boss-hunter") ? 2 : 1),`,
  ]]],
  ["server/plugins/bosses/nex/Prison.Nex.js", [[
    "    required: prison.essenceRequired,", `    required: prison.essenceRequired / (${asks("../../")}(Common.core, player, "boss-hunter") ? 2 : 1),`,
  ]]],
  // Golden Hands: skilling pets are half as common again.
  ["server/plugins/npcs/Pets.plugin.js", [[
    "  chance = Math.max(1, chance / skillingPetMultiplier());", `  chance = Math.max(1, chance / skillingPetMultiplier() / (${asks("../")}(pluginApi?.core ?? {}, player, "golden-hands") ? 1.5 : 1));`,
  ]]],
  // Fast Maker: mixing potions can be faster, as all other skills already can.
  ["server/plugins/skills/herblore/Mixing.Herblore.js", [
    ["const { actionExperience, scheduledTicks } = require", "const { actionExperience, actionInterval } = require"],
    ["wait = scheduledTicks(Common.api, player, Common.core.Skill.HERBLORE, recipe.ticks);", 'wait = actionInterval(Common.api, player, Common.core.Skill.HERBLORE, "mix", recipe.ticks);'],
  ]],
  // The journal's fourth tab is ours, and always there.
  ["server/plugins/achievements/adventurepaths/Progress.AdventurePaths.js", [["        enabled ? 1 : Common.eligible(player) ? 2 : 0,\n", "        1,\n"]]],
  ["server/plugins/achievements/adventurepaths/Journal.AdventurePaths.js", [["    api.onInterfaceActionClick(click);\n", "    // A click on the tab opens the relics' page (plugins/imported/relics).\n"]]],
  // Rune Well: spells on items ask what saves their runes, as fighting spells do.
  ["server/src/main/typescript/elvarg/net/packet/impl/MagicOnItemPacketListener.ts", [[
    "  private consumeRunes(player: any, costs: Item[]): void {\n", '  private consumeRunes(player: any, costs: Item[]): void {\n    const saving = { player, target: null, offensive: false, saved: false, message: null };\n    PluginManager.emitCustomEvent("magic:rune-saving", saving);\n    if (saving.saved) return;\n',
  ]]],
];
