// Where in Canada a typical house is within reach, on one household's
// numbers: the question the homepage's map answers. A house is in reach when
// a lender would likely approve it and their savings cover the least down
// and the closing costs: the same test as everywhere else in the app.

import { CITIES } from './canada.js';
import { DEFAULT_PROFILE, buyCheck, incomeToQualify, maxPrice } from './firstHome.js';

/** The cities on the map: every one we have by name, without the "elsewhere in" entries. */
export const MAP_CITIES = CITIES.filter((c) => !c.key.endsWith('-other'));

/** What a basement or backyard suite brings: about 80% of the city's average two-bedroom rent. */
export const suiteRent = (city) => Math.round((city.rent * 0.8) / 25) * 25;

const profileFor = ({ income, savings }, city) => ({ ...DEFAULT_PROFILE, income, savings, city: city.key, entered: true });

function check(numbers, city, units) {
  const price = city.price;
  return buyCheck({
    profile: profileFor(numbers, city),
    price,
    units,
    ratePct: numbers.ratePct,
    taxesMonthly: (price * city.taxPct) / 1200,
    rentFromOthers: units > 1 ? suiteRent(city) : 0,
    city: city.key,
  });
}

/**
 * Every city on the map as 'own' (within reach on their income and savings),
 * 'suite' (within reach once a suite's rent counts) or null.
 */
export function cityReach(numbers) {
  return Object.fromEntries(MAP_CITIES.map((c) => [c.key, check(numbers, c, 1).canBuy ? 'own' : check(numbers, c, 2).canBuy ? 'suite' : null]));
}

/**
 * What stands between them and one city's typical house: the extra income a
 * lender would want (to the next $1,000), the extra cash for the least down
 * and closing (to the next $100), and whether a suite's rent would do it.
 * With `suite`, the rent is already counted.
 */
export function gapTo(numbers, city, suite = false) {
  const units = suite ? 2 : 1;
  const needs = incomeToQualify({ price: city.price, units, rentPerOtherUnit: suiteRent(city), ratePct: numbers.ratePct, taxPct: city.taxPct, debts: DEFAULT_PROFILE.debts, city: city.key });
  return {
    city,
    income: needs == null ? null : Math.max(needs - numbers.income, 0),
    savings: Math.ceil(check(numbers, city, units).shortCash / 100) * 100,
    suite: !suite && check(numbers, city, 2).canBuy,
  };
}

/** The `n` cities out of reach by the least, nearest first, each with its gap. */
export function closestNext(numbers, n = 3, suite = false) {
  const units = suite ? 2 : 1;
  const most = (c) => maxPrice({ profile: profileFor(numbers, c), units, rentPerOtherUnit: suiteRent(c), ratePct: numbers.ratePct, taxPct: c.taxPct, city: c.key }).price;
  return MAP_CITIES.filter((c) => !check(numbers, c, units).canBuy)
    .map((c) => ({ c, short: c.price - most(c) }))
    .sort((a, b) => a.short - b.short || a.c.price - b.c.price)
    .slice(0, n)
    .map(({ c, short }) => ({ ...gapTo(numbers, c, suite), short }));
}

/** The income at which each city's typical house comes into reach, savings aside: the marks under the slider. */
export function incomeMarks({ savings, ratePct, suite = false }) {
  return MAP_CITIES.filter((c) => check({ income: 0, savings, ratePct }, c, 1).shortCash === 0)
    .map((c) => ({ key: c.key, at: gapTo({ income: 0, savings, ratePct }, c, suite).income }))
    .filter((m) => m.at != null);
}
