/** So many times in so long for each address, and no more. */
function limit(times, within, most = 5000) {
  const seen = new Map();
  const recent = (who, now) => (seen.get(who) ?? []).filter((at) => now - at < within);
  return {
    full: (who, now = Date.now()) => recent(who, now).length >= times,
    count(who, now = Date.now()) {
      if (seen.size >= most) for (const one of seen.keys()) if (!recent(one, now).length) seen.delete(one);
      if (seen.size >= most) seen.delete(seen.keys().next().value);
      seen.set(who, [...recent(who, now), now]);
    },
  };
}
module.exports = { limit };
