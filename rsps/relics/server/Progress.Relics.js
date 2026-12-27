/**
 * How far somebody is with every achievement. It doesn't know the game: `Watch.Relics.js` says what happens, as a kind,
 * how many, and what it was. A save has { counts: { measure: number, or a list of different things }, done: [keys] }.
 * Achievements that count the same thing share one measure, so a kill of a boss is written down once.
 */
const { ALL, IRON } = require("./List.Relics");

/** Kinds that are as high as they ever were, where the others add up. */
const HIGHEST = new Set(["level", "total", "all", "combat", "diary", "quests", "log", "floor", "prestige", "upgrade", "streak", "sepulchre", "sold", "earned"]);
/** Kinds that count different things: the same place twice is one. */
const DIFFERENT = new Set(["places", "pets", "eternal", "dungeonBosses"]);
/** How many Eternal spots there are to train at. */
const SPOTS = 9;
/** Stronger ones of a kind that count for the kind, and never the other way around. */
const STRONGER = ["brutal", "greater", "scarred", "undead", "aggressive", "bloodthirsty", "marble", "colossal", "nuclear"];
/** Any name with this in it is one of these. */
const FAMILIES = { impling: /impling/, revenant: /^revenant /, elf: /\belf\b/ };

const list = (value) => (Array.isArray(value) ? value : [value]).filter((one) => one !== null && one !== undefined).map((one) => String(one).toLowerCase());
const plain = (name) => name.replace(/ ?\([1-4]\)$/, "");
/** How each thing an achievement can ask for is held against what happened. */
const FITS = {
  npc: (want, names) => list(names).some((name) => (FAMILIES[want] ? FAMILIES[want].test(name) || name === want : name === want || STRONGER.some((one) => name === `${one} ${want}`))),
  item: (want, names) => list(names).some((name) => plain(name) === want),
  /** A raid in any of its modes is that raid. */
  name: (want, names) => list(names).some((name) => name === want || name.startsWith(`${want}: `)),
  spell: (want, names) => list(names).some((name) => name.replace(/[^a-z]/g, "") === want.replace(/[^a-z]/g, "")),
  party: (want, size) => size >= want,
};
const fits = (where, facts) => Object.entries(where).every(([key, want]) => {
  const [asked] = list(want);
  return FITS[key] ? FITS[key](key === "party" ? want : asked, facts[key]) : list(facts[key]).includes(asked);
});

/** An achievement's rule as { kind, need, where }. */
function read(rule) {
  const [[kind, need], ...rest] = Object.entries(rule), where = Object.fromEntries(rest);
  if (kind === "level") return { kind, need: need[1], where: { skill: need[0] } };
  if (kind === "each") return { kind, need: need.length, names: need, times: where.count, where: {} };
  if (kind === "summon") return { kind, need: 1, where: { npc: need } };
  if (kind === "wear") return { kind, need: 1, where: { item: need } };
  if (kind === "eternal") return { kind, need: SPOTS, where: {} };
  return { kind, need, where };
}
const MEASURES = new Map(), BY_KIND = new Map();
/** `iron`: true for what only Ironmen have, false for what only others have. */
const learn = (one, iron) => {
  const rule = read(one.rule), measure = [rule.kind, ...Object.entries(rule.where).map(([key, want]) => `${key}=${want}`), ...(rule.names ? [rule.names.join("+")] : [])].join(" ");
  const achievement = { ...one, ...rule, measure, iron };
  if (!MEASURES.has(measure)) {
    MEASURES.set(measure, { measure, kind: rule.kind, where: rule.where, names: rule.names, achievements: [] });
    // Killing each of several bosses goes by the kills of bosses.
    const kind = rule.kind === "each" ? "boss" : rule.kind;
    BY_KIND.set(kind, [...(BY_KIND.get(kind) ?? []), MEASURES.get(measure)]);
  }
  MEASURES.get(measure).achievements.push(achievement);
  return achievement;
};
const ACHIEVEMENTS = ALL.map((one) => learn(one, IRON.has(one.key) ? false : undefined));
/** What Ironmen have in place of some, by the key of what it stands in for. */
const FOR_IRON = new Map([...IRON].map(([key, one]) => [key, learn(one, true)]));
const BY_KEY = new Map([...ACHIEVEMENTS, ...FOR_IRON.values()].map((one) => [one.key, one]));
/** One of the list, as somebody has it. */
const as = (one, iron) => (iron && FOR_IRON.get(one.key)) || one;
/** Those somebody still has to do. */
const left = ({ done }, iron) => { const had = new Set(done); return ACHIEVEMENTS.map((one) => as(one, iron)).filter(({ key }) => !had.has(key)); };

const fresh = () => ({ counts: {}, done: [] });
/** How far somebody is with one, never further than it goes. */
function reached({ counts }, { measure, kind, need, names, times }) {
  const count = counts[measure] ?? 0;
  const now = kind === "each" ? names.filter((_, i) => (count[i] ?? 0) >= times).length : Array.isArray(count) ? count.length : count;
  return Math.min(need, now);
}
/** Something happened. Answers the achievements that are done with it. `iron`: whether it was to an Ironman. */
function count(state, kind, facts = {}, amount = 1, iron = false) {
  if (!(amount > 0)) return [];
  const done = [];
  for (const one of BY_KIND.get(kind) ?? []) {
    const { measure } = one;
    if (one.names) {
      const at = one.names.findIndex((name) => FITS.name(name.toLowerCase(), facts.name));
      if (at < 0) continue;
      const times = state.counts[measure] ??= one.names.map(() => 0);
      times[at] += amount;
    } else {
      if (!fits(one.where, facts)) continue;
      if (DIFFERENT.has(kind)) {
        const things = state.counts[measure] ??= [];
        if (facts.id === undefined || things.includes(facts.id)) continue;
        things.push(facts.id);
      } else state.counts[measure] = HIGHEST.has(kind) ? Math.max(state.counts[measure] ?? 0, amount) : (state.counts[measure] ?? 0) + amount;
    }
    done.push(...one.achievements.filter((achievement) => (achievement.iron ?? iron) === iron && !state.done.includes(achievement.key) && reached(state, achievement) >= achievement.need));
  }
  state.done.push(...done.map(({ key }) => key));
  return done;
}
/** The points of everything done. One that is gone from the list gives none. */
const pointsOf = ({ done }) => done.reduce((sum, key) => sum + (BY_KEY.get(key)?.points ?? 0), 0);

/** The achievements somebody is closest to, one for each thing they count, and those not begun yet if there are too few. */
function closest(state, many, iron = false) {
  const seen = new Set();
  return left(state, iron).map((one) => ({ ...one, now: reached(state, one) }))
    .sort((a, b) => b.now / b.need - a.now / a.need || a.points - b.points)
    .filter(({ measure }) => !seen.has(measure) && seen.add(measure)).slice(0, many);
}

module.exports = { ACHIEVEMENTS, BY_KEY, FOR_IRON, as, left, KINDS: new Set(BY_KIND.keys()), SPOTS, fresh, count, reached, pointsOf, closest };
