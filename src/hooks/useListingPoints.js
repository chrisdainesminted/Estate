import { useEffect, useMemo, useState } from 'react';

/**
 * The site answers about this many addresses in one call, so a city with more
 * listings than that is asked about a window at a time. Without the windows
 * everything past the first eighty would never be looked up at all.
 */
const WINDOW = 80;
/** Rounds of asking before moving on: the rest keeps for the next visit. */
const ROUNDS_PER_WINDOW = 12;
const ROUNDS_IN_ALL = 40;

/**
 * Map points for a city's listings, from the site's /api/geo (OpenStreetMap,
 * cached on the server, a few new addresses at a time). Returns a Map of
 * listing id → [lat, lng] that fills in as addresses are found. Off the
 * Squarely website (the Claude page) there's no /api/geo: it stays empty and
 * callers fall back to the whole city.
 */
export function useListingPoints(listings, cityName) {
  const [points, setPoints] = useState(() => new Map());
  const wanted = useMemo(() => (listings ?? []).filter((l) => l?.address).map((l) => ({ id: l.id, q: `${l.address}, ${cityName}` })), [listings, cityName]);
  const key = wanted.map((w) => w.id).join(',');

  useEffect(() => {
    if (!wanted.length || typeof fetch === 'undefined') return undefined;
    let dead = false;
    (async () => {
      const found = new Map();
      let rounds = 0;
      for (let from = 0; from < wanted.length && !dead && rounds < ROUNDS_IN_ALL; from += WINDOW) {
        const window = wanted.slice(from, from + WINDOW);
        for (let round = 0; round < ROUNDS_PER_WINDOW && !dead && rounds < ROUNDS_IN_ALL; round++) {
          rounds += 1;
          let data = null;
          try {
            const res = await fetch('/api/geo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ queries: window.map((w) => w.q) }) });
            data = res.ok ? await res.json().catch(() => null) : null;
          } catch {
            return;
          }
          if (!data?.points || dead) return;
          for (const w of window) if (data.points[w.q]) found.set(w.id, data.points[w.q]);
          setPoints(new Map(found));
          if (!data.pending) break;
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
    })();
    return () => {
      dead = true;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return points;
}
