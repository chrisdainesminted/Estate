import { describe, expect, it } from 'vitest';
import { STAGES, bedsInYourUnit, bedsOf, filterRows, matchesStage, sortFor, stageBy, unknownBeds } from './fit.js';

const row = (l, { fit = null, costToLive = null } = {}) => ({
  l,
  fit: fit ? { key: fit } : null,
  home: costToLive == null ? {} : { costToLive },
  taxKnown: costToLive != null,
});

const house = (beds, price = 500000) => ({ id: `h${price}${beds}`, price, units: 1, beds: [beds] });
const duplex = (beds, price = 700000) => ({ id: `d${price}${beds.join('')}`, price, units: 2, beds });

describe('bedrooms', () => {
  it('counts the whole building, and the unit you would live in', () => {
    const triplex = { units: 3, beds: [2, 2, 2] };
    expect(bedsOf(triplex)).toBe(6);
    expect(bedsInYourUnit(triplex)).toBe(2);
    expect(bedsOf(duplex([4, 1]))).toBe(5);
    expect(bedsInYourUnit(duplex([4, 1]))).toBe(4);
  });

  it('says nothing when the listing says nothing', () => {
    expect(bedsOf({ units: 1 })).toBeNull();
    expect(bedsInYourUnit({ units: 2, beds: [null, null] })).toBeNull();
    expect(bedsInYourUnit({ beds: [0, 3] })).toBe(3);
  });
});

describe('the stages', () => {
  it('offers a stage for every way people describe themselves, starting with none', () => {
    expect(STAGES[0].key).toBe('any');
    expect(stageBy('nope').key).toBe('any');
    expect(stageBy('family').label).toBe('Growing family');
  });

  it('just starting: one or two units the person could actually buy', () => {
    expect(matchesStage(house(3), 'first', 'fits')).toBe(true);
    expect(matchesStage(house(3), 'first', 'stretch')).toBe(true);
    expect(matchesStage(house(3), 'first', 'notYet')).toBe(false);
    expect(matchesStage({ units: 3, beds: [2, 2, 2] }, 'first', 'fits')).toBe(false);
  });

  it('growing family: three bedrooms in your own unit, not three across the building', () => {
    expect(matchesStage(duplex([4, 1]), 'family')).toBe(true);
    expect(matchesStage({ units: 3, beds: [2, 2, 2] }, 'family')).toBe(false);
    expect(matchesStage(house(2), 'family')).toBe(false);
    // No bedroom count is not a yes.
    expect(matchesStage({ units: 1 }, 'family')).toBe(false);
  });

  it('a tenant helps pay: two to four units', () => {
    expect(matchesStage(duplex([3, 1]), 'tenant')).toBe(true);
    expect(matchesStage(house(3), 'tenant')).toBe(false);
    expect(matchesStage({ units: 6, beds: [1, 1, 1, 1, 1, 1] }, 'tenant')).toBe(false);
  });

  it('downsizing: one or two bedrooms where you live', () => {
    expect(matchesStage(house(2), 'downsizing')).toBe(true);
    expect(matchesStage(house(4), 'downsizing')).toBe(false);
    expect(matchesStage({ units: 1 }, 'downsizing')).toBe(false);
  });

  it('counts the homes a bedroom stage had to set aside', () => {
    const rows = [row(house(3)), row({ units: 1 }), row({ units: 2, beds: [null, null] })];
    expect(unknownBeds(rows, 'family')).toBe(2);
    expect(unknownBeds(rows, 'downsizing')).toBe(2);
    expect(unknownBeds(rows, 'tenant')).toBe(0);
  });
});

describe('the list people see', () => {
  it('puts what fits first, then what costs least to live in', () => {
    const a = row(house(3, 400000), { fit: 'stretch', costToLive: 1800 });
    const b = row(house(3, 500000), { fit: 'fits', costToLive: 2400 });
    const c = row(house(3, 300000), { fit: 'fits', costToLive: 1500 });
    expect([a, b, c].sort(sortFor('any')).map((r) => r.l.price)).toEqual([300000, 500000, 400000]);
    // A stage that isn't about affordability ranks by what it costs you.
    expect([a, b, c].sort(sortFor('family')).map((r) => r.l.price)).toEqual([300000, 400000, 500000]);
  });

  it('leaves homes without a tax bill at the end rather than guessing a cost', () => {
    const priced = row(house(3, 500000), { fit: 'fits', costToLive: 2400 });
    const untaxed = row(house(3, 400000), { fit: 'fits' });
    expect([untaxed, priced].sort(sortFor('family')).map((r) => r.l.price)).toEqual([500000, 400000]);
  });

  it('narrows by budget, bedrooms and units on top of the stage', () => {
    const rows = [row(house(4, 900000), { costToLive: 3000 }), row(house(3, 500000), { costToLive: 2000 }), row(duplex([3, 2], 650000), { costToLive: 1200 })];
    expect(filterRows(rows, { stage: 'family', maxPrice: 700000 }).map((r) => r.l.price)).toEqual([650000, 500000]);
    expect(filterRows(rows, { stage: 'family', minBeds: 4 }).map((r) => r.l.price)).toEqual([900000]);
    expect(filterRows(rows, { stage: 'family', maxUnits: 1 }).map((r) => r.l.price)).toEqual([500000, 900000]);
    expect(filterRows(rows, {}).length).toBe(3);
  });
});
