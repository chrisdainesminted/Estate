// Numbers given on the homepage, carried into the app's first questions so
// nobody types them twice. They stay in this tab (sessionStorage) and never
// go in an address.

import { CITIES } from './canada.js';

const KEY = 'squarely-start';
const amount = (v) => (Number.isFinite(v) && v >= 0 && v < 1e8 ? Math.round(v) : null);

export function handOver(v) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    // Without storage the app just asks again.
  }
}

/** What the homepage handed over, checked: { city?, income?, savings? }. */
export function handedOver() {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) || '{}');
    const out = {};
    if (CITIES.some((c) => c.key === v?.city)) out.city = v.city;
    for (const k of ['income', 'savings']) if (amount(v?.[k]) != null) out[k] = amount(v[k]);
    return out;
  } catch {
    return {};
  }
}
