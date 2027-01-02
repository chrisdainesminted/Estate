/**
 * The Daily Oath: three tasks a day and a bigger one a week, and what they pay. Nothing here touches the game.
 * A save is { day, week, tasks: [{ id, need, n }], big: { id, need, n }, owed: { tokens, shards } }. A task that has
 * `n` at `need` is done: its pay goes on `owed` in that same step, and it counts no more, so it is never paid twice.
 */
const TOKENS = 25, WEEK = { tokens: 200, shards: 5 };
/** A week's task is this many days' worth. */
const TIMES = 6;

/** [id, skill, level, how many, words, what counts]. Each skill's harder ones come after its easier ones. */
const SKILLING = [
  ["ore1", "Mining", 1, 40, "Mine {n} copper or tin ore", { kind: "mine", items: ["copper ore", "tin ore"] }],
  ["ore15", "Mining", 15, 50, "Mine {n} iron ore", { kind: "mine", items: ["iron ore"] }],
  ["ore30", "Mining", 30, 50, "Mine {n} coal", { kind: "mine", items: ["coal"] }],
  ["ore55", "Mining", 55, 30, "Mine {n} mithril ore", { kind: "mine", items: ["mithril ore"] }],
  ["ore70", "Mining", 70, 20, "Mine {n} adamantite ore", { kind: "mine", items: ["adamantite ore"] }],
  ["ore85", "Mining", 85, 8, "Mine {n} runite ore", { kind: "mine", items: ["runite ore"] }],
  ["log1", "Woodcutting", 1, 40, "Chop {n} logs", { kind: "chop", items: ["logs"] }],
  ["log15", "Woodcutting", 15, 50, "Chop {n} oak logs", { kind: "chop", items: ["oak logs"] }],
  ["log30", "Woodcutting", 30, 60, "Chop {n} willow logs", { kind: "chop", items: ["willow logs"] }],
  ["log45", "Woodcutting", 45, 50, "Chop {n} maple logs", { kind: "chop", items: ["maple logs"] }],
  ["log60", "Woodcutting", 60, 40, "Chop {n} yew logs", { kind: "chop", items: ["yew logs"] }],
  ["log75", "Woodcutting", 75, 30, "Chop {n} magic logs", { kind: "chop", items: ["magic logs"] }],
  ["fish1", "Fishing", 1, 40, "Catch {n} shrimps or anchovies", { kind: "fish", items: ["raw shrimps", "raw anchovies"] }],
  ["fish20", "Fishing", 20, 50, "Catch {n} trout or salmon", { kind: "fish", items: ["raw trout", "raw salmon"] }],
  ["fish40", "Fishing", 40, 40, "Catch {n} lobsters", { kind: "fish", items: ["raw lobster"] }],
  ["fish50", "Fishing", 50, 40, "Catch {n} tuna or swordfish", { kind: "fish", items: ["raw tuna", "raw swordfish"] }],
  ["fish62", "Fishing", 62, 40, "Catch {n} monkfish", { kind: "fish", items: ["raw monkfish"] }],
  ["fish76", "Fishing", 76, 30, "Catch {n} sharks", { kind: "fish", items: ["raw shark"] }],
  ["cook", "Cooking", 1, 40, "Cook {n} pieces of food", { kind: "cook" }],
  ["burn", "Firemaking", 1, 40, "Burn {n} logs", { kind: "burn" }],
  ["smelt", "Smithing", 1, 30, "Smelt {n} bars", { kind: "smelt" }],
  ["craft", "Crafting", 1, 25, "Craft {n} things", { kind: "craft" }],
  ["fletch", "Fletching", 1, 100, "Fletch {n} things", { kind: "fletch" }],
  ["mix", "Herblore", 3, 20, "Mix {n} potions", { kind: "mix" }],
  ["runes", "Runecrafting", 1, 100, "Craft {n} runes", { kind: "runes" }],
  ["laps", "Agility", 1, 10, "Run {n} agility laps", { kind: "laps" }],
  ["stalls", "Thieving", 1, 40, "Steal from stalls {n} times", { kind: "stalls" }],
  ["pockets", "Thieving", 1, 40, "Pick pockets {n} times", { kind: "pockets" }],
  ["hunt", "Hunter", 1, 15, "Catch {n} creatures with Hunter", { kind: "hunt" }],
  ["bones", "Prayer", 1, 30, "Bury or offer {n} bones", { kind: "bury" }],
].map(([id, skill, level, need, words, what]) => ({ id, group: "skill", skill, level, need, words, ...what }));

const TRAINING = "In your training teleports";
/** [combat level, how many, words, the monster's name in the game]. */
const MONSTERS = [
  [1, 30, "chickens", "chicken"], [1, 30, "cows", "cow"], [1, 30, "goblins", "goblin"],
  [20, 40, "guards", "guard", "Varrock Guards are in your teleports"], [28, 40, "hill giants", "hill giant"], [42, 40, "moss giants", "moss giant"], [50, 40, "ice giants", "ice giant"],
  [65, 40, "fire giants", "fire giant"], [70, 40, "lesser demons", "lesser demon"], [80, 40, "greater demons", "greater demon"], [85, 40, "blue dragons", "blue dragon"],
  [95, 40, "hellhounds", "hellhound"], [105, 40, "black demons", "black demon"],
].map(([combat, need, many, npc, hint = TRAINING]) => ({ id: `npc:${npc}`, group: "monster", combat, need, words: `Beat {n} ${many}`, hint, kind: "kill", npc }));

/** The third: a boss, or a floor of Daemonheim, which anybody can do. */
const GREAT = [
  { id: "floor", combat: 1, need: 1, words: "Finish {n} floor of Daemonheim", many: "Finish {n} floors of Daemonheim", hint: "Any floor counts, also a small one alone", kind: "floor" },
  { id: "scurrius", combat: 50, need: 2, words: "Beat Scurrius {n} times", hint: "In your boss teleports", kind: "boss", boss: "scurrius" },
  { id: "mole", combat: 70, need: 3, words: "Beat the Giant Mole {n} times", hint: "In your boss teleports", kind: "boss", boss: "giant mole" },
  { id: "bosses", combat: 80, need: 3, words: "Beat any boss {n} times", hint: "World bosses count too", kind: "boss" },
  { id: "sarachnis", combat: 95, need: 3, words: "Beat Sarachnis {n} times", hint: "In your boss teleports", kind: "boss", boss: "sarachnis" },
].map((one) => ({ group: "great", ...one }));

const ALL = new Map([...SKILLING, ...MONSTERS, ...GREAT].map((one) => [one.id, one]));

/** The day and the week as numbers, by the server's own clock. Weeks start on Monday (day 0 was a Thursday). */
const dayOf = (now = new Date()) => Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);
const weekOf = (day) => Math.floor((day + 3) / 7);
/** What is left of today, in words, and of this week. */
function left(now = new Date()) {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), minutes = Math.max(1, Math.ceil((midnight - now) / 60_000));
  const days = 7 - ((dayOf(now) + 3) % 7);
  const today = minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
  return { today, week: days > 1 ? `${days} days` : today };
}

/** `levels` is { combat, Mining, … }. */
const canDo = (task, levels) => (task.skill ? (levels[task.skill] ?? 1) >= task.level : levels.combat >= task.combat);
const oneOf = (list, random) => list[Math.floor(random() * list.length)];
/** What fits the levels, without the week's task, so that a day doesn't ask the same again. `floor` is all some have. */
const fitting = (list, levels, not) => {
  const all = list.filter((task) => canDo(task, levels)), others = all.filter((task) => task.id !== not);
  return others.length ? others : all;
};
/** One of each skill first, so that no skill comes up more for having more kinds; of it, one of the two best the level allows. */
function skilling(levels, random, not) {
  const bySkill = new Map();
  for (const task of fitting(SKILLING, levels, not)) bySkill.set(task.skill, [...(bySkill.get(task.skill) ?? []), task]);
  return oneOf(oneOf([...bySkill.values()], random).slice(-2), random);
}
/** One of the four hardest that fit. */
const monster = (levels, random, not) => oneOf(fitting(MONSTERS, levels, not).slice(-4), random);
/** Half the time a floor of Daemonheim, else a boss if one fits. */
function great(levels, random, not) {
  const bosses = GREAT.slice(1).filter((task) => canDo(task, levels) && task.id !== not);
  return !bosses.length || (random() < 0.5 && not !== "floor") ? GREAT[0] : oneOf(bosses, random);
}
const PICK = [skilling, monster, great];

const taskOf = (task, times = 1) => ({ id: task.id, need: task.need * times, n: 0 });
const weekly = (levels, random) => taskOf(oneOf(PICK, random)(levels, random), TIMES);
const fresh = () => ({ day: -1, week: -1, tasks: [], big: null, owed: { tokens: 0, shards: 0 } });

/**
 * The save as it should be today: new tasks on a new day, a new big one on a new week. A clock that goes back changes
 * nothing. Answers the same object when nothing is new. `levels()` is only asked when there is something to pick.
 */
function roll(saved, levels, day = dayOf(), random = Math.random) {
  const state = saved?.owed ? saved : fresh();
  const known = (task) => task && ALL.has(task.id);
  const newDay = day > state.day || state.tasks.length !== PICK.length || !state.tasks.every(known);
  const newWeek = weekOf(day) > state.week || !known(state.big);
  if (!newDay && !newWeek) return state;
  const now = levels();
  const week = newWeek ? { week: Math.max(weekOf(day), state.week), big: weekly(now, random) } : { big: state.big };
  const daily = newDay && { day: Math.max(day, state.day), tasks: PICK.map((pick) => taskOf(pick(now, random, week.big.id))) };
  return { ...state, ...week, ...daily };
}
/** A task that a prestige has put out of reach is changed for one that fits. Done ones stay done. */
function fit(state, levels, random = Math.random) {
  const out = (task) => task.n < task.need && !canDo(ALL.get(task.id), levels);
  if (!state.tasks.some(out) && !out(state.big)) return state;
  const big = out(state.big) ? weekly(levels, random) : state.big;
  return { ...state, big, tasks: state.tasks.map((task, i) => (out(task) ? taskOf(PICK[i](levels, random, big.id)) : task)) };
}

/** Whether a deed `{ kind, item, npc, boss }` is what a task asks for. */
const matches = (task, deed) => task.kind === deed.kind && (!task.items || task.items.includes(deed.item)) && (!task.npc || task.npc === deed.npc) && (!task.boss || task.boss === deed.boss);

/**
 * `amount` of a deed happened. Answers { state, news } or null when no task asks for it. `news`: one for each task that
 * has something to tell, [{ task, done, big }]: when it is done, and when it passes a quarter of the way.
 */
function count(state, deed, amount = 1) {
  if (!(amount > 0)) return null;
  const news = [], owed = { ...state.owed };
  let changed = false;
  const step = (task, big) => {
    if (task.n >= task.need || !matches(ALL.get(task.id), deed)) return task;
    const now = { ...task, n: Math.min(task.need, task.n + amount) }, done = now.n >= now.need;
    const quarter = (n) => Math.floor((n * 4) / task.need);
    changed = true;
    if (done) {
      owed.tokens += big ? WEEK.tokens : TOKENS;
      owed.shards += big ? WEEK.shards : 0;
    }
    if (done || quarter(now.n) > quarter(task.n)) news.push({ task: now, done, big });
    return now;
  };
  const tasks = state.tasks.map((task) => step(task, false)), big = step(state.big, true);
  return changed ? { state: { ...state, tasks, big, owed }, news } : null;
}

/** A task's words, with how many. */
function words({ id, need }) {
  const task = ALL.get(id), text = need > 1 && task.many ? task.many : task.words;
  return text.replace("{n}", need.toLocaleString("en-US")).replace(/ 1 times$/, " once");
}
const hintOf = ({ id }) => ALL.get(id).hint ?? `${ALL.get(id).skill} skill`;

module.exports = { TOKENS, WEEK, TIMES, SKILLING, MONSTERS, GREAT, ALL, dayOf, weekOf, left, canDo, fresh, roll, fit, count, words, hintOf };
