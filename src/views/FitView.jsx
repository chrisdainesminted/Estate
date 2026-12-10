import { useMemo, useState } from 'react';
import AsOf from '../components/AsOf.jsx';
import ListingRow from '../components/ListingRow.jsx';
import { STAGES, filterRows, rowsFor, stageBy, unknownBeds } from '../lib/fit.js';
import { withGift } from '../lib/firstHome.js';
import { cityByKey } from '../lib/canada.js';
import { Button, Card, SelectField, SkeletonCard, ViewHeader } from '../components/ui.jsx';
import { CityPicker } from './ListingsView.jsx';

const PAGE = 8;
const BUDGETS = [
  { value: 0, label: 'Any budget' },
  { value: 400000, label: 'Under $400,000' },
  { value: 600000, label: 'Under $600,000' },
  { value: 800000, label: 'Under $800,000' },
  { value: 1000000, label: 'Under $1,000,000' },
  { value: 1500000, label: 'Under $1,500,000' },
];
const BEDS = [
  { value: 0, label: 'Any' },
  { value: 1, label: '1 or more' },
  { value: 2, label: '2 or more' },
  { value: 3, label: '3 or more' },
  { value: 4, label: '4 or more' },
];
const UNITS = [
  { value: 0, label: 'Any' },
  { value: 1, label: 'A house, all yours' },
  { value: 2, label: 'Up to a duplex' },
  { value: 4, label: 'Up to a fourplex' },
];

/**
 * Find your fit: the same listings as "Homes for me", narrowed by the stage
 * someone is at rather than by a number they have to know first. The stage
 * only ever filters on what the listing really says — units, and bedrooms in
 * the unit you'd live in — so nothing here is a guess about the person.
 */
export default function FitView({ feedState, indexState, city, onCity, market, profile, onAnalyze, onView, nextStep }) {
  const { status, feed } = feedState;
  const [stage, setStage] = useState('any');
  const [maxPrice, setMaxPrice] = useState(0);
  const [minBeds, setMinBeds] = useState(0);
  const [maxUnits, setMaxUnits] = useState(0);
  const [showAll, setShowAll] = useState(false);

  const p = useMemo(() => withGift({ ...profile, city }), [profile, city]);
  const hidden = useMemo(() => new Set(market.hidden ?? []), [market.hidden]);
  const rows = useMemo(() => rowsFor({ listings: feed?.listings, market, profile: p, hidden }), [feed, market, p, hidden]);
  const shown = useMemo(() => filterRows(rows, { stage, maxPrice, minBeds, maxUnits }), [rows, stage, maxPrice, minBeds, maxUnits]);

  const place = cityByKey(city);
  const chosen = stageBy(stage);
  const setAside = unknownBeds(rows, stage);
  const reset = () => {
    setStage('any');
    setMaxPrice(0);
    setMinBeds(0);
    setMaxUnits(0);
  };
  const narrowed = stage !== 'any' || maxPrice || minBeds || maxUnits;

  return (
    <div className="space-y-6">
      <ViewHeader title="Find your fit" aside={<CityPicker city={city} index={indexState?.feed} onCity={onCity} />}>
        Homes in {place.name} for the life you’re living now. Pick where you’re at, then narrow it yourself.
      </ViewHeader>
      {nextStep}

      <Card className="space-y-5 p-5">
        <div>
          <p className="caption mb-2">Where you’re at</p>
          <div role="radiogroup" aria-label="Where you’re at" className="flex flex-wrap gap-2">
            {STAGES.map((s) => {
              const on = s.key === stage;
              return (
                <button
                  key={s.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setStage(s.key)}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset transition ${
                    on ? 'bg-emerald-600 text-white ring-emerald-600' : 'bg-well text-zinc-700 ring-(--line-strong) hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{chosen.blurb}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField id="fit-budget" label="Budget" value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))}>
            {BUDGETS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </SelectField>
          <SelectField id="fit-beds" label="Bedrooms where you’d live" value={minBeds} onChange={(e) => setMinBeds(Number(e.target.value))}>
            {BEDS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </SelectField>
          <SelectField id="fit-units" label="Kind of home" value={maxUnits} onChange={(e) => setMaxUnits(Number(e.target.value))}>
            {UNITS.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label}
              </option>
            ))}
          </SelectField>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {status === 'checking' ? 'Looking…' : `${shown.length} home${shown.length === 1 ? '' : 's'} of ${rows.length} in ${place.name}`}
          </p>
          {narrowed ? (
            <Button variant="ghost" onClick={reset}>
              Reset
            </Button>
          ) : null}
        </div>
      </Card>

      {!profile.entered && (
        <Card className="p-5 text-sm text-zinc-700 dark:text-zinc-300">
          The money on each home uses example numbers for now.{' '}
          <button type="button" onClick={() => onView('home')} className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
            Use your own
          </button>
        </Card>
      )}

      {status === 'checking' && <SkeletonCard className="h-96" />}

      {status !== 'checking' && !shown.length && (
        <Card className="p-6 text-sm text-zinc-600 dark:text-zinc-400">
          {setAside > 0 && setAside === rows.length
            ? `None of today's ${rows.length} listings in ${place.name} say how many bedrooms they have, so this stage has nothing to pick from. Homes for me shows all ${rows.length}, and a stage that doesn't ask about bedrooms still works here.`
            : `No home in ${place.name} answers that today. Widen the budget or the bedrooms, or try a nearby city — listings are found every morning.`}
        </Card>
      )}

      {shown.length > 0 && (
        <>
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
        </>
      )}

      {setAside > 0 && (
        <p className="px-1 text-xs text-zinc-500 dark:text-zinc-400">
          {setAside} home{setAside === 1 ? '' : 's'} in {place.name} {setAside === 1 ? 'is' : 'are'} left out of this stage: {setAside === 1 ? 'its listing doesn’t' : 'their listings don’t'} say how
          many bedrooms. They’re all in Homes for me.
        </p>
      )}

      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="text-sm text-zinc-700 dark:text-zinc-300">Buying it to rent out rather than live in? The listings view ranks every home by what it earns instead.</p>
        <Button onClick={() => onView('listings')}>All listings</Button>
      </Card>

      <AsOf className="px-1" />
    </div>
  );
}
