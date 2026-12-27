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

module.exports = { NAME, TRIMMED, COLOURS, capeFrom, isTrimmed, itemOf, BONUSES, SAVED, STAFF_LOOK, PRESTIGES, needs, isComplete };
