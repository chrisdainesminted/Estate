// What's around a home.
//
// public/data/places/<city>.json holds the schools, daycares, parks and
// transit stops OpenStreetMap knows about in a city (scripts/places.mjs
// fetches them). A listing's own point comes from the site's /api/geo, the
// same place the map gets it. Put the two together and we can say how long a
// walk each one is — a real answer, in minutes, instead of handing someone
// off to a map search.

export const KINDS = ['school', 'childcare', 'park', 'transit'];

export const FACETS = [
  { key: 'school', label: 'Near a school', short: 'School', what: 'a school' },
  { key: 'childcare', label: 'Near daycare', short: 'Daycare', what: 'a daycare or kindergarten' },
  { key: 'park', label: 'Near a park', short: 'Park', what: 'a park or playground' },
  { key: 'transit', label: 'Near transit', short: 'Transit', what: 'a bus stop or station' },
];

export const facetBy = (key) => FACETS.find((f) => f.key === key);

/** A walk of this many minutes or less counts as "near". */
export const NEAR_MINUTES = 15;

const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;

/** Metres between two [lat, lon] points, as the crow flies. */
export function metresBetween([lat1, lon1], [lat2, lon2]) {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * Minutes to walk that far. Streets don't run in straight lines, so the crow
 * distance is lengthened by a quarter, at 80 metres a minute — a steady adult
 * pace. Always at least a minute: nothing is next door.
 */
export const walkMinutes = (metres) => Math.max(1, Math.round((metres * 1.25) / 80));

/**
 * Whether a home falls inside the area a city's file covers. A home outside
 * it has no honest answer — the nearest school we know of might be the one
 * across the city, while the real one is next door and was never fetched.
 */
export function inBox([lat, lon], box) {
  if (!box) return true; // an older file, from before the area was recorded
  return lat >= box.s && lat <= box.n && lon >= box.w && lon <= box.e;
}

/**
 * The nearest of each kind to a listing's point: { school: 7, park: 3, ... }
 * in minutes, with a kind left out when the city has none of it. `points` is
 * the file's [kindIndex, lat, lon] rows.
 */
export function nearestByKind(at, points = []) {
  const best = {};
  for (const [k, lat, lon] of points) {
    const kind = KINDS[k];
    if (!kind) continue;
    const m = metresBetween(at, [lat, lon]);
    if (best[kind] == null || m < best[kind]) best[kind] = m;
  }
  const out = {};
  for (const kind of Object.keys(best)) out[kind] = walkMinutes(best[kind]);
  return out;
}

/** Which kinds the city's file actually has, so the page only offers those. */
export function kindsPresent(points = []) {
  const seen = new Set(points.map(([k]) => KINDS[k]));
  return KINDS.filter((k) => seen.has(k));
}

/**
 * Whether a home is near everything that was asked for. A home we have no
 * point for can't be judged: it answers false, and the page says how many
 * it left out rather than pretending they failed.
 */
export function matchesFacets(near, wanted = []) {
  if (!wanted.length) return true;
  if (!near) return false;
  return wanted.every((kind) => near[kind] != null && near[kind] <= NEAR_MINUTES);
}

/** "School 7 min · Park 3 min", for the kinds asked about, nearest first. */
export function nearbyLine(near, wanted = []) {
  if (!near) return '';
  const kinds = (wanted.length ? wanted : KINDS).filter((k) => near[k] != null);
  return kinds
    .sort((a, b) => near[a] - near[b])
    .map((k) => `${facetBy(k)?.short ?? k} ${near[k]} min`)
    .join(' · ');
}
