import { ArrowRight, ExternalLink } from 'lucide-react';
import { listingPageUrl, siteName, unitsOf } from '../lib/market.js';
import { FITS } from '../lib/journey.js';
import { money } from '../lib/format.js';
import { Button } from './ui.jsx';

const KIND = { 1: 'House', 2: 'Duplex', 3: 'Triplex', 4: 'Fourplex' };
const TONE = {
  good: 'bg-emerald-600/10 text-emerald-800 ring-emerald-600/25 dark:text-emerald-300 dark:ring-emerald-400/30',
  warn: 'bg-amber-500/10 text-amber-800 ring-amber-600/25 dark:text-amber-300 dark:ring-amber-400/30',
  muted: 'bg-well text-zinc-600 ring-(--line-strong) dark:text-zinc-400',
};

/**
 * One home in a list: whether it fits the person, what it is, and the three
 * numbers that decide it — price, the cash to close, and what it costs them a
 * month once the other units' rent is counted. Shared by "Homes for me" and
 * "Find your fit", so a home reads the same wherever it's shown.
 */
export default function ListingRow({ l, home, fit, taxKnown, rentNow = 0, nearby = '', onAnalyze }) {
  const units = unitsOf(l);
  const tone = fit ? TONE[FITS[fit.key].tone] : TONE.muted;
  return (
    <li className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${tone}`}>{fit ? FITS[fit.key].label : 'Tax bill not listed'}</span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {KIND[units] ?? `${units} units`}
            {l.beds?.length ? ` · ${l.beds.filter(Boolean).join(' + ')} bed` : ''}
          </span>
        </div>
        <p className="mt-1 truncate text-[15px] font-semibold text-zinc-950 dark:text-white">{l.address}</p>
        <p className="mt-0.5 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">{fit ? fit.reason : 'No property tax on the listing, so we can’t work out your cost yet.'}</p>
        {nearby && <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{nearby}</p>}
      </div>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2 sm:justify-end">
        <Num label="Price" value={money(l.price)} />
        <Num label="Cash to close" value={money(home.cashNeeded)} />
        <Num
          label={units > 1 ? 'Costs you, after rent' : 'Costs you'}
          value={taxKnown ? `${money(home.costToLive)}/mo` : '—'}
          sub={taxKnown && rentNow ? `rent now ${money(rentNow)}` : undefined}
          strong
        />
        <div className="flex gap-1.5">
          <a
            href={listingPageUrl(l.url, l.address)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-2 text-sm font-medium text-emerald-700 hover:bg-well dark:text-emerald-400"
            aria-label={`See ${l.address} on ${siteName(l.url)} (opens in a new tab)`}
          >
            Listing <ExternalLink className="size-3.5" aria-hidden />
          </a>
          <Button variant="ghost" className="px-2.5" onClick={() => onAnalyze(l)} aria-label={`Every number for ${l.address}`}>
            Numbers <ArrowRight className="size-3.5" aria-hidden />
          </Button>
        </div>
      </div>
    </li>
  );
}

function Num({ label, value, sub, strong = false }) {
  return (
    <div className="text-right">
      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{label}</p>
      <p className={`tabular text-sm ${strong ? 'font-semibold text-zinc-950 dark:text-white' : 'text-zinc-800 dark:text-zinc-200'}`}>{value}</p>
      {sub && <p className="tabular text-[11px] text-zinc-500 dark:text-zinc-400">{sub}</p>}
    </div>
  );
}
