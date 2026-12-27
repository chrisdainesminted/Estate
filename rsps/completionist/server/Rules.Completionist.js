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
const STAFF_LOOK = { 1510002: 65403, 1510003: 65404 };

const PRESTIGES = 3;
/** What the cape takes: [what, how much somebody has, how much it takes]. */
const needs = ({ prestige, done, all, picked, columns }) => [["Prestiges", Math.min(prestige, PRESTIGES), PRESTIGES], ["Achievements", done, all], ["Relics", picked, columns]];
const isComplete = (standing) => needs(standing).every(([, has, takes]) => has >= takes);

/** The quest for the trimmed cape. Each raid has a rune, and the three wake the spring. */
const QUEST = "The Golden Spring", SOULS = 10_000;
const RUNES = [
  { key: "xeric", raid: "Chambers of Xeric", name: "Xeric's rune", item: 51036, examine: "From the depths of the Chambers of Xeric. It hums." },
  { key: "verzik", raid: "Theatre of Blood", name: "Verzik's rune", item: 51037, examine: "From the Theatre of Blood. It is warm to the touch." },
  { key: "amascut", raid: "Tombs of Amascut", name: "Amascut's rune", item: 51038, examine: "From the Tombs of Amascut. Sand runs from it without end." },
];
const STAGES = { RUNES: "runes", SHADOW: "shadow", SOULS: "souls", DONE: "done" };
const start = () => ({ stage: STAGES.RUNES, found: [], placed: [] });
/** The rune that finishing something brings to somebody on the quest, or undefined. Any mode of a raid will do. */
const runeFrom = (quest, boss) => (quest?.stage === STAGES.RUNES ? RUNES.find(({ key, raid }) => boss?.startsWith(raid) && !quest.found.includes(key)) : undefined);
/** The runes that somebody found and still has to bring to the spring. */
const toBring = (quest) => (quest?.stage === STAGES.RUNES ? RUNES.filter(({ key }) => quest.found.includes(key) && !quest.placed.includes(key)) : []);
/** Puts runes into the spring. Answers how the quest stands after it. */
function place(quest, keys) {
  const placed = [...new Set([...quest.placed, ...keys])];
  return { ...quest, placed, stage: placed.length === RUNES.length ? STAGES.SHADOW : quest.stage };
}
/** The four steps as the window tells them: [what, how far, "done" | "now" | "later"]. */
function steps(quest) {
  const at = quest ? Object.values(STAGES).indexOf(quest.stage) : -1, found = quest?.found.length ?? 0, placed = quest?.placed.length ?? 0;
  const state = (done, now) => (done ? "done" : now ? "now" : "later"), all = RUNES.length;
  return [
    ["Find a rune in each raid", at > 0 || found === all ? "All three found" : `${found} of ${all}: ${RUNES.filter(({ key }) => !quest?.found.includes(key)).map(({ raid }) => raid.split(" ")[0]).join(", ")}`, state(at > 0 || found === all, at === 0)],
    ["Wake the spring", at > 0 ? "It is awake" : `${placed} of ${all} runes brought`, state(at > 0, at === 0 && found > placed)],
    ["Beat your own shadow", at > 1 ? "It is gone" : "It climbs out of the spring", state(at > 1, at === 1)],
    ["Give souls and dip the cape", at > 2 ? "The cape is trimmed" : `${SOULS.toLocaleString("en-US")} on one weapon`, state(at > 2, at === 2)],
  ];
}

module.exports = { NAME, TRIMMED, COLOURS, capeFrom, isTrimmed, itemOf, BONUSES, SAVED, STAFF_LOOK, PRESTIGES, needs, isComplete, QUEST, SOULS, RUNES, STAGES, start, runeFrom, toBring, place, steps };
