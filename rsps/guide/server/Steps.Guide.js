/**
 * The six first steps: what there is to do, and what each of them gives. In any order, once for each player.
 * Anybody can walk past all of it: nothing here opens anything else in the game.
 */
const COINS = 995;
/** `gives`: [item, how many, its name], as notes where a player gets several of a thing that doesn't stack. */
const STEPS = [
  { id: "bank", name: "Open your bank", hint: "At any corner of the square", gives: [[380, 50, "50 lobsters"]] },
  { id: "level", name: "Gain a level in any skill", hint: "The Eternal spots are close by", gives: [[1271, 1, "an adamant pickaxe"], [1357, 1, "an adamant axe"]] },
  { id: "monster", name: "Beat any monster", hint: "Training, in your teleports", gives: [[1331, 1, "an adamant scimitar"], [853, 1, "a maple shortbow"], [888, 500, "500 mithril arrows"], [554, 1000, "1,000 fire runes"], [562, 250, "250 chaos runes"]] },
  { id: "slayer", name: "Get a task from Turael", hint: "By the fountain at home", gives: [[9740, 5, "5 combat potions"], [2435, 5, "5 prayer potions"]] },
  { id: "dungeon", name: "Enter a floor of Daemonheim", hint: "Your own things stay safe", gives: [[1712, 1, "an amulet of glory"]] },
  { id: "log", name: "Open your Collection Log", hint: "In your Journal tab", gives: [[COINS, 25000, "25,000 coins"]] },
];
/** An Ultimate Ironman has no bank. */
const WITHOUT_BANK = { name: "Drink from the pool", hint: "On the eastern island at home" };
/** For all six: coins, and experience that is the same at every XP rate. */
const LAST = { gives: [[COINS, 200000, "200,000 coins"]], xp: 2500 };

const FRESH = { greeted: false, done: [], owed: [], claimed: false };
/** What is known of a player's steps, whatever was saved. */
const read = (saved) => ({ ...FRESH, ...saved, done: STEPS.map(({ id }) => id).filter((id) => saved?.done?.includes(id)), owed: [...(saved?.owed ?? [])] });
const allDone = ({ done }) => done.length === STEPS.length;
/** The steps after one of them is done, its reward still to be handed over; or null when it was done before. */
const finish = (steps, id) => (steps.done.includes(id) || !STEPS.some((step) => step.id === id) ? null : read({ ...steps, done: [...steps.done, id], owed: [...steps.owed, id] }));
/** The same for the reward for all six. */
const claim = (steps) => (!allDone(steps) || steps.claimed ? null : { ...steps, claimed: true, owed: [...steps.owed, "all"] });
const givesOf = (id) => (id === "all" ? LAST : STEPS.find((step) => step.id === id))?.gives ?? [];
const wordsFor = (step, noBank) => (noBank && step.id === "bank" ? { ...step, ...WITHOUT_BANK } : step);
/** "a, b and c" */
const listed = (words) => words.join(", ").replace(/, ([^,]*)$/, (_, last) => ` and ${last}`);
/** How many places these things need in a pack or a bank that answers `amountOf(id)` and where `stacks(id)` says what piles up. Infinity when a pile would get too big. */
function placesFor(things, amountOf, stacks) {
  return things.reduce((places, [id, count]) => {
    const has = amountOf(id);
    if (!stacks(id)) return places + count;
    return has + count > 2147483647 ? Infinity : places + (has ? 0 : 1);
  }, 0);
}

module.exports = { STEPS, LAST, WITHOUT_BANK, read, allDone, finish, claim, givesOf, wordsFor, listed, placesFor };
