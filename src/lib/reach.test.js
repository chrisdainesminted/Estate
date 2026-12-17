import { describe, expect, it } from 'vitest';
import { cityByKey } from './canada.js';
import { DEFAULT_PROFILE, maxPrice } from './firstHome.js';
import { MAP_CITIES, cityReach, closestNext, gapTo, incomeMarks, suiteRent } from './reach.js';

const ratePct = 5.14;
const most = (n, c, units = 1) =>
  maxPrice({ profile: { ...DEFAULT_PROFILE, income: n.income, savings: n.savings, city: c.key }, units, ratePct, taxPct: c.taxPct, rentPerOtherUnit: units > 1 ? suiteRent(c) : 0, city: c.key }).price;

describe('cityReach', () => {
  it('covers the 27 named cities', () => {
    expect(MAP_CITIES).toHaveLength(27);
    expect(Object.keys(cityReach({ income: 110000, savings: 60000, ratePct }))).toHaveLength(27);
  });

  // Past about $200,000 the app's own search can jump over the $1.5 million
  // line, where 20% down starts; the map stays on the careful side there.
  it('agrees with the app’s "what you could buy" in every city', () => {
    for (const income of [40000, 60000, 90000, 110000, 137000, 180000]) {
      for (const savings of [10000, 40000, 60000, 200000]) {
        const n = { income, savings, ratePct };
        const r = cityReach(n);
        for (const c of MAP_CITIES) {
          expect([income, savings, c.key, r[c.key]]).toEqual([income, savings, c.key, most(n, c) >= c.price ? 'own' : most(n, c, 2) >= c.price ? 'suite' : null]);
        }
      }
    }
  });

  it('never loses a city when income or savings go up', () => {
    const own = (n) => Object.values(cityReach({ ...n, ratePct })).filter((v) => v === 'own').length;
    let last = -1;
    for (let income = 40000; income <= 260000; income += 20000) {
      const now = own({ income, savings: 80000 });
      expect(now).toBeGreaterThanOrEqual(last);
      last = now;
    }
  });
});

describe('closestNext', () => {
  it('names cities out of reach, nearest first, and what closes each gap does close it', () => {
    for (const n of [
      { income: 110000, savings: 60000, ratePct },
      { income: 80000, savings: 15000, ratePct },
      { income: 150000, savings: 30000, ratePct },
    ]) {
      const next = closestNext(n, 4);
      expect(next).toHaveLength(4);
      const r = cityReach(n);
      next.forEach((g, i) => {
        expect(r[g.city.key]).not.toBe('own');
        expect(g.short).toBeGreaterThan(0);
        expect(g.income + g.savings).toBeGreaterThan(0);
        if (i) expect(g.short).toBeGreaterThanOrEqual(next[i - 1].short);
        expect(cityReach({ income: n.income + g.income, savings: n.savings + g.savings, ratePct })[g.city.key]).toBe('own');
        expect(g.suite).toBe(r[g.city.key] === 'suite');
      });
    }
  });

  it('has nothing left to name when every city is in reach', () => {
    expect(closestNext({ income: 2000000, savings: 2000000, ratePct })).toEqual([]);
  });

  it('asks only for cash when income is already enough', () => {
    const g = gapTo({ income: 300000, savings: 5000, ratePct }, cityByKey('regina'));
    expect(g.income).toBe(0);
    expect(g.savings).toBeGreaterThan(0);
  });

  it('with a suite counted, skips the cities it already opened', () => {
    const n = { income: 110000, savings: 60000, ratePct };
    const r = cityReach(n);
    for (const g of closestNext(n, 3, true)) {
      expect(r[g.city.key]).toBe(null);
      expect(cityReach({ income: n.income + g.income, savings: n.savings + g.savings, ratePct })[g.city.key]).not.toBe(null);
    }
  });
});

describe('incomeMarks', () => {
  it('puts each mark where its city lights up', () => {
    const savings = 60000;
    const marks = incomeMarks({ savings, ratePct });
    expect(marks.length).toBeGreaterThan(15);
    for (const { key, at } of marks) {
      expect(cityReach({ income: at, savings, ratePct })[key]).toBe('own');
      expect(cityReach({ income: at - 1000, savings, ratePct })[key]).not.toBe('own');
    }
  });
});
