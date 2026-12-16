import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { cityByKey } from '../lib/canada.js';
import { MAP_CITIES, cityReach, closestNext, gapTo, incomeMarks } from '../lib/reach.js';
import { DEFAULT_MARKET } from '../lib/market.js';
import { shareResult } from '../lib/shareResult.js';
import { money } from '../lib/format.js';
import { track } from '../lib/track.js';
import { handOver, handedOver } from '../lib/handover.js';
import { Rolling } from '../components/motion.jsx';
import CanadaMap, { nearestCity } from './CanadaMap.jsx';

// A household to start from, until they give their own numbers.
const SAMPLE = { income: 110000, savings: 60000 };
const INCOME = { min: 50000, max: 200000, step: 1000 };
const ratePct = DEFAULT_MARKET.rate;
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const lit = (reach, suite) => MAP_CITIES.filter((c) => reach[c.key] === 'own' || (suite && reach[c.key] === 'suite')).map((c) => c.key);

/** An amount that can be typed over, right in the sentence. */
function Amount({ value, onChange, label, className = '' }) {
  const [text, setText] = useState(null);
  const shown = text ?? money(value);
  const digits = (s) => Math.min(Number(s.replace(/\D/g, '')) || 0, 9999999);
  return (
    <span className={`nh-amount ${className}`}>
      {/* The same text, unseen, keeps the box as wide as the amount. */}
      <span aria-hidden>{shown || '$'}</span>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        size={1}
        aria-label={label}
        value={shown}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          setText(e.target.value === '' ? '' : money(digits(e.target.value)));
          onChange(digits(e.target.value));
        }}
        onBlur={() => setText(null)}
        onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
      />
    </span>
  );
}

/** What would close a gap, in words: "$3,000 more income". */
function closer({ income, savings }) {
  const parts = [income > 0 && `${money(income)} more income`, savings > 0 && `${money(savings)} more saved`].filter(Boolean);
  return parts.join(' and ');
}

/**
 * The first screen answers one question on one map: where could you buy?
 * Their income moves along the slider, and cities light up as a typical
 * house there comes within reach. The section after it names the cities
 * that are closest, and what would close each gap.
 */
export default function Opening({ onCity }) {
  const [before] = useState(handedOver);
  const [numbers, setNumbers] = useState(() => ({ ...SAMPLE, ...(before.income ? { income: before.income, savings: before.savings ?? SAMPLE.savings } : {}) }));
  const [suite, setSuite] = useState(false);
  const { income, savings } = numbers;

  // On arrival the slider glides to the sample income and the first cities light up; touching anything takes over.
  const [arriving, setArriving] = useState(() => !before.income && !reduced());
  const [glide, setGlide] = useState(90000);
  useEffect(() => {
    if (!arriving) return undefined;
    let raf = 0;
    let start = null;
    const step = (t) => {
      start ??= t + 650;
      const k = Math.min(Math.max((t - start) / 1500, 0), 1);
      setGlide(Math.round((90000 + (SAMPLE.income - 90000) * (1 - (1 - k) ** 3)) / 1000) * 1000);
      if (k < 1) raf = requestAnimationFrame(step);
      else setArriving(false);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [arriving]);
  const shown = arriving ? glide : income;

  const reach = useMemo(() => cityReach({ income: shown, savings, ratePct }), [shown, savings]);
  const own = lit(reach, false).length;
  const more = lit(reach, true).length - own;
  const count = own + (suite ? more : 0);

  const [typed, setTyped] = useState(Boolean(before.income));
  useEffect(() => {
    if (typed) track('quick_check');
  }, [typed]);

  // The note on the map: a city that has just lit up, for a moment, or one they tapped, until they move on.
  const [note, setNote] = useState(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [wave, setWave] = useState(false);
  const change = (next, nextSuite = suite) => {
    setArriving(false);
    const was = lit(reach, suite);
    const added = lit(cityReach({ ...next, ratePct }), nextSuite).filter((k) => !was.includes(k));
    clearTimeout(timer.current);
    if (added.length && added.length < 4) {
      setNote({ key: added.sort((a, b) => cityByKey(b).price - cityByKey(a).price)[0], just: true });
      timer.current = setTimeout(() => setNote(null), 1700);
    } else if (added.length || !note?.just) setNote(null);
    else timer.current = setTimeout(() => setNote(null), 900);
    setWave(nextSuite !== suite);
    setNumbers(next);
    setSuite(nextSuite);
  };
  const give = (part) => {
    setTyped(true);
    change({ income: shown, savings, ...part });
  };

  const map = useRef(null);
  const pick = (e) => {
    if (e.target.closest('a')) return;
    const key = nearestCity(map.current, e, 34);
    clearTimeout(timer.current);
    setNote(key && key !== note?.key ? { key } : key && note?.just ? { key } : null);
    if (key) onCity(key);
  };
  const hover = (e) => {
    if (e.pointerType === 'mouse') map.current.style.cursor = nearestCity(map.current, e, 22) ? 'pointer' : '';
  };
  const noted = note && cityByKey(note.key);
  const gap = useMemo(() => (noted && !note.just ? gapTo({ income: shown, savings, ratePct }, noted, suite) : null), [noted, note, shown, savings, suite]);

  const marks = useMemo(() => incomeMarks({ savings, ratePct, suite }).filter((m) => m.at > INCOME.min && m.at <= INCOME.max), [savings, suite]);
  const along = (v) => Math.min(Math.max((v - INCOME.min) / (INCOME.max - INCOME.min), 0), 1);

  const [shared, setShared] = useState('');
  const share = async () => {
    const r = await shareResult({
      text: `A typical house is within reach for me in ${count} of ${MAP_CITIES.length} Canadian cities${suite ? ', with a suite rented out' : ''}. See how many for you, free, on NorthKey:`,
      url: `${window.location.origin}/`,
      title: 'Where could you buy?',
    });
    setShared(r === 'copied' ? 'Copied. Paste it anywhere.' : r === 'failed' ? 'Couldn’t share from this browser.' : '');
  };
  // Only numbers they gave travel to the app, in this browser; the sample ones don't.
  const given = useRef(null);
  useEffect(() => {
    given.current = typed ? { income, savings } : null;
  }, [typed, income, savings]);
  const start = useCallback(() => given.current && handOver(given.current), []);

  // The list further down catches up once the slider rests, so dragging stays smooth.
  const [settled, setSettled] = useState({ income, savings, suite });
  useEffect(() => {
    const t = setTimeout(() => setSettled({ income, savings, suite }), 160);
    return () => clearTimeout(t);
  }, [income, savings, suite]);

  const id = useId();
  const all = MAP_CITIES.length;
  const line =
    count === 0 ? ['still out of reach in', `all ${all} Canadian cities.`] : count === all ? ['within reach in all', `${all} Canadian cities.`] : [<>within reach in <Rolling value={count} /> of</>, `${all} Canadian cities.`];

  return (
    <>
      <section id="top" className="nh" aria-label="Where could you buy?">
        <h1>
          <span className="nh-half">
            <span>On {money(shown)} a year,</span> <span>a typical house is</span>
          </span>{' '}
          <span className="nh-half">
            <span>{line[0]}</span> <span>{line[1]}</span>
          </span>
        </h1>

        {/* Taps on the map are a shortcut: every city is also in the list of homes further down. */}
        <div className="nh-map" onClick={pick} onPointerMove={hover}>
          <CanadaMap ref={map} reach={suite ? reach : Object.fromEntries(Object.entries(reach).map(([k, v]) => [k, v === 'own' ? v : null]))} wave={wave} noted={note?.key}>
            {noted && (
              <>
                <strong>{noted.name}</strong>
                {!note.just && (
                  <>
                    <span>Typical house {money(noted.price)}</span>
                    <span>{reach[note.key] === 'own' ? 'Within reach' : suite && reach[note.key] === 'suite' ? 'Within reach with a suite' : closer(gap) ? `Needs ${closer(gap)}` : 'Out of reach for now'}</span>
                    <a href={`/app/?view=listings&city=${note.key}`}>See homes for sale</a>
                  </>
                )}
              </>
            )}
          </CanadaMap>
          <p className="sr-only">{count > 0 && `Within reach: ${lit(reach, suite).map((k) => cityByKey(k).name).join(', ')}.`}</p>
        </div>

        <div className="nh-panel">
          <div className="nh-income">
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor={id}>Your household income</label>
              <Amount value={shown} onChange={(v) => give({ income: v })} label="Your household income, typed" className="nh-figure" />
            </div>
            <div className="nh-rail">
              <input
                id={id}
                type="range"
                className="nk-line"
                {...INCOME}
                value={Math.min(Math.max(shown, INCOME.min), INCOME.max)}
                aria-valuetext={`${money(shown)} a year: ${count} of ${all} cities`}
                onPointerDown={() => arriving && give({})}
                onChange={(e) => give({ income: Number(e.target.value) })}
              />
              <span aria-hidden>
                {marks.map((m) => (
                  <i key={m.key} data-on={shown >= m.at || undefined} style={{ '--at': along(m.at) }} />
                ))}
              </span>
            </div>
          </div>
          <label className="nh-suite">
            <input type="checkbox" role="switch" checked={suite} onChange={(e) => change({ income: shown, savings }, e.target.checked)} />
            <i aria-hidden />
            <span>Count rent from a suite</span>
            <em>{more > 0 ? <>+<Rolling value={more} /><b> {more === 1 ? 'city' : 'cities'}</b></> : null}</em>
          </label>
          <a href="/app/?view=home" onClick={start} className="nh-btn">
            Make my plan
          </a>
          <div className="nh-small">
            <p>
              With <Amount value={savings} onChange={(v) => give({ savings: v })} label="Saved for a home" /> saved, at a {ratePct}% rate
            </p>
            <button type="button" onClick={share} aria-label="Share my map">
              Share<span> my map</span>
            </button>
          </div>
          <p className="nh-fine">
            <span role="status">{shared}</span> Detached houses, fall 2026, minimum down payment.
          </p>
        </div>
      </section>
      <Next {...settled} onStart={start} />
    </>
  );
}

/** The cities just past their reach, nearest first, and what would close each gap. */
const Next = memo(function Next({ income, savings, suite, onStart }) {
  const next = useMemo(() => closestNext({ income, savings, ratePct }, 4, suite), [income, savings, suite]);
  return (
    <section aria-labelledby="next-title" className="nh-next">
      <div className="nk-shell">
        <div>
          <h2 id="next-title">{next.length ? 'Closest to reach next' : 'Every city on the map is in reach'}</h2>
          <p>
            {next.length
              ? 'A little more income, a little more saved or a suite to rent can close a gap. Your plan shows which one closes yours, and a check-in every month tells you what moved it.'
              : 'A typical house is within reach in every city we cover. Your plan works out the cash to close, the monthly cost and the homes that fit.'}
          </p>
          <a href="/app/?view=home" onClick={onStart} className="nh-btn">
            Make my plan
          </a>
        </div>
        {next.length > 0 && (
          <ol>
            {next.map((g) => (
              <li key={g.city.key}>
                <a href={`/app/?view=listings&city=${g.city.key}`}>
                  <strong>{g.city.name}</strong>
                  <span>Typical house {money(g.city.price)}</span>
                  <em>
                    {closer(g) || 'Out of reach for now'}
                    {g.suite && <small>or a suite to rent</small>}
                  </em>
                </a>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
});
