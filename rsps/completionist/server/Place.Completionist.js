/** The cave under the temple, and where everything in it is. Both the server and the script that makes the cave (completionist/cave.mjs) read this. Nobody walks on this map itself: each player gets a copy. */
/** The stone lid's own number at home (HATCH in home/server/Islands.Home.js). A test checks that the two agree. */
const LID = 65_525;

/** The map square, in the empty part of the world beside home. Tiles below are counted from its south-west corner. */
const SQUARE = { x: 76, y: 60 }, MIDDLE = [32, 34];
/** Numbers of things: they go down from the lid's, as the game can't send much higher ones. */
const STEPS = LID - 1, SLEEPING = LID - 2, SPRING = LID - 3, HOLDER = LID - 4;
/** A holder with its rune in it, by the rune's place in the list. */
const lit = (i) => HOLDER - 1 - i;
/** The spring is so many tiles wide, and the steps too. */
const SPRING_SIZE = 5, STEPS_SIZE = 3, STEPS_AT = [32, 14];
/** Where a rune goes, by its place in the list. */
const HOLDERS = [[27, 30], [37, 30], [32, 40]];
const ARRIVAL = [32, 17], FRONT = [32, 30];
/** The shadow, as a monster of ours, and how it looks before it takes after somebody. */
const SHADOW = 40_000;

module.exports = { LID, SQUARE, MIDDLE, STEPS, SLEEPING, SPRING, HOLDER, lit, SPRING_SIZE, STEPS_SIZE, STEPS_AT, HOLDERS, ARRIVAL, FRONT, SHADOW };
