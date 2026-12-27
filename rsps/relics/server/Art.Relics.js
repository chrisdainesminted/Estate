/** The numbers of our own pictures in `data/sprites`: a badge for each relic, as it is once picked, to pick, and shut. */
const { RELICS } = require("./Tree.Relics");

// The game store holds the 2010 frame from 30200 to 31005, and what it has is drawn first.
const FIRST = 31100, WINDOW = 31165;
const BADGES = [...RELICS.values()].map(({ key, badge }) => ({ key, name: badge }));
/** The last one is never there to pick: it comes by itself. */
const BADGE = Object.fromEntries(BADGES.map(({ name }, i) => [name, { got: FIRST + i * 3, ...(name === "soul" ? { open: FIRST + i * 3 } : { open: FIRST + i * 3 + 2 }), shut: FIRST + i * 3 + 1 }]));
/** The small ones in the journal: each relic picked, then a place to pick one, a shut place, and the last one shut. */
const FIRST_SMALL = 31166, SMALL = Object.fromEntries([...BADGES.map(({ name }) => `${name}-got`), "none-open", "none-shut", "soul-shut"].map((name, i) => [name, FIRST_SMALL + i]));
module.exports = { BADGES, BADGE, SMALL, WINDOW };
