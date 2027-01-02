/** Golden Rush and the Blood Moon: when they start, how long they last, and what they do. No game code here. */
const LASTS = 30 * 60_000, HOURS = 3;
/** Golden Rush: 1 in 4 ores, logs and fish comes double. The Blood Moon: rune shards and waking kills count this many times. */
const DOUBLE = 1 / 4, TIMES = 2;
/** `sky`: our own model over home (events/sky.mjs). `colour`: of its name on the timer. */
const EVENTS = {
  rush: {
    name: "Golden Rush", sky: 1_700_004, colour: 0xffd24a, chat: "a87800",
    does: "1 in 4 ores, logs and fish comes double.",
    over: "Golden Rush is over.",
  },
  moon: {
    name: "Blood Moon", sky: 1_700_005, colour: 0xff4a3a, chat: "a31515",
    does: "Bosses give twice the rune shards, and each boss kill counts twice to wake Solgrim and Skarn.",
    over: "The Blood Moon has set.",
  },
};
const other = (key) => (key === "rush" ? "moon" : "rush");
/** The key of the event that is on, or null. */
const running = (state, now) => (state.on && now < state.until ? state.on : null);

/** Starts an event. The next one on the clock stays as it is unless said otherwise. */
function start(state, now, key) {
  Object.assign(state, { on: key, until: now + LASTS });
}
/**
 * One look at the clock: "start", "end" or null, and `state` is changed to match. One starts at 12, 3, 6 and 9 o'clock,
 * by the server's own clock. With nobody online then, it waits for the next of those times.
 */
function look(state, now, online) {
  if (state.on && now >= state.until) {
    state.ended = state.on;
    state.on = null;
    return "end";
  }
  const date = new Date(now), hour = Math.floor(now / 3_600_000);
  // Only in the first minute of that hour, and once.
  if (date.getHours() % HOURS || date.getMinutes() || state.hour === hour) return null;
  state.hour = hour;
  if (state.on || !online) return null;
  const key = state.next ?? "rush";
  start(state, now, key);
  state.next = other(key);
  return "start";
}
/** Time left as minutes and seconds. */
function left(state, now) {
  const seconds = Math.max(0, Math.ceil((state.until - now) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

module.exports = { LASTS, HOURS, DOUBLE, TIMES, EVENTS, running, start, look, left };
