/**
 * The cave under the temple and the sun court under the desert, and where everything in them is. Both the server and the scripts that make them
 * (completionist/cave.mjs and court.mjs) read this. Nobody walks on these maps themselves: each player gets a copy.
 */
/** The stone lid's own number at home (HATCH in home/server/Islands.Home.js). A test checks that the two agree. */
const LID = 65_525;

/** The map square, in the empty part of the world beside home. Tiles below are counted from its south-west corner. */
const SQUARE = { x: 76, y: 60 }, MIDDLE = [32, 34];
/** Numbers of things: they go down from the lid's, as the game can't send much higher ones. */
const STEPS = LID - 1, SLEEPING = LID - 2, SPRING = LID - 3;
/** A pedestal without its rune and with it, by the rune's place in the list. */
const holder = (i) => LID - 4 - i, lit = (i) => LID - 7 - i;
/** The spring is so many tiles wide, and the steps too. */
const SPRING_SIZE = 5, STEPS_SIZE = 3, STEPS_AT = [32, 14];
/** Where a rune goes, by its place in the list. */
const HOLDERS = [[27, 30], [37, 30], [32, 40]];
const ARRIVAL = [32, 17], FRONT = [32, 30];
/** The shadow and the figure that stands there before it, as monsters of ours. Both take after somebody. */
const SHADOW = 40_000, FIGURE = 40_001;

/** The sun court. The puzzle's place [0, 0] is on `from`, and each next one so many tiles further. */
const COURT = { square: { x: 78, y: 60 }, middle: [30, 30], from: [22, 26], apart: 3, arrival: [26, 21], stepsAt: [26, 18], wall: [16, 18, 45, 42] };
/** A mirror that leans one way (/) and the other (\\), a crystal dark and lit, light from west to east and from south to north, and where it comes in. */
const [MIRROR, TURNED, DARK, BRIGHT, BEAM, BEAM_NORTH, SUN] = [15, 14, 13, 12, 11, 10, 9].map((last) => 65_500 + last);
/** The tomb with so many of its three seals broken. */
const tomb = (broken) => 65_508 - broken, TOMB_SIZE = 3;
const inCourt = ([column, row]) => [COURT.from[0] + column * COURT.apart, COURT.from[1] + row * COURT.apart];

/** Creatures of ours that need nothing in the game's files. */
const [LIFE, LIFE_RUNS, BLOOD, LIGHT, SHADE, HUNTER, SLAYER, LEECH] = Array.from({ length: 8 }, (_, i) => 50_101 + i);
/** Lights that fly: green, red, gold, and a soul. */
const [GREEN_WISP, RED_WISP, GOLD_WISP, SOUL] = [14_001, 14_002, 14_003, 14_004], WISPS = [GREEN_WISP, RED_WISP, GOLD_WISP];

module.exports = {
  LID, SQUARE, MIDDLE, STEPS, SLEEPING, SPRING, holder, lit, SPRING_SIZE, STEPS_SIZE, STEPS_AT, HOLDERS, ARRIVAL, FRONT, SHADOW,
  COURT, MIRROR, TURNED, DARK, BRIGHT, BEAM, BEAM_NORTH, SUN, tomb, TOMB_SIZE, inCourt,
  FIGURE, LIFE, LIFE_RUNS, BLOOD, LIGHT, SHADE, HUNTER, SLAYER, LEECH, GREEN_WISP, RED_WISP, GOLD_WISP, SOUL, WISPS,
};
