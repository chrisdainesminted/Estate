// Who a home is for.
//
// People describe themselves by stage — just starting, a growing family,
// downsizing — so the page asks that, and turns it into filters over what a
// listing actually tells us: how many units it has, and how many bedrooms the
// unit you would live in has. Not age, and not a lifestyle quiz: the feed
// can't answer those, and a filter that pretends to is worse than none.
//
// A row here is the shape the listing views build: { l, home, fit, taxKnown }.

import { listingPageUrl, listingTaxes, listingToDeal, unitsOf } from './market.js';
import { homeFor, withGift } from './firstHome.js';
import { fitFor } from './journey.js';

export const STAGES = [
  {
    key: 'any',
    label: 'Any stage',
    blurb: 'Every home for sale in this city, one to four units.',
  },
  {
    key: 'first',
    label: 'Just starting',
    blurb: 'Homes you could buy today, or within a year of saving — one or two units.',
    needsProfile: true,
  },
  {
    key: 'family',
    label: 'Growing family',
    blurb: 'Three bedrooms or more in the part you would live in, as a whole house or with one tenant.',
  },
  {
    key: 'tenant',
    label: 'A tenant helps pay',
    blurb: 'Two to four units: you live in one, and the rent from the others pays down the mortgage.',
  },
  {
    key: 'downsizing',
    label: 'Downsizing',
    blurb: 'One or two bedrooms, cheapest to live in first.',
  },
];

export const STAGE_KEYS = STAGES.map((s) => s.key);
export const stageBy = (key) => STAGES.find((s) => s.key === key) ?? STAGES[0];

const known = (listing) => (Array.isArray(listing?.beds) ? listing.beds.filter((n) => Number.isFinite(n) && n > 0) : []);

/** Bedrooms in the whole building, or null when the listing doesn't say. */
export function bedsOf(listing) {
  const b = known(listing);
  return b.length ? b.reduce((a, c) => a + c, 0) : null;
}

/**
 * Bedrooms in the unit you'd live in — the biggest one, since that's the one
 * an owner keeps. A 4+1 duplex is a family home; a 2+2+2 triplex is not,
 * even though it has more bedrooms in total.
 */
export function bedsInYourUnit(listing) {
  const b = known(listing);
  return b.length ? Math.max(...b) : null;
}

/**
 * Whether a home suits the stage. `fitKey` is fitFor()'s answer for the
 * person, where there is one. A stage that asks about bedrooms turns down a
 * listing that doesn't give them, rather than guess.
 */
export function matchesStage(listing, stage, fitKey = null) {
  const units = unitsOf(listing);
  const yours = bedsInYourUnit(listing);
  switch (stage) {
    case 'first':
      return units <= 2 && (fitKey === 'fits' || fitKey === 'stretch');
    case 'family':
      return units <= 2 && yours != null && yours >= 3;
    case 'tenant':
      return units >= 2 && units <= 4;
    case 'downsizing':
      return yours != null && yours <= 2;
    default:
      return true;
  }
}

/** How many of these listings a stage sets aside for want of a bedroom count. */
export function unknownBeds(rows, stage) {
  if (stage !== 'family' && stage !== 'downsizing') return 0;
  return rows.filter((r) => bedsInYourUnit(r.l) == null).length;
}

const ORDER = { fits: 0, stretch: 1, notYet: 2 };
const cost = (r) => (r.taxKnown && Number.isFinite(r.home?.costToLive) ? r.home.costToLive : Infinity);

/** The order that answers the stage: what you can have first, then what it costs you. */
export function sortFor(stage) {
  if (stage === 'any' || stage === 'first') {
    return (a, b) => (a.fit ? ORDER[a.fit.key] : 3) - (b.fit ? ORDER[b.fit.key] : 3) || cost(a) - cost(b) || a.l.price - b.l.price;
  }
  return (a, b) => cost(a) - cost(b) || a.l.price - b.l.price;
}

/**
 * The homes to show: the stage, then the three things people narrow by
 * themselves. `maxPrice` and `minBeds` of 0 or null mean no limit; `maxUnits`
 * likewise.
 */
export function filterRows(rows, { stage = 'any', maxPrice = null, minBeds = 0, maxUnits = null } = {}) {
  return rows
    .filter((r) => {
      if (!matchesStage(r.l, stage, r.fit?.key)) return false;
      if (maxPrice && r.l.price > maxPrice) return false;
      if (maxUnits && unitsOf(r.l) > maxUnits) return false;
      if (minBeds) {
        const yours = bedsInYourUnit(r.l);
        if (yours == null || yours < minBeds) return false;
      }
      return true;
    })
    .sort(sortFor(stage));
}

/**
 * The homes a person could live in, each with the deal behind it, what it
 * would cost them, and whether it fits them today. Sold homes, hidden ones,
 * anything over four units and listings with no page to open are left out.
 * Unsorted: sortFor() and filterRows() decide the order.
 */
export function rowsFor({ listings = [], market, profile, hidden = new Set() }) {
  const p = withGift(profile);
  return listings
    .filter((l) => (l.status ?? 'active') === 'active' && listingPageUrl(l.url, l.address) && unitsOf(l) <= 4 && !hidden.has(l.id))
    .map((l) => {
      const deal = listingToDeal(l, market, 'own');
      const taxKnown = listingTaxes(l, market) != null;
      const home = homeFor(deal, p, market.rate);
      return { l, deal, home, taxKnown, fit: taxKnown ? fitFor(home, p) : null };
    });
}
