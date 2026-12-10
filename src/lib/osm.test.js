import { describe, expect, it } from 'vitest';
import { kindOf, pointsFrom } from './osm.js';
import { KINDS } from './places.js';

describe('reading OpenStreetMap', () => {
  it('knows the four kinds it keeps, and ignores the rest', () => {
    expect(kindOf({ amenity: 'school' })).toBe('school');
    expect(kindOf({ amenity: 'kindergarten' })).toBe('childcare');
    expect(kindOf({ amenity: 'childcare' })).toBe('childcare');
    expect(kindOf({ leisure: 'playground' })).toBe('park');
    expect(kindOf({ highway: 'bus_stop' })).toBe('transit');
    expect(kindOf({ railway: 'station' })).toBe('transit');
    expect(kindOf({ amenity: 'pub' })).toBe(null);
    expect(kindOf({ railway: 'level_crossing' })).toBe(null);
    expect(kindOf()).toBe(null);
  });

  it('takes a way at its centre, and a node where it is', () => {
    const rows = pointsFrom([
      { type: 'node', lat: 48.38091234, lon: -89.24771234, tags: { amenity: 'school' } },
      { type: 'way', center: { lat: 48.39, lon: -89.25 }, tags: { leisure: 'park' } },
    ]);
    expect(rows).toEqual([
      [KINDS.indexOf('school'), 48.3809, -89.2477],
      [KINDS.indexOf('park'), 48.39, -89.25],
    ]);
  });

  it('drops what it can’t place, and the same spot twice', () => {
    const rows = pointsFrom([
      { tags: { amenity: 'school' } }, // a school with no point at all
      { lat: 48.1, lon: -89.1, tags: { amenity: 'pub' } },
      { lat: 48.1, lon: -89.1, tags: { amenity: 'school' } },
      { lat: 48.10001, lon: -89.10001, tags: { amenity: 'school' } }, // the same ten metres
    ]);
    expect(rows).toEqual([[KINDS.indexOf('school'), 48.1, -89.1]]);
  });

  it('writes the same file twice for the same city', () => {
    const els = [
      { lat: 49, lon: -89, tags: { highway: 'bus_stop' } },
      { lat: 48, lon: -89, tags: { amenity: 'school' } },
      { lat: 48.5, lon: -89, tags: { leisure: 'park' } },
    ];
    expect(JSON.stringify(pointsFrom(els))).toBe(JSON.stringify(pointsFrom([...els].reverse())));
  });
});
