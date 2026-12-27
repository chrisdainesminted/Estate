/** The three keepers and those who come for them: how they look, and how they talk. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Place = require("./Place.Completionist");
const { RUNES } = require("./Rules.Completionist");

const hsl = (hue, strong, light) => (hue << 10) | (strong << 7) | light;
/** The game's own ghosts are of one colour, so each keeper gets another. */
const ghost = (id, baseId, from, to, name, actions, more) => ({ kind: "npc", id, baseId, fields: { name, actions, combatLevel: 0, recolorFrom: [from], recolorTo: [to], drawPriority: 0, ...more } });
const shade = (id, name, level, more) => ({ kind: "npc", id, baseId: 1286, fields: { name, actions: [null, "Attack", null, null, null], combatLevel: level, ...more } });
const TALK = ["Talk-to", null, null, null, null], [LIFE, BLOOD, LIGHT] = RUNES.map(({ keeper }) => keeper);
const CREATURES = [
  ghost(Place.LIFE, 3516, 18626, hsl(21, 6, 76), LIFE, TALK), ghost(Place.LIFE_RUNS, 3516, 18626, hsl(21, 6, 76), LIFE, ["Catch", null, null, null, null]),
  ghost(Place.BLOOD, 3002, 17467, hsl(0, 7, 58), BLOOD, TALK), ghost(Place.LIGHT, 922, 17467, hsl(8, 7, 84), LIGHT, TALK),
  shade(Place.SHADE, "Restless shade", 84), shade(Place.HUNTER, "Hunting shade", 112), shade(Place.LEECH, "Old blood", 40, { widthScale: 84, heightScale: 84 }),
  shade(Place.SLAYER, "The Bloodless", 312, { widthScale: 250, heightScale: 250, size: 2, drawPriority: 0 }),
];

/** Says lines one after the other: a line of the creature's, or ["me", line] for the player. Then `then()`. */
function talk(player, npc, name, lines, then) {
  const { DialogueChainBuilder, NpcDialogue, PlayerDialogue, ActionDialogue } = Common.core, chain = new DialogueChainBuilder();
  lines.forEach((line, i) => chain.add(Array.isArray(line) ? new PlayerDialogue(i, line[1]) : new NpcDialogue(i, npc, line, name)));
  chain.add(new ActionDialogue(lines.length, { execute: () => { player.getPacketSender().sendInterfaceRemoval(); then?.(); } }));
  player.getDialogueManager().startDialogues(chain);
}
const talks = (player) => player.getDialogueManager().isActive?.() === true;
/** What every keeper says when they give their rune: the words, and what they mean. */
const lesson = ({ words, means, name }) => [`Take it: the ${name}. It wakes on its pedestal, but only to its own words. Listen well, for nobody will tell you again.`, `"${words}"`, `In the old tongue it means: ${means.toLowerCase()}.`, ["me", `${words} ... ${means}.`]];

/** A creature in the open world that only its player sees. */
function appear(player, id, [x, y]) {
  const npc = Common.api.spawnNpc({ id, x, y, z: 0, wanderRadius: 0, owner: player, ownerOnly: true });
  npc.__skipDefaultRespawn = true;
  npc.setScriptedMovement(true);
  // A ghost goes straight through walls and trees.
  npc.setFlag?.("movement:ignore-clipping", true);
  npc.fade(0, { from: 255, endCycles: 30 });
  return npc;
}
const vanish = (npc) => { if (npc && npc.isRegistered?.() !== false) Common.api.removeNpc(npc); };
/** How far two tiles are, in steps. */
const steps = (a, [x, y]) => Math.max(Math.abs(a.getX() - x), Math.abs(a.getY() - y));

function attach(api) {
  api.onServerStartup(() => api.core.CacheDefinitions.registerCustomDefinitions(CREATURES, "dominion-quest"));
}

module.exports = { CREATURES, talk, talks, lesson, appear, vanish, steps, attach };
