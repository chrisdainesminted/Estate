/** The Completionist cape and the quest that trims it: names, numbers and rules. Nothing here touches the game, so it can be tested alone. */
const NAME = "Completionist cape", TRIMMED = `${NAME} (t)`;
/** The colours a player chooses between: their name and what the plain and the trimmed cape are as items. */
const COLOURS = [["Red", 51026, 51031], ["Black", 51027, 51032], ["Purple", 51028, 51033], ["White", 51029, 51034], ["Blue", 51030, 51035]]
  .map(([name, plain, trimmed]) => ({ name, plain, trimmed }));
/** What one of ours is: { colour, trimmed }, or undefined. */
const KNOWN = new Map(COLOURS.flatMap(({ plain, trimmed }, colour) => [[plain, { colour, trimmed: false }], [trimmed, { colour, trimmed: true }]]));
const capeFrom = (item) => KNOWN.get(item);
const isTrimmed = (item) => KNOWN.get(item)?.trimmed === true;
const itemOf = (colour, trimmed) => COLOURS[colour] && COLOURS[colour][trimmed ? "trimmed" : "plain"];

/** The best cape of each style in one: stab, slash, crush, magic and ranged; the same for defence; strength, ranged strength, magic damage in per cent, prayer. */
const BONUSES = [4, 4, 4, 15, 18, 12, 12, 12, 15, 12, 8, 3, 2, 4];
/** How many of 100 shots it saves, as Ava's assembler. */
const SAVED = 80;

/** The Dominion staff as a man and a woman hold it: the number of the shape as an item, and of the same shape in the game's files. */
const STAFF_LOOK = { 1510002: 65412, 1510003: 65413 };

const PRESTIGES = 3;
/** What the cape takes: [what, how much somebody has, how much it takes]. */
const needs = ({ prestige, done, all, picked, columns }) => [["Prestiges", Math.min(prestige, PRESTIGES), PRESTIGES], ["Achievements", done, all], ["Relics", picked, columns]];
const isComplete = (standing) => needs(standing).every(([, has, takes]) => has >= takes);

/**
 * The quest for the trimmed cape. Three keepers sealed the spring, and each kept a rune and the words that go with it. The words are made up,
 * and what they mean is told once, so it pays to remember them. `answer` is what the figure at the spring says once a rune is lit.
 */
const QUEST = "The Golden Spring", SOULS = 10_000;
const RUNES = [
  { key: "life", keeper: "Keeper of Life", name: "Rune of Life", pedestal: "Pedestal of Life", item: 51036, words: "Viridis vitae, surge!", means: "Life, rise", answer: "You'll never win.", examine: "It is warm, and something in it grows." },
  { key: "blood", keeper: "Keeper of Blood", name: "Rune of Blood", pedestal: "Pedestal of Blood", item: 51037, words: "Sanguis antiqui, arde!", means: "Old blood, burn", answer: "Every soul you took was weaker than you. That's why you took it.", examine: "It beats, slowly, like a heart." },
  { key: "light", keeper: "Keeper of Light", name: "Rune of Light", pedestal: "Pedestal of Light", item: 51038, words: "Lumen aeterni, veni!", means: "Endless light, come", answer: "Turn back. You are nothing without them.", examine: "It never gets dark in your hand." },
];
/** Words that sound right and aren't. */
const FALSE_WORDS = ["Viridis vitae, arde!", "Sanguis antiqui, veni!", "Lumen aeterni, surge!", "Viridis antiqui, surge!", "Sanguis vitae, arde!", "Lumen vitae, veni!"];
const LANTERN = { item: 51039, name: "Keeper's lantern", examine: "Whoever carries it sees the three keepers." };
const STAGES = { KEEPERS: "keepers", CAVE: "cave", SHADOW: "shadow", SOULS: "souls", DIP: "dip", DONE: "done" }, ORDER = Object.values(STAGES);
const start = () => ({ stage: STAGES.KEEPERS, found: [], placed: [] });
const runeOf = (key) => RUNES.find((rune) => rune.key === key);
/** A quest with one more keeper's rune in it; the third opens the way down. */
function find(quest, key) {
  if (quest?.stage !== STAGES.KEEPERS || quest.found.includes(key)) return quest;
  const found = [...quest.found, key];
  return { ...quest, found, stage: found.length === RUNES.length ? STAGES.CAVE : quest.stage };
}
/** The runes that somebody has and hasn't lit yet. */
const toBring = (quest) => ([STAGES.KEEPERS, STAGES.CAVE].includes(quest?.stage) ? RUNES.filter(({ key }) => quest.found.includes(key) && !quest.placed.includes(key)) : []);
/** Lights a rune on its pedestal. The third shows who stands at the spring. */
function place(quest, key) {
  const placed = [...new Set([...quest.placed, key])];
  return { ...quest, placed, stage: placed.length === RUNES.length ? STAGES.SHADOW : quest.stage };
}
/** What somebody can say at a pedestal: the three keepers' words and one that is false, in an order of `next()` (0 up to 1). */
function sayings(next = Math.random) {
  const all = [...RUNES.map(({ words }) => words), FALSE_WORDS[Math.floor(next() * FALSE_WORDS.length)]];
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return all;
}
/** The four steps as the window tells them: [what, how far, "done" | "now" | "later"]. */
function steps(quest) {
  const at = quest ? ORDER.indexOf(quest.stage) : -1, found = quest?.found.length ?? 0, placed = quest?.placed.length ?? 0;
  const state = (done, now) => (done ? "done" : now ? "now" : "later"), all = RUNES.length;
  return [
    ["Find the three keepers", at > 0 ? "All three found" : `${found} of ${all}: ${RUNES.filter(({ key }) => !quest?.found.includes(key)).map(({ key }) => key[0].toUpperCase() + key.slice(1)).join(", ")}`, state(at > 0, at === 0)],
    ["Light their pedestals", at > 1 ? "The spring is awake" : `${placed} of ${all} lit, in the cave`, state(at > 1, at === 1)],
    ["Beat who waits there", at > 2 ? "It is gone" : "Wear your cape", state(at > 2, at === 2)],
    ["Give souls and dip the cape", at > 4 ? "The cape is trimmed" : at === 4 ? "The souls are given" : `${SOULS.toLocaleString("en-US")} on one weapon`, state(at > 4, at >= 3)],
  ];
}

module.exports = { NAME, TRIMMED, COLOURS, capeFrom, isTrimmed, itemOf, BONUSES, SAVED, STAFF_LOOK, PRESTIGES, needs, isComplete, QUEST, SOULS, RUNES, LANTERN, FALSE_WORDS, STAGES, start, runeOf, find, toBring, place, sayings, steps };
