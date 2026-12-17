import { useEffect, useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { DEFAULT_PROFILE, RULES_CHECKED, closingCash, homeFor, maxPrice, minDownPayment, mortgagePlan } from '../lib/firstHome.js';
import { loanRate, monthlyPI } from '../lib/finance.js';
import { Reveal } from './motion.jsx';
import Opening from './Hero.jsx';
import { PLACES } from './CanadaMap.jsx';
import { Rolling, withTransition } from '../components/motion.jsx';
import { CITIES, PROVINCES, cityByKey, guessCity } from '../lib/canada.js';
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

const shell = 'nk-shell';
const h2 = 'nk-h2';
const lede = 'mt-5 max-w-[34rem] text-[17px] leading-relaxed text-zinc-600 dark:text-zinc-400';
const section = 'py-20 sm:py-28';
const primary = 'nh-btn';
const secondary = 'nh-btn nh-btn-line';
const textLink = 'nk-link';
const field = 'field w-full py-2.5 text-[17px] text-zinc-900 tabular-nums dark:text-zinc-100';
const label = 'block text-sm font-medium text-zinc-600 dark:text-zinc-400';

const isFeed = (f) => Array.isArray(f?.listings);
const isIndex = (f) => !!f?.cities;
const files = new Map();

/** A file the listings run publishes under /data/, asked for once: null where it isn't there. */
function load(doc, isValid) {
  if (!files.has(doc)) {
    files.set(
      doc,
      fetch(`/data/${doc}.json`)
        .then((r) => (r.ok ? r.json() : null))
        .then((f) => (isValid(f) ? f : null))
        .catch(() => null),
    );
  }
  return files.get(doc);
}

const HOMES = 4;

/** A city's duplexes, triplexes and fourplexes with a tax bill we can check, worked out like the app's Listings tab, cheapest to live in first. */
function workedOut(feed, key) {
  const market = localMarket(DEFAULT_MARKET, key);
  const active = dedupeListings(feed.listings).filter((l) => (l.status ?? 'active') === 'active');
  const homes = active
    .filter((l) => unitsOf(l) >= 2 && unitsOf(l) <= 4 && listingTaxes(l, market) != null)
    .map((l) => ({ l, h: homeFor(listingToDeal(l, market, 'own'), { ...SAMPLE, city: key }, market.rate) }))
    .filter((x) => x.h)
    .sort((a, b) => a.h.costToLive - b.h.costToLive);
  return { shown: key, count: active.length, date: feed.lastRun?.date, top: homes.slice(0, HOMES) };
}

/** Homes in the city picked, or in the nearest one with enough of them to show. Keeps the last city's up while the next one loads. */
function useHomes(picked) {
  const [homes, setHomes] = useState(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const index = await load(INDEX_DOC, isIndex);
      const first = listingCity(null, picked, index);
      const from = PLACES[picked] ?? PLACES[first];
      const far = (key) => Math.hypot(PLACES[key][0] - from[0], PLACES[key][1] - from[1]);
      const others = Object.keys(PLACES)
        .filter((key) => key !== first && index?.cities[key]?.count >= 20)
        .sort((a, b) => far(a) - far(b));
      let best = null;
      for (const key of [...(PLACES[picked] && first !== picked ? [] : [first]), ...others].slice(0, 6)) {
        const feed = await load(feedDoc(key), isFeed);
        if (!live) return;
        const got = feed && workedOut(feed, key);
        if (got && got.top.length > (best?.top.length ?? -1)) best = got;
        if (best?.top.length >= HOMES - 1) break;
      }
      if (live) setHomes(best ? { ...best, picked } : { picked, failed: true });
    })();
    return () => {
      live = false;
    };
  }, [picked]);
  return homes;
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
        <input id={id} type="text" inputMode="decimal" autoComplete="off" value={text} onChange={change} className={`${field} ${suffix ? 'pr-8' : ''}`} />
        {suffix && <span className="pointer-events-none absolute inset-y-0 right-0 grid place-items-center text-sm text-zinc-500">{suffix}</span>}
      </div>
      {range && (
        <input
          type="range"
          aria-label={`${children}, slider`}
          className="nk-line -mt-2"
          min={lo}
          max={hi}
          step={step}
          value={at}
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
  return (
    <div className="nk-home min-h-dvh bg-(--page) text-zinc-900 antialiased dark:text-zinc-100">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-(--panel) focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Nav />
      <main id="main">
        <Opening onCity={setCity} />
        <Today picked={city} onCity={setCity} />
        <Paths />
        <Inside />
        <Calculators city={city} onCity={setCity} />
        <Pricing />
        <Faq />
      </main>
      <SiteFooter width="nk-foot" />
      <StickyStart />
    </div>
  );
}

const NAV = [
  ['Buy', open('home')],
  ['Sell', '/sell/'],
  ['Invest', open('analyze')],
  ['Homes for sale', open('listings')],
  ['Pricing', '#pricing'],
];
// The menu on phones has room for the rest.
const MORE = [['Calculators', '#calculator'], ['Homes for rent', '/homes/'], ['Find a lender', '/lenders/'], ['Ask a question', '/contact/'], ['My properties', open('portfolio')], ['Sign in or your account', '/account/']];

function Nav() {
  const [menu, setMenu] = useState(false);
  const [down, setDown] = useState(false);
  useEffect(() => {
    const on = () => setDown(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    if (!menu) return undefined;
    const close = (e) => e.key === 'Escape' && setMenu(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [menu]);
  return (
    <header className={`sticky top-0 z-30 border-b bg-(--page) transition-colors duration-300 ${down || menu ? 'border-hairline' : 'border-transparent'}`}>
      <div className={`${shell} flex h-(--hd) items-center justify-between gap-6`}>
        <a href="/" aria-label="NorthKey home" style={{ viewTransitionName: 'site-logo' }} className="min-w-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--accent)">
          <Logo className="h-[42px] sm:h-[54px]" />
        </a>
        <div className="flex shrink-0 items-center gap-9">
          <nav aria-label="Sections" className="hidden items-center gap-9 text-[15px] font-medium lg:flex">
            {NAV.map(([text, href]) => (
              <a key={text} className="nk-nav" href={href}>
                {text}
              </a>
            ))}
          </nav>
          <AccountLink className="nk-nav rounded-none! px-0! py-1! text-[15px]! text-zinc-900! max-lg:hidden dark:text-zinc-100! [&_svg]:hidden" />
          <button type="button" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-controls="site-menu" aria-label={menu ? 'Close menu' : 'Menu'} className="-mr-2.5 grid size-11 place-items-center lg:hidden">
            {menu ? (
              <X className="size-6" strokeWidth={1.6} aria-hidden />
            ) : (
              <svg width="24" height="12" viewBox="0 0 24 12" aria-hidden>
                <path d="M0 1H24M0 11H24" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            )}
          </button>
        </div>
      </div>
      {menu && (
        <nav id="site-menu" aria-label="Menu" className="nk-menu lg:hidden">
          <ul className={shell}>
            {NAV.map(([text, href]) => (
              <li key={text}>
                <a href={href} onClick={() => setMenu(false)} className="nk-serif block py-2 text-[34px] leading-tight">
                  {text}
                </a>
              </li>
            ))}
          </ul>
          <ul className={`${shell} mt-7 grid grid-cols-2 gap-x-6 border-t border-hairline pt-5`}>
            {MORE.map(([text, href]) => (
              <li key={text}>
                <a href={href} onClick={() => setMenu(false)} className="block py-2.5 text-[15px] font-medium">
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
        Make my plan
      </a>
    </div>
  );
}

/** A city, chosen right in the heading. */
function CityInline({ value, onChange }) {
  return (
    <span className="nk-city">
      <select aria-label="City" value={value} onChange={(e) => onChange(e.target.value)}>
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
      <span aria-hidden>{placeName(cityByKey(value))}</span>
    </span>
  );
}

/** Real homes whose other units pay part of the mortgage, in the city picked or the nearest one with enough to show. */
function Today({ picked, onCity }) {
  const homes = useHomes(picked);
  const ready = homes?.picked === picked;
  const shown = ready && homes.shown ? homes.shown : picked;
  const place = placeName(cityByKey(shown));
  const wanted = placeName(cityByKey(picked));
  return (
    <section id="listings" aria-labelledby="listings-title" className="scroll-mt-24">
      <div className={`${shell} ${section}`}>
        <Reveal>
          <h2 id="listings-title" className={`${h2} max-w-[20ch]`}>
            Homes that help pay for themselves in <CityInline value={shown} onChange={onCity} />
          </h2>
          <p className={lede}>
            Live in one unit and rent out the others. Here’s what each would cost you a month, lowest first.
            {shown !== picked && ` Too few homes in ${wanted} list a tax bill we can check, so these are in the nearest city with enough.`}
          </p>
        </Reveal>
        {homes?.failed ? (
          <p className="mt-10 text-[17px] text-zinc-600 dark:text-zinc-400">The listings couldn’t load just now. They’re in the app too.</p>
        ) : (
          <ol className="nk-homes" data-waiting={!ready || undefined}>
            {(homes?.top ?? Array(HOMES).fill(null)).map((x, i) => (
              <li key={i}>
                <strong>{x ? x.l.address : ' '}</strong>
                <span>{x ? `${['', '', 'Duplex', 'Triplex', 'Fourplex'][unitsOf(x.l)]}, ${money(x.l.price)}, ${money(x.h.down)} down` : ' '}</span>
                <em>
                  {x && <Rolling value={Math.abs(Math.round(x.h.costToLive))} format={money} />}
                  {x && <small>{x.h.costToLive < 0 ? ' a month to you' : ' a month'}</small>}
                </em>
              </li>
            ))}
          </ol>
        )}
        <div className="mt-9 flex flex-wrap items-baseline justify-between gap-x-12 gap-y-5">
          <a href={`${open('listings')}&city=${shown}`} className={textLink}>
            See all {ready && homes.count ? `${homes.count} ` : ''}homes in {place}
          </a>
          <p className="max-w-[42rem] text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
            {ready && homes.date ? `Listings found ${longDate(homes.date)}. ` : ''}Each uses its real tax bill, the city’s average rents and the least down. Check your city’s suite rules and what a lender will accept.
          </p>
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
    <section id="calculator" aria-labelledby="calc-title" className="scroll-mt-24 bg-(--soft)">
      <div className={`${shell} ${section}`}>
        <Reveal>
          <h2 id="calc-title" className={h2}>
            Work out the numbers yourself
          </h2>
          <p className={lede}>The same rules a lender uses, free and without an account.</p>
        </Reveal>
        <div className="nk-tabs" role="tablist" aria-label="Calculators">
          {TABS.map(([key, text]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => withTransition(() => setTab(key))}>
              {text}
            </button>
          ))}
        </div>
        <div className="grid gap-10 bg-(--page) p-6 sm:p-10 lg:grid-cols-[1.15fr_1fr] lg:gap-20 lg:p-14" role="tabpanel">
          {/* Phones: the answer stays in view above the sliders while they're dragged. */}
          <div className="sticky top-(--hd) z-10 -mx-6 -mt-6 -mb-4 border-b border-hairline bg-(--page) px-6 pt-5 pb-4 sm:-mx-10 sm:-mt-10 sm:px-10 lg:hidden" aria-hidden>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{out.label}</p>
            <p className="nk-serif text-[40px] leading-tight">
              <Rolling value={out.value} format={money} />
              {out.unit && <span className="text-xl">{out.unit}</span>}
            </p>
            {out.parts && <PartsBar parts={out.parts} />}
          </div>
          <div className="grid content-start gap-x-10 gap-y-7 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <CitySelect id="calc-city" label="Where" value={city} onChange={onCity} />
            </div>
            {inputs.map(([id, text, value, set, range, suffix]) => (
              <NumberField key={`${tab}-${id}`} id={`calc-${id}`} value={value} onChange={set} suffix={suffix} range={range}>
                {text}
              </NumberField>
            ))}
          </div>
          <div className="flex flex-col" aria-live="polite">
            <p className="text-[15px] text-zinc-600 dark:text-zinc-400">{out.label}</p>
            <p className="nk-serif mt-1 text-[56px] leading-tight sm:text-[72px]">
              <Rolling value={out.value} format={money} />
              {out.unit && <span className="text-[28px]">{out.unit}</span>}
            </p>
            {out.parts && <Parts parts={out.parts} note={out.partsNote} />}
            <ul className="mt-4 grid gap-1.5 text-sm text-zinc-600 dark:text-zinc-300">
              {out.notes.filter(Boolean).map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <div className="mt-auto pt-8">
              <a href={open('home')} className={textLink}>
                Put it in my plan
              </a>
            </div>
          </div>
        </div>
        <p className="mt-6 max-w-3xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          Estimates on the rules checked {longDate(RULES_CHECKED)}, not lending advice or a pre-approval. A lender or licensed broker confirms your real options.
        </p>
      </div>
    </section>
  );
}

const PATHS = [
  ['keys', 'Buying', 'What you can buy, the cash to close, and homes that fit you.', 'Make my plan', open('home')],
  ['house', 'Selling', 'What your home is likely worth, and what you walk away with.', 'Find my home’s value', open('sell')],
  ['townhome', 'Investing', 'Cash flow, what a lender will check, and the most to pay.', 'Analyze a deal', open('analyze')],
  ['owners', 'Renting out', 'Rent, repairs and tax time for every property, in one place.', 'Open my properties', open('portfolio')],
];

/** Four ways in, one picture each, so people pick their own path instead of reading about all of them. */
function Paths() {
  return (
    <section id="paths" aria-labelledby="paths-title" className="scroll-mt-24">
      <div className={`${shell} ${section}`}>
        <Reveal>
          <h2 id="paths-title" className={h2}>
            What brings you here?
          </h2>
        </Reveal>
        <div className="nk-paths">
          {PATHS.map(([img, title, body, cta, href]) => (
            <a key={title} href={href}>
              <span className="nk-photo">
                <img src={`/landing/hw/${img}.webp`} width="1200" height="670" loading="lazy" alt="" />
              </span>
              <span className="nk-serif mt-5 text-[30px] leading-tight">{title}</span>
              <span className="mt-2 text-[16px] leading-relaxed text-zinc-600 dark:text-zinc-400">{body}</span>
              <span className="mt-4">
                <span className={textLink}>{cta}</span>
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

const INSIDE = [
  ['Money you can get', 'The FHSA, land transfer tax refunds, the buyers’ credit and the RRSP plan, added up for your province.', open('home')],
  ['Homes for sale by city', 'Every home we found in 27 cities, each worked out: rent, tax, cash flow and the cash to buy.', '/homes-for-sale/'],
  ['Suite permit guide', 'What your city allows for a basement or backyard suite, what to submit, and whether the rent pays it back.', open('home')],
  ['Sell without the guesswork', 'What your home is likely worth, what you’d walk away with, and a free listing of your own.', '/sell/'],
  ['Build or renovate', 'Type in the rooms, or send a blueprint, and get a materials list with prices.', open('build')],
];

/** The rest of the toolbox, a line each, so nothing in the app is hidden behind the four paths. */
function Inside() {
  return (
    <section id="inside" aria-labelledby="inside-title" className="scroll-mt-24">
      <div className={`${shell} pb-20 sm:pb-28 lg:grid lg:grid-cols-[1fr_1.7fr] lg:gap-20`}>
        <Reveal>
          <h2 id="inside-title" className={h2}>
            Know it before you call a broker
          </h2>
        </Reveal>
        <ul className="nk-lines max-lg:mt-10">
          {INSIDE.map(([title, body, href]) => (
            <li key={title}>
              <a href={href}>
                <strong>{title}</strong>
                <span>{body}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const PLANS = [
  {
    name: 'Free',
    price: '$0',
    unit: 'forever',
    lead: 'Enough to see exactly where you stand today.',
    points: ['Your buying plan, checklists and next steps', 'Your first monthly check-in', 'Homes that fit you', 'What your home is worth, and what you’d walk away with', 'Materials lists from the rooms you type in', 'Deal analysis, listings and calculators'],
    cta: ['Start free', open('home')],
  },
  {
    name: 'Plus',
    price: '$12',
    unit: 'a month, or $99 a year',
    lead: 'For the months between now and your keys. The first 7 days are free.',
    points: ['A check-in every month: what moved your buying power, and your next three steps', 'The most to pay for any home, with an Offer Pack to back it up', 'One home or three? The best way to invest your savings', 'Homes under market: tax, lender, estate and court sales', 'A pricing report, so you list your own home at the right number', 'A full refund within 30 days if it isn’t worth it'],
    cta: ['Start with a free check-in', open('checkin')],
  },
];

function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-24">
      <div className={`${shell} ${section}`}>
        <Reveal>
          <h2 id="pricing-title" className={h2}>
            Free to start. Plus for the road to your keys.
          </h2>
        </Reveal>
        <div className="nk-plans">
          {PLANS.map((p) => (
            <div key={p.name} data-plan={p.name}>
              <h3>{p.name}</h3>
              <p className="nk-price">
                {p.price} <span>{p.unit}</span>
              </p>
              <p>{p.lead}</p>
              <ul>
                {p.points.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <a href={p.cta[1]} className={primary}>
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
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-24">
      <div className={`${shell} pb-24 sm:pb-32 lg:grid lg:grid-cols-[1fr_1.7fr] lg:gap-20`}>
        <div>
          <h2 id="faq-title" className={h2}>
            Good questions
          </h2>
          <p className={lede}>It’s never too early to ask.</p>
          <a href="/contact/" className={`${secondary} mt-8`}>
            Ask your own
          </a>
        </div>
        <div className="nk-faq max-lg:mt-12">
          {FAQ.map(([q, a]) => (
            <details key={q} className="open-smooth group">
              <summary>
                {q}
                <Plus className="size-6 shrink-0 transition-transform duration-300 group-open:rotate-45" strokeWidth={1.3} aria-hidden />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
