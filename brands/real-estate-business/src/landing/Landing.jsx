import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, ClipboardCheck, Hammer, Landmark, MapPin, Menu, Plus, Tag, X } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { DEFAULT_PROFILE, RULES_CHECKED, closingCash, homeFor, maxPrice, minDownPayment, mortgagePlan } from '../lib/firstHome.js';
import { loanRate, monthlyPI } from '../lib/finance.js';
import { Reveal } from './motion.jsx';
import Hero from './Hero.jsx';
import { Rolling, withTransition } from '../components/motion.jsx';
import { cityByKey, guessCity } from '../lib/canada.js';
import CitySelect from '../components/CitySelect.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import AccountLink from '../components/AccountLink.jsx';
import { DEFAULT_MARKET, INDEX_DOC, dedupeListings, feedDoc, listingCity, listingTaxes, listingToDeal, localMarket, unitsOf } from '../lib/market.js';
import { money } from '../lib/format.js';

/**
 * NorthKey's front page at /. The look and words are its own; every
 * number comes from the same engine as the app (the buying rules, the
 * mortgage maths, the morning run's listings), and every link opens the
 * real tool. (This file replaces src/landing/Landing.jsx on the NorthKey
 * copy of the site; see scripts/rebrand.mjs.)
 */

const APP = '/app/';
const open = (view) => `${APP}?view=${view}`;
const SAMPLE = DEFAULT_PROFILE;
const placeName = (c) => c.name.replace(/^Elsewhere in /, '');
const suiteRent = (place) => Math.round((place.rent * 0.8) / 25) * 25;

const shell = 'mx-auto w-full max-w-6xl px-4 sm:px-6';
const eyebrow = 'text-xs font-bold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-300';
const h2 = 'font-display text-balance text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] text-zinc-900 sm:text-[48px] dark:text-white';
const lede = 'mt-5 max-w-2xl text-[17px] leading-relaxed text-zinc-500 sm:text-lg dark:text-zinc-400';
const section = 'py-14 sm:py-20';
const card = 'rounded-[24px] border border-hairline bg-(--panel)';
const soft = 'bg-(--soft)';
const primary =
  'inline-flex items-center justify-center gap-2 rounded-[12px] border border-(--accent) bg-(--accent) px-5 py-3 text-[15px] font-semibold text-(--accent-ink) transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)';
const secondary =
  'inline-flex items-center justify-center gap-2 rounded-[12px] border border-(--line-strong) bg-(--panel)/60 px-5 py-3 text-[15px] font-semibold text-zinc-900 transition hover:border-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) dark:text-zinc-100';
const textLink = 'inline-flex items-center gap-1.5 text-[15px] font-bold text-emerald-700 hover:underline underline-offset-4 dark:text-emerald-300';
const field = 'field w-full px-3.5 py-3 text-[15px] text-zinc-900 tabular-nums dark:text-zinc-100';
const label = 'mb-1.5 block text-sm font-semibold text-zinc-800 dark:text-zinc-200';

/** A file the morning run publishes under /data/: null while loading, false if it isn't there. */
function useData(doc, isValid) {
  const [state, setState] = useState({ doc: null, data: null });
  useEffect(() => {
    let live = true;
    fetch(`/data/${doc}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((f) => live && setState({ doc, data: isValid(f) ? f : false }))
      .catch(() => live && setState({ doc, data: false }));
    return () => {
      live = false;
    };
  }, [doc, isValid]);
  return state.doc === doc ? state.data : null;
}
const isFeed = (f) => Array.isArray(f?.listings);
const isIndex = (f) => !!f?.cities;

function useFeed(city) {
  const index = useData(INDEX_DOC, isIndex);
  const shown = listingCity(null, city, index || null);
  const raw = useData(feedDoc(shown), isFeed);
  const feed = useMemo(() => (raw ? { ...raw, listings: dedupeListings(raw.listings) } : raw), [raw]);
  return { feed, shown, index };
}

const longDate = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('en-CA', { month: 'long', day: 'numeric', year: 'numeric' }) : '');

/** "1234567.5" as "1,234,567.5": commas in the whole part, the decimals as typed. */
const withCommas = (raw) => {
  const [whole, dec] = String(raw).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return dec !== undefined ? `${grouped}.${dec}` : grouped;
};
const plain = (v) => (Number.isFinite(v) ? String(v) : '');

/** A number field that shows commas as you type and hands back a number. */
function NumberField({ id, children, value, onChange, suffix, range }) {
  const [text, setText] = useState(() => withCommas(plain(value)));
  const [lo, hi, step] = range ?? [];
  const at = Math.min(Math.max(n0(value), lo), hi);
  const change = (e) => {
    // Digits and one decimal point; commas are put back in their places.
    const [whole = '', ...rest] = e.target.value.replace(/[^\d.]/g, '').split('.');
    const clean = rest.length ? `${whole}.${rest.join('')}` : whole;
    setText(withCommas(clean));
    onChange(clean === '' || clean === '.' ? NaN : Number(clean));
  };
  return (
    <div>
      <label htmlFor={id} className={label}>
        {children}
      </label>
      <div className="relative">
        <input id={id} type="text" inputMode="decimal" autoComplete="off" value={text} onChange={change} className={`${field} ${suffix ? 'pr-12' : ''}`} />
        {suffix && <span className="pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center text-sm text-zinc-500">{suffix}</span>}
      </div>
      {range && (
        <input
          type="range"
          aria-label={`${children}, slider`}
          className="nk-range nk-range-day mt-1"
          min={lo}
          max={hi}
          step={step}
          value={at}
          style={{ '--at': (at - lo) / (hi - lo) }}
          onChange={(e) => {
            const v = Number(e.target.value);
            setText(withCommas(plain(v)));
            onChange(v);
          }}
        />
      )}
    </div>
  );
}
const n0 = (v) => (Number.isFinite(v) ? v : 0);

export default function Landing() {
  const [city, setCity] = useState(guessCity);
  const { feed, shown, index } = useFeed(city);
  return (
    <div className="min-h-dvh bg-(--page) text-zinc-900 antialiased dark:text-zinc-100">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-(--panel) focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Nav />
      <main id="main">
        <Hero city={city} onCity={setCity} />
        <Today feed={feed} shown={shown} picked={city} index={index} />
        <Paths />
        <Inside />
        <Calculators city={city} onCity={setCity} />
        <Pricing />
        <Faq />
      </main>
      <SiteFooter />
      <StickyStart />
    </div>
  );
}

const NAV = [
  ['Explore homes', '/homes/'],
  ['Listings', open('listings')],
  ['Calculators', '#calculator'],
  ['Find a lender', '/lenders/'],
  ['Pricing', '#pricing'],
  ['Ask a question', '/contact/'],
];

function Nav() {
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    if (!menu) return undefined;
    const close = (e) => e.key === 'Escape' && setMenu(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [menu]);
  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-(--page)">
      <div className={`${shell} flex h-(--hd) items-center justify-between gap-4`}>
        <a href="/" aria-label="NorthKey home" style={{ viewTransitionName: 'site-logo' }} className="min-w-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--accent)">
          <Logo />
        </a>
        <nav aria-label="Sections" className="hidden items-center gap-5 text-sm font-semibold text-zinc-600 lg:flex dark:text-zinc-400">
          {NAV.map(([text, href]) => (
            <a key={text} className="hover:text-zinc-900 dark:hover:text-white" href={href}>
              {text}
            </a>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <AccountLink className="max-sm:hidden" />
          <a href={open('portfolio')} className={`${secondary} max-sm:hidden px-5 py-2.5 text-sm whitespace-nowrap`}>
            My properties
          </a>
          <button
            type="button"
            onClick={() => setMenu((m) => !m)}
            aria-expanded={menu}
            aria-controls="site-menu"
            aria-label={menu ? 'Close menu' : 'Menu'}
            className="grid size-11 place-items-center rounded-[12px] border border-(--line-strong) text-zinc-700 hover:bg-well lg:hidden dark:text-zinc-300"
          >
            {menu ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>
      {menu && (
        <nav id="site-menu" aria-label="Menu" className="border-t border-hairline lg:hidden">
          <ul className={`${shell} divide-y divide-hairline py-2`}>
            {[...NAV, ['My properties', open('portfolio')], ['Sign in or your account', '/account/']].map(([text, href]) => (
              <li key={text}>
                <a href={href} onClick={() => setMenu(false)} className="block py-3 text-base font-semibold text-zinc-800 dark:text-zinc-200">
                  {text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}

/** On phones, once the first screen has scrolled away, one button back to the answer. */
function StickyStart() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow((document.getElementById('top')?.getBoundingClientRect().bottom ?? 0) < 0 && window.innerHeight + window.scrollY < document.body.scrollHeight - 400);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <div className={`fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-(--page)/95 p-3 backdrop-blur transition-transform duration-300 lg:hidden ${show ? 'translate-y-0' : 'translate-y-full'}`} style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }} aria-hidden={!show}>
      <a href={open('home')} tabIndex={show ? 0 : -1} className={`${primary} w-full`}>
        See what you can buy
      </a>
    </div>
  );
}

/** The morning run's feed for the city shown, run through the same numbers as the app's Listings tab. */
function Today({ feed, shown, picked, index }) {
  const place = cityByKey(shown);
  const wanted = cityByKey(picked);
  const covered = index ? Object.values(index.cities).filter((c) => c.count > 0).length : 0;
  const data = useMemo(() => {
    if (!feed) return null;
    const market = localMarket(DEFAULT_MARKET, shown);
    const active = feed.listings.filter((l) => (l.status ?? 'active') === 'active');
    const homes = active
      .filter((l) => unitsOf(l) >= 2 && unitsOf(l) <= 4 && listingTaxes(l, market) != null)
      .map((l) => ({ l, h: homeFor(listingToDeal(l, market, 'own'), { ...SAMPLE, city: shown }, market.rate) }))
      .filter((x) => x.h)
      .sort((a, b) => a.h.costToLive - b.h.costToLive);
    return { count: active.length, date: feed.lastRun?.date, top: homes.slice(0, 3) };
  }, [feed, shown]);
  return (
    <section id="listings" aria-labelledby="listings-title" className="scroll-mt-24 border-b border-hairline">
      <div className={`${shell} ${section}`}>
        <Reveal className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-3xl">
            <p className={eyebrow}>Daily listings · {covered > 1 ? `${covered} cities` : 'worked out for you'}</p>
            <h2 id="listings-title" className={`${h2} mt-4`}>
              Properties worth a closer look, selected for you
            </h2>
            <p className={lede}>Live in one unit, rent the others: this is what it would cost you each month, ranked from the lowest.</p>
            {shown !== picked && (
              <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                {wanted.key.endsWith('-other')
                  ? `Here’s ${placeName(place)} to show how it works.`
                  : `The morning run hasn’t reached ${placeName(wanted)} yet. Here’s ${placeName(place)} meanwhile.`}
              </p>
            )}
          </div>
          <a href="#calculator" className={`${secondary} shrink-0`}>
            Run my own numbers
          </a>
        </Reveal>
        <div className="mt-10 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">Lowest cost to live in right now</h3>
              <span className="rounded-full bg-(--soft) px-3 py-1 text-xs font-bold text-zinc-700 dark:text-zinc-300" aria-live="polite">
                {data ? `Updated ${longDate(data.date)}` : feed === false ? 'Couldn’t load listings' : 'Loading…'}
              </span>
            </div>
            <ol className="mt-4 grid gap-3">
              {(data?.top ?? [null, null, null]).map((x, i) => (
                <li key={i} className={`${card} flex items-center gap-4 rounded-[18px] p-4 sm:p-5`}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-(--soft) text-sm font-bold tabular-nums">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-zinc-900 dark:text-white">{x ? x.l.address : ' '}</span>
                    <span className="block truncate text-sm text-zinc-500 dark:text-zinc-400">
                      {x ? `${['', '', 'Duplex', 'Triplex', 'Fourplex'][unitsOf(x.l)]} · ${placeName(place)} · ${money(x.l.price)}` : ' '}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-display text-lg font-semibold text-zinc-900 sm:text-xl dark:text-white">{x ? <Rolling value={x.h.costToLive} format={money} /> : ''}</span>
                    <span className="block text-xs text-zinc-500 dark:text-zinc-400">{x ? `a month to live in · ${money(x.h.down)} down` : ''}</span>
                  </span>
                </li>
              ))}
            </ol>
            <a href={`${open('listings')}&city=${shown}`} className={`${textLink} mt-6`}>
              See all {data ? data.count : ''} worked-out listings <ArrowRight className="size-4" aria-hidden />
            </a>
          </div>
          <aside className="h-max rounded-[24px] border border-hairline bg-(--soft) p-6 sm:p-7">
            <h3 className="text-[22px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-white">The criteria behind each recommendation</h3>
            <ul className="mt-5 grid gap-3 text-[15px] text-zinc-600 dark:text-zinc-300">
              {['Real homes for sale, found this week, each with its real tax bill', 'What you put down, and what stays on the mortgage', 'What it costs you to live in once the other units’ rent comes in'].map((t) => (
                <li key={t} className="flex gap-2.5">
                  <Check className="mt-1 size-4 shrink-0 text-emerald-600 dark:text-emerald-300" aria-hidden /> {t}
                </li>
              ))}
            </ul>
            <p className="mt-6 border-t border-(--line-strong) pt-5 text-sm text-zinc-500 dark:text-zinc-400">
              Worked out for a sample buyer with {money(SAMPLE.income)} a year. Rents are the city’s averages; check your city’s suite rules and what a lender will accept.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}

const TABS = [
  ['mortgage', 'Monthly payment'],
  ['afford', 'Buying power'],
  ['closing', 'Upfront costs'],
  ['rental', 'Rental help'],
];

const PART_COLORS = ['bg-[#4a2f1f] dark:bg-[#e9dfce]', 'bg-[#ba9160]', 'bg-[#7a5a40] dark:bg-[#8f6d50]', 'bg-[#d5c3a4] dark:bg-[#5c4a38]'];

const inParts = (parts) => parts.map(([name, v], i) => [name, Math.max(v, 0), PART_COLORS[i]]).filter(([, v]) => v >= 0.5);

const PartsBar = ({ parts }) => (
  <div className="mt-2 flex h-3 gap-0.5" aria-hidden>
    {inParts(parts).map(([name, v, color]) => (
      <span key={name} className={`min-w-1 rounded-[3px] transition-[flex-grow] duration-500 ease-[cubic-bezier(.22,.9,.24,1)] motion-reduce:transition-none ${color}`} style={{ flexGrow: v, flexBasis: 0 }} />
    ))}
  </div>
);

/** What an answer is made of: one bar whose pieces stretch as the sliders move, and each piece named with its amount. */
function Parts({ parts, note }) {
  const shown = inParts(parts);
  return (
    <div className="mt-4">
      <PartsBar parts={parts} />
      <ul className="mt-3 grid gap-1.5 text-sm text-zinc-700 dark:text-zinc-300">
        {shown.map(([name, v, color]) => (
          <li key={name} className="flex items-center gap-2">
            <span className={`size-2.5 shrink-0 rounded-[3px] ${color}`} aria-hidden />
            <span className="flex-1">{name}</span>
            <span className="font-semibold text-zinc-900 tabular-nums dark:text-white">{money(v)}</span>
          </li>
        ))}
      </ul>
      {note && <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">{note}</p>}
    </div>
  );
}

/** Four calculators on the real rules: payment, what you can buy, cash to close, and what a suite adds. */
function Calculators({ city, onCity }) {
  const [tab, setTab] = useState('mortgage');
  const place = cityByKey(city);
  const [price, setPrice] = useState(500000);
  const [downPct, setDownPct] = useState(10);
  const [rate, setRate] = useState(DEFAULT_MARKET.rate);
  const [amort, setAmort] = useState(25);
  const [income, setIncome] = useState(SAMPLE.income);
  const [debts, setDebts] = useState(SAMPLE.debts);
  const [savings, setSavings] = useState(40000);
  const [suite, setSuite] = useState(() => suiteRent(place));

  const out = useMemo(() => {
    const p = n0(price);
    const down = (p * n0(downPct)) / 100;
    const profile = { ...SAMPLE, income: n0(income), debts: n0(debts), savings: n0(savings), city: place.key, entered: true };
    const common = { profile, ratePct: n0(rate), taxPct: place.taxPct, city: place.key };
    if (tab === 'mortgage') {
      const plan = mortgagePlan({ price: p, down, ratePct: n0(rate), province: place.province });
      const years = Math.min(Math.max(n0(amort), 1), 30);
      const payment = monthlyPI(plan.loan, loanRate(n0(rate), { country: 'ca' }), years);
      const interest = Math.min((plan.loan * loanRate(n0(rate), { country: 'ca' })) / 1200, payment);
      const short = down + 0.5 < minDownPayment(p, 1);
      return {
        label: 'Estimated monthly mortgage payment',
        value: payment,
        unit: '/mo',
        parts: [
          ['Goes to owning your home', payment - interest],
          ['Goes to interest', interest],
        ],
        partsNote: 'In the first month. Each month a little more goes to your home.',
        notes: [
          short ? `The least you can put down on ${money(p)} is ${money(minDownPayment(p, 1))}.` : null,
          plan.insured && plan.insurable ? `Includes ${money(plan.premium)} of mortgage default insurance, added to the loan.` : null,
          `${money(plan.loan)} borrowed at ${n0(rate)}% over ${years} years.`,
        ],
      };
    }
    if (tab === 'afford') {
      const r = maxPrice({ ...common, units: 1 });
      return {
        label: 'The most a lender would likely approve',
        value: r.price,
        notes: [r.limit === 'savings' ? 'Your savings set the limit: the down payment and closing costs.' : 'Your income sets the limit, under the stress test.', `Property tax at ${place.taxPct}% of the price a year, typical for ${placeName(place)}.`],
      };
    }
    if (tab === 'closing') {
      const plan = mortgagePlan({ price: p, down, ratePct: n0(rate), province: place.province });
      const c = closingCash({ price: p, city: place.key, premiumPst: plan.premiumPst });
      return {
        label: 'Cash you need to close',
        value: down + c.total,
        parts: [
          ['Down payment', down],
          ['Land transfer tax', c.ltt - c.refund],
          ['Legal, inspection, adjustments', c.other],
          ['Sales tax on mortgage insurance', c.premiumPst],
        ],
        notes: [c.refund > 0 ? `After ${money(c.refund)} off the land transfer tax for a first-time buyer.` : null],
      };
    }
    const alone = maxPrice({ ...common, units: 1 });
    const two = maxPrice({ ...common, units: 2, rentPerOtherUnit: n0(suite) });
    return {
      label: 'What you could buy with a suite rented out',
      value: two.price,
      parts: [
        ['On your own', Math.min(alone.price, two.price)],
        ['Added by the suite', Math.max(two.price - alone.price, 0)],
      ],
      notes: ['Insured lenders count the suite’s rent toward your income on a two-unit home you live in.'],
    };
  }, [tab, price, downPct, rate, amort, income, debts, savings, suite, place]);

  const inputs = {
    mortgage: [
      ['price', 'Home price', price, setPrice, [100000, 1500000, 5000]],
      ['down', 'Down payment', downPct, setDownPct, [5, 50, 0.5], '%'],
      ['rate', 'Interest rate', rate, setRate, [1, 10, 0.05], '%'],
      ['amort', 'Amortization', amort, setAmort, [5, 30, 1], 'yrs'],
    ],
    afford: [
      ['income', 'Household income, before tax', income, setIncome, [0, 300000, 1000]],
      ['debts', 'Monthly debt payments', debts, setDebts, [0, 3000, 25]],
      ['savings', 'Saved for buying', savings, setSavings, [0, 300000, 1000]],
      ['rate', 'Interest rate', rate, setRate, [1, 10, 0.05], '%'],
    ],
    closing: [
      ['price', 'Home price', price, setPrice, [100000, 1500000, 5000]],
      ['down', 'Down payment', downPct, setDownPct, [5, 50, 0.5], '%'],
    ],
    rental: [
      ['income', 'Household income, before tax', income, setIncome, [0, 300000, 1000]],
      ['savings', 'Saved for buying', savings, setSavings, [0, 300000, 1000]],
      ['debts', 'Monthly debt payments', debts, setDebts, [0, 3000, 25]],
      ['suite', 'Monthly rent the suite could bring', suite, setSuite, [0, 4000, 25]],
    ],
  }[tab];

  return (
    <section id="calculator" aria-labelledby="calc-title" className={`scroll-mt-24 ${soft}`}>
      <div className={`${shell} ${section}`}>
        <Reveal className="max-w-3xl">
          <p className={eyebrow}>A little clarity goes a long way</p>
          <h2 id="calc-title" className={`${h2} mt-4`}>
            Making sense of the numbers that matter.
          </h2>
          <p className={lede}>Free to try. No commitment. Just a starting point for a more confident conversation.</p>
        </Reveal>
        <div className="mt-10 flex flex-wrap gap-2" role="tablist" aria-label="Calculators">
          {TABS.map(([key, text]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => withTransition(() => setTab(key))}
              className={`rounded-[12px] border px-4 py-2.5 text-sm font-bold transition ${tab === key ? 'border-(--accent) bg-(--accent) text-(--accent-ink)' : 'border-(--line-strong) bg-(--panel) text-zinc-700 hover:border-emerald-500 dark:text-zinc-300'}`}
            >
              {text}
            </button>
          ))}
        </div>
        <div className={`${card} mt-5 grid gap-8 p-6 sm:p-9 lg:grid-cols-[1.2fr_1fr]`} role="tabpanel">
          {/* Phones: the answer stays in view above the sliders while they're dragged. */}
          <div className="sticky top-(--hd) z-10 -mx-6 -mt-6 -mb-2 rounded-t-[24px] border-b border-hairline bg-(--panel) px-6 pt-5 pb-4 sm:-mx-9 sm:-mt-9 sm:px-9 lg:hidden" aria-hidden>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{out.label}</p>
            <p className="font-display text-[34px] font-semibold leading-tight tracking-[-0.03em] text-zinc-900 dark:text-white">
              <Rolling value={out.value} format={money} />
              {out.unit && <span className="text-base font-medium tracking-normal text-zinc-500">{out.unit}</span>}
            </p>
            {out.parts && <PartsBar parts={out.parts} />}
          </div>
          <div className="grid content-start gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <CitySelect id="calc-city" label="Where" value={city} onChange={onCity} />
            </div>
            {inputs.map(([id, text, value, set, range, suffix]) => (
              <NumberField key={`${tab}-${id}`} id={`calc-${id}`} value={value} onChange={set} suffix={suffix} range={range}>
                {text}
              </NumberField>
            ))}
          </div>
          <div className="flex flex-col rounded-[18px] bg-(--soft) p-6" aria-live="polite">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-zinc-600 dark:text-zinc-300">Your starting point</p>
            <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">{out.label}</p>
            <p className="mt-1 font-display text-[40px] font-semibold leading-tight tracking-[-0.03em] text-zinc-900 dark:text-white">
              <Rolling value={out.value} format={money} />
              {out.unit && <span className="text-lg font-medium tracking-normal text-zinc-500">{out.unit}</span>}
            </p>
            {out.parts && <Parts parts={out.parts} note={out.partsNote} />}
            <ul className="mt-4 grid gap-1.5 text-sm text-zinc-600 dark:text-zinc-300">
              {out.notes.filter(Boolean).map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <a href={open('home')} className={`${textLink} mt-auto pt-6`}>
              Get the full picture <ArrowRight className="size-4" aria-hidden />
            </a>
          </div>
        </div>
        <p className="mt-5 max-w-3xl text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
          Estimates on the rules checked {longDate(RULES_CHECKED)}, not lending advice or a pre-approval. A lender or licensed broker confirms your real options.
        </p>
      </div>
    </section>
  );
}

const PATHS = [
  ['keys', 'Buying', 'From “can I even?” to the keys.', 'What you can buy, the cash to close, and homes that fit you.', 'Start my plan', open('home')],
  ['house', 'Selling', 'Know your number before an agent does.', 'What it’s likely worth, and what you walk away with.', 'What’s my home worth?', open('sell')],
  ['townhome', 'Investing', 'Every deal, run the way a lender runs it.', 'Cash flow, the debt cover ratio, and the most to pay.', 'Analyze a deal', open('analyze')],
  ['owners', 'Owning & renting out', 'Your properties, all in one place.', 'Rent, repairs, work done and tax time, kept together.', 'Open My properties', open('portfolio')],
];

/** Four ways in, one card each, so people pick their own path instead of reading about all of them. */
function Paths() {
  return (
    <section id="paths" aria-labelledby="paths-title" className="scroll-mt-24 border-b border-hairline">
      <div className={`${shell} py-14 sm:py-20`}>
        <Reveal className="max-w-3xl">
          <p className={eyebrow}>Start wherever you are</p>
          <h2 id="paths-title" className={`${h2} mt-3`}>
            What brings you here?
          </h2>
        </Reveal>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PATHS.map(([img, title, lead, body, cta, href], i) => (
            <Reveal key={title} delay={i * 50}>
              <a href={href} className={`${card} tile group flex h-full flex-col overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)`}>
                <img src={`/landing/hw/${img}.webp`} width="1200" height="670" loading="lazy" alt="" className="aspect-[16/10] w-full object-cover" />
                <span className="flex flex-1 flex-col p-5">
                  <span className="text-xl font-semibold tracking-tight text-zinc-900 font-display dark:text-white">{title}</span>
                  <span className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-emerald-600 dark:text-emerald-300">{lead}</span>
                  <span className="mt-3 text-[15px] text-zinc-600 dark:text-zinc-400">{body}</span>
                  <span className={`${textLink} mt-auto pt-4`}>
                    {cta} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </span>
              </a>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const INSIDE = [
  [Landmark, 'Money you can get', 'The FHSA, land transfer tax refunds, the buyers’ credit and the RRSP plan, added up for your province.', open('home')],
  [MapPin, 'Homes for sale by city', 'Every home we found in 27 cities, each worked out: rent, tax, cash flow and the cash to buy.', '/homes-for-sale/'],
  [ClipboardCheck, 'Suite permit guide', 'What your city allows for a basement or backyard suite, what to submit, and whether the rent pays it back.', open('home')],
  [Tag, 'Sell without the guesswork', 'What your home is likely worth, what you’d walk away with, and a free listing of your own.', '/sell/'],
  [Hammer, 'Build or renovate', 'Type in the rooms, or send a blueprint, and get a materials list with prices.', open('build')],
];

/** The rest of the toolbox, one short card each, so nothing in the app is hidden behind the four paths. */
function Inside() {
  return (
    <section id="inside" aria-labelledby="inside-title" className="scroll-mt-24 border-b border-hairline">
      <div className={`${shell} ${section}`}>
        <Reveal className="max-w-3xl">
          <p className={eyebrow}>What’s inside</p>
          <h2 id="inside-title" className={`${h2} mt-3`}>
            Everything a broker would check, before you call one.
          </h2>
        </Reveal>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {INSIDE.map(([Icon, title, body, href], i) => (
            <Reveal key={title} delay={i * 40}>
              <a href={href} className={`${card} tile group flex h-full flex-col p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)`}>
                <Icon className="size-5 text-emerald-700 dark:text-emerald-300" aria-hidden />
                <span className="mt-4 font-display text-lg font-semibold tracking-tight text-zinc-900 dark:text-white">{title}</span>
                <span className="mt-1.5 text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400">{body}</span>
                <span className="mt-auto pt-4">
                  <ArrowRight className="size-4 text-emerald-700 transition group-hover:translate-x-0.5 dark:text-emerald-300" aria-hidden />
                </span>
              </a>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Pricing() {
  const plans = [
    {
      name: 'Free',
      price: '$0',
      unit: 'forever',
      lead: 'Enough to see exactly where you stand today.',
      points: ['Your buying plan, checklists and next steps', 'Your first monthly check-in', 'Homes that fit you, every morning', 'What your home is worth, and what you’d walk away with', 'Materials lists from the rooms you type in', 'Deal analysis, listings and calculators'],
      cta: ['Start free', open('home')],
    },
    {
      name: 'Plus',
      tag: '7 days free',
      price: '$12',
      unit: '/ month, or $99 a year',
      lead: 'For the months between now and your keys.',
      points: ['A check-in every month: what moved your buying power, and your next three steps', 'Know the most to pay: an Offer Pack for any home', 'One home or three? See the best way to invest your savings', 'Find homes under market: tax, lender, estate and court sales', 'Price your home right with a pricing report', 'Not worth it? A full refund within 30 days'],
      cta: ['Start with a free check-in', open('checkin')],
    },
  ];
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-24 border-b border-hairline">
      <div className={`${shell} ${section}`}>
        <Reveal className="max-w-3xl">
          <h2 id="pricing-title" className={h2}>
            Free to start.
          </h2>
          <p className={lede}>Try the calculators without an account. Plus is there when it saves you time.</p>
        </Reveal>
        <div className="mt-12 grid max-w-4xl gap-4 md:grid-cols-2">
          {plans.map((p) => (
            <div key={p.name} className={`${card} flex flex-col p-7 ${p.tag ? 'border-2 border-emerald-600/70' : ''}`}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-white">{p.name}</h3>
                {p.tag && <span className="rounded-full bg-(--soft) px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">{p.tag}</span>}
              </div>
              <p className="mt-4 font-display text-[40px] font-semibold tracking-[-0.03em] text-zinc-900 dark:text-white">
                {p.price} <span className="text-base font-medium tracking-normal text-zinc-500">{p.unit}</span>
              </p>
              <p className="mt-2 text-[15px] text-zinc-600 dark:text-zinc-400">{p.lead}</p>
              <ul className="mt-6 grid gap-2.5 border-t border-hairline pt-6 text-[15px] text-zinc-700 dark:text-zinc-300">
                {p.points.slice(0, 6).map((x) => (
                  <li key={x} className="flex gap-2.5">
                    <Check className="mt-1 size-4 shrink-0 text-emerald-600 dark:text-emerald-300" aria-hidden /> {x}
                  </li>
                ))}
              </ul>
              <a href={p.cta[1]} className={`${p.tag ? primary : secondary} mt-8`}>
                {p.cta[0]}
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const FAQ = [
  [
    'Can I really buy a duplex with 5% down?',
    'In Canada, often yes, if you live in one of the units. A two-unit home uses the same minimums as a house: 5% of the first $500,000 and 10% of the rest. Three and four units need at least 10%.',
  ],
  [
    'Will a bank count the rent from the other unit?',
    'For a two-unit home you live in, insured lenders can count the rent toward your income; with three or four units, about half of it. The Rental help calculator shows both numbers side by side.',
  ],
  [
    'What does it cost?',
    'Looking around, the calculators, listings and plans cost nothing, and listing a home is free. Plus is $12 a month or $99 a year, with the first 7 days free, and a full refund within 30 days if it isn’t worth it.',
  ],
  [
    'I’ve never talked to a lender. Where do I start?',
    <>
      Start with our{' '}
      <a href="/lenders/" className="font-semibold text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-300">
        guide to finding a lender
      </a>
      : who lends, what to bring, what to ask, and how to check a broker’s licence in your province. Or ask us to introduce you to a licensed mortgage broker, free.
    </>,
  ],
  ['Is this financial advice?', 'No. These are careful estimates so you walk into a broker’s office knowing your numbers. A mortgage broker or lender confirms the real ones.'],
];

function Faq() {
  return (
    <section id="questions" aria-labelledby="faq-title" className={`scroll-mt-24 ${soft}`}>
      <div className={`${shell} ${section} grid gap-10 lg:grid-cols-[minmax(0,26rem)_1fr]`}>
        <div>
          <p className={eyebrow}>Good to know</p>
          <h2 id="faq-title" className={`${h2} mt-4`}>
            Good questions.
            <br />
            Clear answers.
          </h2>
          <p className={lede}>There’s no such thing as being “too early” to ask.</p>
          <a href="/contact/" className={`${secondary} mt-8`}>
            Ask your own question
          </a>
        </div>
        <div className="grid content-start gap-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="open-smooth group rounded-[18px] border border-hairline bg-(--panel)">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-5 font-bold text-zinc-900 marker:hidden dark:text-white [&::-webkit-details-marker]:hidden">
                {q}
                <Plus className="size-5 shrink-0 text-emerald-600 transition group-open:rotate-45 dark:text-emerald-300" aria-hidden />
              </summary>
              <p className="-mt-1 px-5 pb-5 text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
