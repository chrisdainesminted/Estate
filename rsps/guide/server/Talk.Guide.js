/** What the Dominion Guide says, and the arrow that shows the way to a place at home. */
const NAME = "Dominion Guide";
const WELCOME = "Welcome to Dominion! I can show you where everything is. Or go your own way: nothing here is a must.";
/** Places at home: [name, what the Guide says, where the arrow points]. `near(player, places)` picks the closest. */
const PLACES = [
  ["The bank and the exchange", "There is a stand in each corner of the square. The banker keeps your things safe, and the clerk beside them runs the players' own stores.", (I) => I.STANDS.map(({ at }) => at)],
  ["The shops", "Cross the southern bridge. Seven shops stand in the hall there: weapons, armour, runes, food and tools.", (I) => [I.MARKET_AT]],
  ["The Slayer masters", "Turael and Duradel stand on either side of the fountain. Turael gives tasks to everybody, Duradel only to strong fighters.", (I) => [I.TURAEL]],
  ["The pool and the Eternal spots", "Cross the eastern bridge. The pool restores everything, for free. The Eternal spots around it train a skill until you stop.", (I) => [I.POOL.at]],
  ["The upgrading station", "Cross the western bridge. The rune ring there makes your best gear stronger. Bosses have the shards for it.", (I) => [I.STATION.at]],
  ["The temple", "Cross the northern bridge. King Roald waits in the temple for those with 99 in every skill, and lets them start over for a reward.", (I) => [I.KING]],
  ["The portal", "The circle of light beside where you arrive is the portal. It takes you to bosses, dungeons, towns and more.", (I) => [I.GATE.at]],
];
const STRONGER = [
  "The symbols in your magic book take you to training, skilling, bosses and the Wilderness. Start with the training places.",
  "Ask Turael by the fountain for a Slayer task. It tells you what to fight, and earns you points for better tasks.",
  "Bosses and raids have the best gear. What you find there can be made stronger at the upgrading station.",
  "Lost? Type ::home and you are back here. ::teleports opens the list of places, and ::guide opens your first steps.",
];
const SPECIAL = [
  "Daemonheim has sixty floors of dungeons, each different every time. You bring nothing, and your own things stay safe.",
  "Monsters drop charms. At the obelisk by the pool you turn them into familiars, which fight and carry for you.",
  "Solgrim and Skarn are world bosses that everybody fights together. Each has a casket of rewards.",
  "Achievements earn you points for relics, and with 99 in every skill you can prestige, up to three times.",
];
const BYE = "Then go and explore! I am always here if you want to know something, and nobody will ask you again.";

/** The arrow: who is being shown to where, until they are there or leave. */
function arrows(near) {
  const shown = new Map();
  let clock = null;
  const stop = (player) => {
    if (!shown.delete(player)) return;
    if (player.isRegistered()) player.getPacketSender().clearHintArrow();
    if (!shown.size) { clearInterval(clock); clock = null; }
  };
  const look = () => { for (const [player, to] of [...shown]) if (!player.isRegistered() || near(player, to)) stop(player); };
  const point = (player, to, Location) => {
    shown.set(player, to);
    player.getPacketSender().sendPositionalHint(new Location(to[0], to[1], 0), 2, 100, 0);
    clock ??= setInterval(look, 1000);
    clock.unref?.();
  };
  return { point, stop };
}

/** `open(player)` opens the window "First steps"; `atHome(player)` says whether the arrow makes sense. */
function make(core, npc, Islands, { atHome, open }) {
  const at = (player) => [player.getLocation().getX(), player.getLocation().getY()];
  const far = ([x, y], [a, b]) => Math.max(Math.abs(x - a), Math.abs(y - b));
  const arrow = arrows((player, to) => far(at(player), to) <= 5);
  /** Says some lines, one after the other, and then does something. */
  const speak = (player, lines, then) => {
    const { DialogueChainBuilder, NpcDialogue, ActionDialogue, EndDialogue } = core, chain = new DialogueChainBuilder();
    lines.forEach((line, i) => chain.add(new NpcDialogue(i, npc, line, NAME)));
    player.getDialogueManager().startDialogues(chain.add(then ? new ActionDialogue(lines.length, { execute: () => then(player) }) : new EndDialogue(lines.length)));
  };
  /** A question with at most five answers: [words, what it does]. */
  const ask = (player, title, answers) => {
    const { DialogueChainBuilder, OptionDialogue } = core;
    const pick = { executeOption: (option) => { const act = answers[Number(option) - 1]?.[1]; if (act) act(player); } };
    player.getDialogueManager().startDialogues(new DialogueChainBuilder().add(new OptionDialogue(0, pick, ...answers.map(([words]) => words)).setTitle(title)));
  };
  const show = ([, words, where]) => (player) => {
    if (!atHome(player)) return speak(player, [words, "Type ::home to go there, and ask me again beside the portal. Then I can show you the way."]);
    const places = where(Islands).map(Islands.world), from = at(player);
    arrow.point(player, places.sort((a, b) => far(from, a) - far(from, b))[0], core.Location);
    speak(player, [words, "Follow the flashing arrow on your map. It goes away once you are there."]);
  };
  const around = (player) => ask(player, "Where would you like to go?", [...PLACES.slice(0, 4).map((place) => [place[0], show(place)]), ["More places", more]]);
  const more = (player) => ask(player, "Where would you like to go?", [...PLACES.slice(4).map((place) => [place[0], show(place)]), ["Back", around]]);
  const menu = (player) => ask(player, "What would you like to know?", [
    ["Show me around home.", around],
    ["How do I get stronger?", (one) => speak(one, STRONGER, menu)],
    ["What is special about Dominion?", (one) => speak(one, SPECIAL, menu)],
    ["Show me my first steps.", (one) => { one.getPacketSender().sendInterfaceRemoval(); open(one); }],
    ["No thanks, I will find my own way.", (one) => { arrow.stop(one); speak(one, [BYE]); }],
  ]);
  return { greet: (player) => speak(player, [WELCOME], menu), stop: arrow.stop };
}

module.exports = { make, arrows, PLACES, STRONGER, SPECIAL, WELCOME, BYE, NAME };
