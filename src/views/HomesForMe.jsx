import { useMemo, useState } from 'react';
import AsOf from '../components/AsOf.jsx';
import { BellPlus, BellRing } from 'lucide-react';
import { rowsFor, sortFor } from '../lib/fit.js';
import { withGift } from '../lib/firstHome.js';
import { cityByKey } from '../lib/canada.js';
import { Button, Card, Segmented, SkeletonCard, ViewHeader } from '../components/ui.jsx';
import ListingRow from '../components/ListingRow.jsx';
import { CityPicker } from './ListingsView.jsx';

const todayIso = () => new Date().toISOString().slice(0, 10);

/**
 * Homes for me: today's listings that a first-time buyer could live in
 * (one to four units), each with what it would cost them a month, the cash
 * to close, and whether it fits them now, is a stretch, or isn't yet.
 * Listings without a published tax bill show last, without a monthly cost:
 * Squarely doesn't guess the tax.
 */
const PAGE = 8;

export default function HomesForMe({ feedState, indexState, city, onCity, market, profile, alerts = [], onAlerts, onAnalyze, onView, nextStep }) {
  const { status, feed } = feedState;
  const [show, setShow] = useState('all');
  // Eight at a time: a short list to look through, with the rest a tap away.
  const [showAll, setShowAll] = useState(false);
  const [noTax, setNoTax] = useState(false);
  const p = useMemo(() => withGift({ ...profile, city }), [profile, city]);
  const hidden = useMemo(() => new Set(market.hidden ?? []), [market.hidden]);

  const rows = useMemo(() => rowsFor({ listings: feed?.listings, market, profile: p, hidden }).sort(sortFor('any')), [feed, market, p, hidden]);

  const count = (k) => rows.filter((r) => r.fit?.key === k).length;
  const withTax = rows.filter((r) => r.taxKnown);
  const untaxed = rows.length - withTax.length;
  // Without the tax bill there's no honest monthly cost: those wait behind a button.
  const shown = show === 'all' ? (noTax ? rows : withTax) : rows.filter((r) => r.fit?.key === show);
  const place = cityByKey(city);
  const alert = alerts.find((a) => a.city === city && a.fits);
  const addAlert = () => onAlerts([...alerts, { city, types: ['single', 'small'], fits: true, since: todayIso(), seen: todayIso() }].slice(-10));

  return (
    <div className="space-y-6">
      <ViewHeader title="Homes for me" aside={<CityPicker city={city} index={indexState?.feed} onCity={onCity} />}>
        Homes for sale in {place.name} today, and what each would cost you{profile.gift > 0 ? ' (your family gift counted)' : ''}.
      </ViewHeader>
      {nextStep}

      {!profile.entered && (
        <Card className="p-5 text-sm text-zinc-700 dark:text-zinc-300">
          These use example numbers for now.{' '}
          <button type="button" onClick={() => onView('home')} className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
            Use your own
          </button>
        </Card>
      )}

      {status === 'checking' && <SkeletonCard className="h-96" />}
      {status !== 'checking' && !rows.length && (
        <Card className="p-6 text-sm text-zinc-600 dark:text-zinc-400">No homes of one to four units listed in {place.name} today. Try a nearby city, or check back tomorrow: listings are found every morning.</Card>
      )}

      {rows.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              stretch
              label="Show"
              value={show}
              onChange={setShow}
              options={[
                { value: 'all', label: `All ${withTax.length}` },
                { value: 'fits', label: `Fits ${count('fits')}` },
                { value: 'stretch', label: `Stretch ${count('stretch')}` },
                { value: 'notYet', label: `Not yet ${count('notYet')}` },
              ]}
            />
            {onAlerts &&
              (alert ? (
                <span className="inline-flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
                  <BellRing className="size-4" aria-hidden /> We’ll tell you when a new home fits
                </span>
              ) : (
                <Button onClick={addAlert}>
                  <BellPlus className="size-4" aria-hidden /> Tell me when a home fits
                </Button>
              ))}
          </div>
          {alert && <p className="-mt-3 text-xs text-zinc-500 dark:text-zinc-400">New matches show here. Add your email in the menu to get them by email too.</p>}

          <Card>
            <ul className="divide-y divide-hairline">
              {(showAll ? shown : shown.slice(0, PAGE)).map((r) => (
                <ListingRow key={r.l.id} {...r} rentNow={profile.rentNow} onAnalyze={onAnalyze} />
              ))}
            </ul>
          </Card>
          {!showAll && shown.length > PAGE && (
            <Button className="w-full" onClick={() => setShowAll(true)}>
              Show {shown.length - PAGE} more
            </Button>
          )}
          {show === 'all' && untaxed > 0 && (
            <Button variant="ghost" onClick={() => setNoTax((v) => !v)}>
              {noTax ? 'Hide' : 'Show'} {untaxed} home{untaxed === 1 ? '' : 's'} whose listing doesn’t give the tax bill
            </Button>
          )}
          <p className="px-1 text-xs text-zinc-500 dark:text-zinc-400">
            <strong className="font-semibold">Fits:</strong> you could buy it now. <strong className="font-semibold">Stretch:</strong> within a year of saving.
          </p>
          <details className="px-1 text-xs text-zinc-500 dark:text-zinc-400">
            <summary className="cursor-pointer font-medium text-emerald-700 dark:text-emerald-400">How this works</summary>
            <p className="mt-1">
              Each home uses the smallest down payment allowed, today’s rate, mortgage insurance, the listing’s tax bill, home insurance and money for repairs. Rent from other units is
              the listing’s, or the city’s average. A lender makes the final call.
            </p>
          </details>
          <AsOf className="px-1" />
        </>
      )}
    </div>
  );
}
