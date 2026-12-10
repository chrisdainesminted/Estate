// Turning OpenStreetMap's answer into the small file the site ships.
// scripts/places.mjs is the only thing that imports this, so none of it
// reaches the browser; it lives here so it can be tested like everything
// else in this folder.

import { KINDS } from './places.js';

/** Which of our four kinds an OSM element is, or null for anything else. */
export function kindOf(tags = {}) {
  if (tags.amenity === 'school') return 'school';
  if (tags.amenity === 'kindergarten' || tags.amenity === 'childcare') return 'childcare';
  if (tags.leisure === 'park' || tags.leisure === 'playground') return 'park';
  if (tags.highway === 'bus_stop' || ['station', 'tram_stop', 'subway_entrance'].includes(tags.railway)) return 'transit';
  return null;
}

/**
 * OSM's elements as the compact rows the site ships: [kind, lat, lon], a
 * ten metres' worth of precision, nothing twice, and ways and relations at
 * their centre. Sorted so a rebuild of the same city gives the same file.
 */
export function pointsFrom(elements = []) {
  const seen = new Set();
  const out = [];
  for (const el of elements) {
    const kind = kindOf(el.tags);
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (kind == null || lat == null || lon == null) continue;
    const row = [KINDS.indexOf(kind), Math.round(lat * 1e4) / 1e4, Math.round(lon * 1e4) / 1e4];
    const key = row.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
}
