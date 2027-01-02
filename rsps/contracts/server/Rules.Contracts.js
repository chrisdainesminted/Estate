/** Slayer contracts: the numbers and words, with no game code. */
const CHANCE = 1 / 3, SHARDS = 2, BONUS = 0.5, SHARD = 51025;
const STYLES = ["melee", "ranged", "magic"];
/** Jad and Zuk are one long fight: none of the three challenges fits. */
const NONE = new Set([97, 105]);
/** Monsters that need prayer, or punish going without it too hard. */
const NEEDS_PRAYER = /tzhaar|gorilla|revenant/i;
/** What the others can't be hit with. Demonic gorillas guard against the style used on them. */
const ONLY = [[/aviansie/i, ["ranged", "magic"]], [/kraken/i, ["magic"]], [/vampyre|kurask|turoth/i, ["melee"]], [/gorilla/i, []]];

/** The styles that can be asked for on a task, from its name. A boss has no style contract. */
const stylesFor = (name, boss) => (boss ? [] : ONLY.find(([test]) => test.test(name))?.[1] ?? STYLES);

/** Which challenges can be offered for `{ taskId, name, boss }`. */
function kindsFor({ taskId, name, boss }) {
  if (NONE.has(taskId)) return [];
  const kinds = ["time"];
  if (stylesFor(name, boss).length) kinds.push("style");
  if (!boss && !NEEDS_PRAYER.test(name)) kinds.push("prayer");
  return kinds;
}

const pick = (list, random) => list[Math.floor(random() * list.length)];

/** Minutes for `count` kills of a monster with so many hitpoints: a while to find each one and to bring it down. */
function minutesFor(count, hitpoints, boss) {
  const each = boss ? 60 + hitpoints / 2 : 12 + hitpoints * 0.3;
  return Math.max(10, Math.ceil((count * each) / 60));
}

/** A contract for a new task, or null: `{ kind, style?, minutes? }`. */
function roll(task, random = Math.random) {
  if (random() >= CHANCE) return null;
  const kinds = kindsFor(task);
  if (!kinds.length) return null;
  const kind = pick(kinds, random);
  if (kind === "style") return { kind, style: pick(stylesFor(task.name, task.boss), random) };
  if (kind === "time") return { kind, minutes: minutesFor(task.count, task.hitpoints, task.boss) };
  return { kind };
}

/** What is asked, in a few words. */
const short = ({ kind, style, minutes }) => (kind === "prayer" ? "no prayer" : kind === "style" ? `${style} only` : `done in ${minutes} minutes`);

/** What the master says. `points`: whether this master gives any. */
function offerLine(contract, points) {
  const ask = contract.kind === "prayer" ? "use no prayer while you fight them"
    : contract.kind === "style" ? `hit them with ${contract.style} only`
      : `finish the task within ${contract.minutes} minutes of play`;
  const gets = points ? `50% more Slayer points and ${SHARDS} rune shards` : `${SHARDS} rune shards`;
  return `I have a contract for this task: ${ask}. Do it and you get ${gets}. If you break it, only the bonus is gone.`;
}

/** What checking the task says about an accepted contract. */
function statusLine(contract) {
  const what = short(contract);
  if (contract.broken) return `Contract: ${what}. Broken, so no bonus.`;
  if (contract.kind !== "time") return `Contract: ${what}. Still on.`;
  const left = Math.ceil(contract.left / 60000);
  return `Contract: ${what}. ${left} ${left === 1 ? "minute" : "minutes"} left.`;
}

const BROKEN = { prayer: "you used prayer", time: "time ran out" };
const brokenLine = (contract, used) => `Your contract is broken: ${contract.kind === "style" ? `you hit with ${used}` : BROKEN[contract.kind]}. Only the bonus is gone, your task goes on.`;

/** The extra points: half the task's own, added beside any other bonus (Slayer Lord), not multiplied with it. */
function bonusPoints(paid, multiplier) {
  const own = Math.round(paid / multiplier);
  return Math.floor(own * (multiplier + BONUS)) - paid;
}

module.exports = { CHANCE, SHARDS, SHARD, STYLES, stylesFor, kindsFor, minutesFor, roll, short, offerLine, statusLine, brokenLine, bonusPoints };
