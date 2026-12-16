import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, Share2 } from 'lucide-react';
import { CITIES, PROVINCES, cityByKey, provinceName } from '../lib/canada.js';
import { DEFAULT_PROFILE, benefits, maxPrice } from '../lib/firstHome.js';
import { DEFAULT_MARKET } from '../lib/market.js';
import { buyShareText, shareResult } from '../lib/shareResult.js';
import { money } from '../lib/format.js';
import { track } from '../lib/track.js';
import { handOver } from '../lib/handover.js';
import { Rolling } from '../components/motion.jsx';
import House from './House.jsx';

const placeName = (c) => c.name.replace(/^Elsewhere in /, '');
const nearest = (v, step) => Math.round(v / step) * step;
const suiteRent = (place) => nearest(place.rent * 0.8, 25);
const RENT_MAX = 3000;

/** A slider with its amount beside it, which can be typed into as well. */
function Slide({ label, value, onChange, max, step }) {
  const id = useId();
  const [text, setText] = useState(null);
  const digits = (s) => Math.min(Number(s.replace(/\D/g, '')) || 0, 9999999);
  return (
    <div className="hs-slide">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[15px] font-medium text-(--hs-soft)">
          {label}
        </label>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label={`${label}, typed`}
          className="hs-amount"
          value={text ?? money(value)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            setText(e.target.value === '' ? '' : money(digits(e.target.value)));
            onChange(digits(e.target.value));
          }}
          onBlur={() => setText(null)}
        />
      </div>
      <input id={id} type="range" className="nk-range" min={0} max={max} step={step} value={Math.min(value, max)} aria-valuetext={money(value)} onChange={(e) => onChange(Number(e.target.value))} style={{ '--at': Math.min(value / max, 1) }} />
    </div>
  );
}

/**
 * The first screen answers "what could I buy?", and shows it: the house
 * behind the sliders is as finished as their budget is, next to a typical
 * home in their city. Scrolling on, a suite's rent finishes it and lights
 * the windows; then night, the door open, and the way into their plan.
 */
export default function Hero({ city, onCity }) {
  const story = useRef(null);
  const [income, setIncome] = useState(DEFAULT_PROFILE.income);
  const [savings, setSavings] = useState(40000);
  const place = cityByKey(city);
  const [rent, setRent] = useState(null);
  const suite = rent ?? suiteRent(place);
  // Their own numbers: the first step of the funnel, and what the app starts from.
  const [typed, setTyped] = useState(false);
  useEffect(() => {
    if (typed) track('quick_check');
  }, [typed]);
  const own = (set) => (v) => (set(v), setTyped(true));

  const { alone, two, aid } = useMemo(() => {
    const profile = { ...DEFAULT_PROFILE, income, savings, city: place.key, entered: true };
    const common = { profile, ratePct: DEFAULT_MARKET.rate, taxPct: place.taxPct, city: place.key };
    const a = maxPrice({ ...common, units: 1 }).price;
    const t = maxPrice({ ...common, units: 2, rentPerOtherUnit: suite });
    return { alone: a, two: t, aid: benefits({ profile, price: a || place.price, units: 1 }).total };
  }, [income, savings, suite, place]);
  const share = Math.min(alone / place.price, 1);
  const pct = Math.round(share * 100);
  const gain = Math.max(two.price - alone, 0);
  const where = placeName(place);

  const [shared, setShared] = useState('');
  const send = async () => {
    const best = Math.max(two.price, alone);
    const r = await shareResult({ text: buyShareText(best, { withSuite: two.price > alone, place: where }), url: `${window.location.origin}/`, title: 'What could you buy?' });
    setShared(r === 'copied' ? 'Copied: paste it anywhere.' : r === 'failed' ? 'Couldn’t share from this browser.' : '');
  };
  // Only numbers they gave travel to the app, in this browser; the sample ones don't.
  const start = () => handOver({ city: place.key, ...(typed ? { income, savings } : {}) });

  return (
    <section id="top" ref={story} className="hs" aria-label="What could you buy?">
      <div className="hs-stage">
        <House story={story} share={share} rent={suite / RENT_MAX} />
      </div>

      <div className="hs-beats">
        <div className="hs-beat" id="tryit">
          <div className="hs-words">
            <h1>See what you can buy.</h1>
            <p className="hs-big" aria-live="polite">
              <Rolling value={alone} format={money} />
            </p>
            <p className="hs-line">
              {pct >= 100 ? `Enough for a typical ${money(place.price)} home in ` : `That builds ${pct}% of a typical ${money(place.price)} home in `}
              <span className="hs-city">
                <select aria-label="Where you’re buying" value={city} onChange={(e) => (setRent(null), onCity(e.target.value))}>
                  {PROVINCES.map((p) => (
                    <optgroup key={p.code} label={p.name}>
                      {CITIES.filter((c) => c.province === p.code).map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <span aria-hidden>
                  {where}
                  <ChevronDown className="ml-0.5 inline size-4" />
                </span>
              </span>
            </p>
            <div className="hs-slides">
              <Slide label="Your income, before tax" value={income} onChange={own(setIncome)} max={250000} step={1000} />
              <Slide label="Saved for a home" value={savings} onChange={own(setSavings)} max={150000} step={1000} />
            </div>
            <a href="/app/?view=home" onClick={start} className="hs-btn">
              Make my free plan
            </a>
            <p className="hs-note">
              No sign-up. Real lending rules at a {DEFAULT_MARKET.rate}% rate.{' '}
              {alone > 0 && (
                <button type="button" onClick={send}>
                  <Share2 className="inline size-3.5 align-[-2px]" aria-hidden /> Share your number
                </button>
              )}{' '}
              <span role="status">{shared}</span>
            </p>
          </div>
        </div>

        <div className="hs-beat">
          <div className="hs-words">
            <h2>Let the rent help finish it.</h2>
            <p className="hs-big" aria-live="polite">
              <Rolling value={two.price} format={money} />
            </p>
            <p className="hs-line">
              {gain > 0 ? `That’s ${money(gain)} more, with a suite rented out.` : two.limit === 'savings' ? 'Your savings set the limit here, so rent won’t raise the price yet. It still helps pay the mortgage.' : 'Add some rent to see what a suite could do.'}
            </p>
            <div className="hs-slides">
              <Slide label="Rent from a suite, a month" value={suite} onChange={setRent} max={RENT_MAX} step={25} />
            </div>
            <p className="hs-note">
              Insured lenders can count a second unit’s rent as income when you live in the other one. We start at about {money(suiteRent(place))}, typical for a suite in {where}.
            </p>
          </div>
        </div>

        <div className="hs-beat">
          <div className="hs-words">
            <h2>Get your key.</h2>
            <p className="hs-line">
              About {money(nearest(aid, 100))} in tax credits, refunds and rebates could help a first-time buyer in {provinceName(place.province)}. Your plan adds them up, and tells you the month you’d be ready.
            </p>
            <div className="hs-ways">
              <a href="/app/?view=home" onClick={start} className="hs-btn">
                Make my free plan
              </a>
              <a href={`/app/?view=listings&city=${place.key}`} className="hs-btn hs-btn-quiet">
                See homes for sale
              </a>
            </div>
            <p className="hs-note">House photo by Ronnie George on Unsplash. The build, dusk and night are edits.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
