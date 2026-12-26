/**
 * The game modes and XP rates a player picks from. Change a rate's `times` to make the world
 * faster or slower. The rules of the Ironman modes themselves are the game's own.
 */
const MODES = [
  { id: "none", name: "Normal", item: "RUNE_SCIMITAR", lines: ["Play the way you like.", "Trade with everybody, use the Grand Exchange, and fight side by side."] },
  { id: "ironman", name: "Ironman", item: "IRONMAN_HELM", lines: ["You stand alone.", "No trading, no loot from other players, and no help with your kills. Everything you own, you earn yourself."] },
  { id: "hardcore", name: "Hardcore Ironman", item: "HARDCORE_IRONMAN_HELM", lines: ["An Ironman with one life.", "Die a dangerous death and you play on as a standard Ironman. Deaths inside the dungeons of Daemonheim are safe."] },
  { id: "ultimate", name: "Ultimate Ironman", item: "ULTIMATE_IRONMAN_HELM", lines: ["An Ironman without a bank.", "You carry all you own, and drop it all when you die."] },
  { id: "group", name: "Group Ironman", item: "GROUP_IRONMAN_HELM", lines: ["Ironmen together, two to five of you.", "Trade and share a storage inside your group only. You start on an island called The Node, where groups are made."] },
  { id: "group-hardcore", name: "Hardcore Group", item: "HARDCORE_GROUP_IRONMAN_HELM", lines: ["A group that shares its lives.", "Each dangerous death takes one from all of you. You start on an island called The Node, where groups are made."] },
];

/** From fastest to slowest. */
const RATES = [
  { id: "easy", name: "Easy", times: 50, line: "Fast levels. High-level bosses are never far away." },
  { id: "normal", name: "Normal", times: 10, line: "Quick enough to keep moving, slow enough to matter." },
  { id: "hard", name: "Hard", times: 1, line: "The original game's own speed. Every level is earned." },
];
const USUAL = { mode: "none", rate: "normal" };

/** Which modes each mode may still become once the game has begun: only something easier. */
const EASIER = { none: [], ironman: ["none"], hardcore: ["ironman", "none"], ultimate: ["ironman", "none"], group: [], "group-hardcore": [], "group-unranked": [] };

const modeOf = (id) => MODES.find((mode) => mode.id === id) ?? null;
const rateOf = (id) => RATES.find((rate) => rate.id === id) ?? null;

/** Why somebody can't go from what they are to what they want, or null when they can. `from` is null for a new player. */
function refusal(from, to) {
  if (!modeOf(to.mode) || !rateOf(to.rate)) return "That isn't one of the choices.";
  if (!from) return null;
  if (from.mode !== to.mode && !EASIER[from.mode]?.includes(to.mode)) {
    if (from.mode.startsWith("group")) return "You leave Group Ironman by leaving your group. Talk to the Group Ironman tutor on The Node.";
    return "You can only change to an easier mode.";
  }
  if (from.rate !== to.rate && RATES.findIndex(({ id }) => id === to.rate) > RATES.findIndex(({ id }) => id === from.rate)) return "You can only change to a faster XP rate.";
  return null;
}

module.exports = { MODES, RATES, USUAL, EASIER, modeOf, rateOf, refusal };
