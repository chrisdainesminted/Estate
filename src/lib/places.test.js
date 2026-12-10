import { describe, expect, it } from 'vitest';
import { FACETS, KINDS, inBox, kindsPresent, matchesFacets, metresBetween, nearbyLine, nearestByKind, walkMinutes } from './places.js';

// Thunder Bay city hall and the waterfront, a shade under a kilometre apart.
const hall = [48.3809, -89.2477];
const port = [48.3889, -89.2419];

describe('how far away it is', () => {
  it('measures between two points', () => {
    expect(Math.round(metresBetween(hall, port) / 10) * 10).toBe(990);
    expect(metresBetween(hall, hall)).toBe(0);
  });

  it('turns metres into a walk, allowing for streets that bend', () => {
    expect(walkMinutes(0)).toBe(1);
    expect(walkMinutes(80)).toBe(1);
    expect(walkMinutes(800)).toBe(13);
    expect(walkMinutes(1600)).toBe(25);
  });
});

describe('what is near a home', () => {
  const points = [
    [KINDS.indexOf('school'), 48.3815, -89.2485],
    [KINDS.indexOf('school'), 48.42, -89.3],
    [KINDS.indexOf('park'), 48.389, -89.242],
    [KINDS.indexOf('transit'), 48.381, -89.2478],
  ];

  it('keeps the closest of each kind, in minutes', () => {
    const near = nearestByKind(hall, points);
    expect(near.school).toBe(1);
    expect(near.park).toBe(16); // Just past a fifteen-minute walk, so "near a park" turns it down.
    expect(near.transit).toBe(1);
    // The city file has no daycare, so neither does the answer.
    expect(near.childcare).toBeUndefined();
  });

  it('only offers the kinds the city has', () => {
    expect(kindsPresent(points)).toEqual(['school', 'park', 'transit']);
    expect(kindsPresent([])).toEqual([]);
  });

  it('asks for everything that was ticked, and judges nothing without a point', () => {
    const near = { school: 5, park: 20 };
    expect(matchesFacets(near, [])).toBe(true);
    expect(matchesFacets(near, ['school'])).toBe(true);
    expect(matchesFacets(near, ['school', 'park'])).toBe(false);
    expect(matchesFacets(near, ['childcare'])).toBe(false);
    expect(matchesFacets(null, ['school'])).toBe(false);
    expect(matchesFacets(null, [])).toBe(true);
  });

  it('writes the walk out, nearest first', () => {
    expect(nearbyLine({ school: 7, park: 3 })).toBe('Park 3 min · School 7 min');
    expect(nearbyLine({ school: 7, park: 3 }, ['school'])).toBe('School 7 min');
    expect(nearbyLine(null)).toBe('');
  });

  it('only answers for homes inside the area it fetched', () => {
    const box = { s: 48.3, n: 48.5, w: -89.4, e: -89.1 };
    expect(inBox(hall, box)).toBe(true);
    expect(inBox([48.3, -89.4], box)).toBe(true); // right on the edge
    expect(inBox([49.1, -89.2], box)).toBe(false); // the next town over
    expect(inBox([48.4, -90.0], box)).toBe(false);
    // A file written before the area was recorded says nothing, so nothing is refused.
    expect(inBox(hall, undefined)).toBe(true);
  });

  it('names every kind it can filter on', () => {
    expect(FACETS.map((f) => f.key)).toEqual(KINDS);
  });
});
