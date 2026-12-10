// What's around a home: the schools, daycares, parks and transit stops in
// each listing city, fetched once from OpenStreetMap and written to
// public/data/places/<city>.json for the site to ship.
//
//   node scripts/places.mjs            # the cities with no file yet
//   node scripts/places.mjs --force    # all of them again
//   node scripts/places.mjs --city halifax
//
// RUN IT BY HAND, not from the build. It asks Nominatim for each city's
// bounding box (once, cached in this folder) and Overpass for one query per
// city, waits between cities and backs off when a server is busy. The build
// must never call them: the answers are committed.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CITIES } from '../src/lib/canada.js';
import { LISTING_CITIES } from '../src/lib/market.js';
import { KINDS, kindsPresent } from '../src/lib/places.js';
import { pointsFrom } from '../src/lib/osm.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(root, 'public', 'data', 'places');
const BOXES = join(root, 'scripts', 'city-boxes.json');
const UA = 'NorthKey-places-build/1.0 (+https://real-estate-business.signia83.workers.dev)';
/**
 * How far past the city limits to look, in kilometres. A listing's address
 * carries no town, so "1564 North Dairy Road, Victoria" is geocoded wherever
 * it really is — often the next municipality over. Without the margin those
 * homes would fall outside everything we fetched and look as though they had
 * no school or bus within miles.
 */
const PAD_KM = 8;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? null : (process.argv[i + 1] ?? '');
};

// Where our name for a city isn't the map's, or covers more than one place:
// the box is every one of these together, so no listing falls outside it.
const SEARCH_NAMES = { kitchener: ['Kitchener', 'Waterloo'] };

async function boxFor(city, boxes) {
  if (boxes[city.key]) return boxes[city.key];
  let box = null;
  for (const name of SEARCH_NAMES[city.key] ?? [city.name]) {
    const url = `https://nominatim.openstreetmap.org/search?city=${encodeURIComponent(name)}&state=${encodeURIComponent(city.province)}&country=Canada&format=json&limit=1`;
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    const [hit] = await res.json();
    await sleep(1200); // Nominatim asks for no more than one call a second.
    if (!hit) continue;
    const [s, n, w, e] = hit.boundingbox.map(Number);
    box = box ? { s: Math.min(box.s, s), n: Math.max(box.n, n), w: Math.min(box.w, w), e: Math.max(box.e, e) } : { s, n, w, e };
  }
  if (!box) return null;
  boxes[city.key] = box;
  writeFileSync(BOXES, `${JSON.stringify(boxes, null, 2)}\n`);
  return box;
}

/** The box with the margin added, which is also what the file says it covers. */
export function padded({ s, n, w, e }, km = PAD_KM) {
  const lat = km / 111;
  const lon = km / (111 * Math.cos(((s + n) / 2) * (Math.PI / 180)));
  return { s: +(s - lat).toFixed(5), n: +(n + lat).toFixed(5), w: +(w - lon).toFixed(5), e: +(e + lon).toFixed(5) };
}

const query = ({ s, n, w, e }) => {
  const box = `${s},${w},${n},${e}`;
  return `[out:json][timeout:120];
(
  nwr[amenity=school](${box});
  nwr[amenity~"^(kindergarten|childcare)$"](${box});
  nwr[leisure~"^(park|playground)$"](${box});
  node[highway=bus_stop](${box});
  nwr[railway~"^(station|tram_stop|subway_entrance)$"](${box});
);
out center tags;`;
};

async function overpass(q) {
  for (let i = 0; i < 5; i++) {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'User-Agent': UA, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ data: q }),
    });
    const text = await res.text();
    if (res.ok && text.startsWith('{')) return JSON.parse(text);
    process.stdout.write(` (${res.status}, waiting)`);
    await sleep(5000 * 2 ** i);
  }
  return null;
}

/**
 * index.json: every city's area and which kinds it has, and nothing else. The
 * page reads this to know which filters to offer, and only fetches a city's
 * thousands of points once somebody actually ticks one.
 */
export function writeIndex() {
  const cities = {};
  for (const file of readdirSync(OUT).filter((f) => f.endsWith('.json') && f !== 'index.json').sort()) {
    const j = JSON.parse(readFileSync(join(OUT, file), 'utf8'));
    cities[j.city] = { box: j.box, kinds: kindsPresent(j.points), fetched: j.fetched };
  }
  writeFileSync(join(OUT, 'index.json'), `${JSON.stringify(cities)}\n`);
  return cities;
}

if (process.argv[1] && process.argv[1].endsWith('places.mjs')) {
  mkdirSync(OUT, { recursive: true });
  const boxes = existsSync(BOXES) ? JSON.parse(readFileSync(BOXES, 'utf8')) : {};
  const only = arg('city');
  const force = process.argv.includes('--force');
  const cities = CITIES.filter((c) => LISTING_CITIES.includes(c.key)).filter((c) => (only ? c.key === only : true));
  let done = 0;

  for (const city of cities) {
    const file = join(OUT, `${city.key}.json`);
    if (!force && existsSync(file)) continue;
    process.stdout.write(`${city.name}…`);
    const box = await boxFor(city, boxes);
    if (!box) {
      console.log(' no bounding box, skipped');
      continue;
    }
    const area = padded(box);
    const answer = await overpass(query(area));
    if (!answer) {
      console.log(' Overpass stayed busy, skipped');
      continue;
    }
    const points = pointsFrom(answer.elements);
    const counts = KINDS.map((k, i) => `${points.filter((p) => p[0] === i).length} ${k}`).join(', ');
    writeFileSync(file, `${JSON.stringify({ city: city.key, name: city.name, fetched: new Date().toISOString().slice(0, 10), box: area, kinds: KINDS, points })}\n`);
    console.log(` ${counts} (${Math.round(JSON.stringify(points).length / 1024)} KB)`);
    done += 1;
    await sleep(2500); // One city at a time, with a pause: this is a shared service.
  }
  writeIndex();
  console.log(`${done} ${done === 1 ? 'city' : 'cities'} written to public/data/places/`);
}
