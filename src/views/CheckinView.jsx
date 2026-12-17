import { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, CalendarPlus, Check, Pencil, TrendingDown, TrendingUp } from 'lucide-react';
import { CHECKLIST, calendarReminder, checkinStatus, comingDates, headline, makeEntry, readyLine, stepCopy, whatChanged, withEntry } from '../lib/checkin.js';
import { normalizeProfile } from '../lib/firstHome.js';
import { monthName } from '../lib/journey.js';
import { compactMoney, money } from '../lib/format.js';
import { track } from '../lib/track.js';
import { Rolling, withTransition } from '../components/motion.jsx';
import { Button, Card, CardHeader, LedgerHeading, LedgerLine, NumberField, ViewHeader, signedClass } from '../components/ui.jsx';
import { PlusOffer, PlusTag, usePlus } from '../components/Plus.jsx';
import AsOf from '../components/AsOf.jsx';

const dateLabel = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-CA', { month: 'long', day: 'numeric' });
const monthOnly = (key) => new Date(`${key}-15T12:00:00`).toLocaleDateString('en-CA', { month: 'long' });
const monthShort = (key) => new Date(`${key}-15T12:00:00`).toLocaleDateString('en-CA', { month: 'short' }).replace('.', '');

/**
 * The monthly check-in: four numbers once a month, then how far they've
 * moved, why, and the three things most worth doing next. The first one is
 * free in full; after that the headline stays free, and the why, the steps
 * and the history are part of Plus.
 */
export default function CheckinView({ profile: raw, ready = {}, log, ratePct, onSave, onStep, onView, now: at }) {
  const plus = usePlus();
  const [now] = useState(() => at ?? new Date());
  const status = checkinStatus(log, now);
  const [editing, setEditing] = useState(false);
  const entry = status.key === 'done' ? log.at(-1) : null;
  const prev = entry ? (log.at(-2) ?? null) : (log.at(-1) ?? null);
  const change = useMemo(() => (entry && prev ? whatChanged(prev, entry, now) : null), [entry, prev, now]);
  const p = normalizeProfile(raw);
  const dates = useMemo(() => comingDates({ profile: raw, ready, now }), [raw, ready, now]);
  const full = plus.active || log.length <= 1;

  const header = (
    <ViewHeader
      title="Monthly check-in"
      aside={
        entry && !editing ? (
          <Button onClick={() => setEditing(true)}>
            <Pencil className="size-4" aria-hidden /> Change my numbers
          </Button>
        ) : null
      }
    >
      Two minutes a month: see how far you’ve moved, why, and what to do next.
    </ViewHeader>
  );

  if (!p.entered && !log.length) {
    return (
      <div className="space-y-6">
        {header}
        <Card className="px-5 py-6 sm:px-6">
          <h2 className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-white">Start with your plan</h2>
          <p className="mt-2 max-w-xl text-[15px] text-zinc-700 dark:text-zinc-300">A few quick questions give you a starting number. Then come back here each month to see it move.</p>
          <Button variant="primary" className="mt-4" onClick={() => onView('home')}>
            Make my plan <ArrowRight className="size-4" aria-hidden />
          </Button>
        </Card>
      </div>
    );
  }

  const save = (patch, done) => {
    const ticked = Object.fromEntries(done.filter((id) => CHECKLIST[id]).map((id) => [CHECKLIST[id], true]));
    const nextReady = { ...ready, ...ticked };
    const made = makeEntry({ profile: { ...raw, ...patch }, ready: nextReady, rate: ratePct, now });
    // Last month's steps keep the ticks given to them here.
    const before = log.map((e) => (e === prev ? { ...e, steps: e.steps.map((s) => ({ ...s, done: s.done || done.includes(s.id) })) } : e));
    // Changing this month's numbers keeps the steps already ticked.
    if (entry) made.steps = made.steps.map((s) => ({ ...s, done: entry.steps.some((x) => x.id === s.id && x.done) }));
    withTransition(
      () => {
        onSave({ home: { ...patch, entered: true }, ready: ticked, log: withEntry(before, made) });
        setEditing(false);
      },
      () => window.scrollTo(0, 0),
    );
    track('checkin');
  };

  const toggle = (id) => {
    const on = !entry.steps.find((s) => s.id === id).done;
    onSave({
      ready: CHECKLIST[id] ? { [CHECKLIST[id]]: on } : {},
      log: withEntry(log, { ...entry, steps: entry.steps.map((s) => (s.id === id ? { ...s, done: on } : s)) }),
    });
  };

  const showForm = !entry || editing;

  return (
    <div className="space-y-6">
      {header}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7 xl:col-span-8">
          {showForm ? (
            <CheckinForm key={entry ? 'edit' : 'new'} p={p} status={status} prev={prev} editing={editing} onCancel={() => setEditing(false)} onSubmit={save} now={now} />
          ) : (
            <>
              <Result entry={entry} change={change} full={full} />
              {full ? (
                <Steps entry={entry} now={now} onToggle={toggle} onStep={onStep} />
              ) : (
                <Card className="p-5 sm:p-6">
                  <h2 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">Your next three steps are ready</h2>
                  <p className="mt-1 mb-4 text-sm text-zinc-600 dark:text-zinc-400">
                    Picked for your numbers, each with what it’s worth to you{change.lines.length > 0 ? ', plus what moved your buying power this time' : ''}.
                  </p>
                  <PlusOffer feature="checkin" compact />
                </Card>
              )}
            </>
          )}
        </div>
        <div className="space-y-6 lg:col-span-5 xl:col-span-4">
          {log.length > 1 && full && <Progress log={log} />}
          {dates.length > 0 && (
            <Card>
              <CardHeader title="Dates coming up" />
              <ul className="divide-y divide-hairline">
                {dates.map((d) => (
                  <li key={d.key + d.date} className="px-5 py-3.5">
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">{dateLabel(d.date)}</p>
                    <p className="mt-0.5 text-sm font-semibold text-zinc-950 dark:text-white">{d.title}</p>
                    <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{d.text}</p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {entry && !editing && <NextCheckin next={status.next} now={now} />}
        </div>
      </div>
      <div className="px-1">
        <AsOf />
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Estimates from the numbers you enter, not financial advice. A lender decides what you can borrow.</p>
      </div>
    </div>
  );
}

/** The four numbers, filled in with last time's, and last month's steps to tick off. */
function CheckinForm({ p, status, prev, editing, onCancel, onSubmit, now }) {
  const [v, setV] = useState({ savings: p.savings, monthlySave: p.monthlySave, debts: p.debts, income: p.income });
  const open = editing ? [] : (prev?.steps ?? []).filter((s) => !s.done);
  const [done, setDone] = useState([]);
  const set = (k) => (n) => setV((x) => ({ ...x, [k]: Math.max(Number(n) || 0, 0) }));
  const was = (k) => (prev ? `${monthOnly(prev.month)}: ${money(prev.profile[k])}` : undefined);
  const first = status.key === 'first';
  return (
    <Card>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(v, done);
        }}
      >
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          <h2 className="text-xl font-semibold tracking-tight text-zinc-950 sm:text-2xl dark:text-white">
            {editing ? `Change your ${monthOnly(status.month)} numbers` : first ? 'Set your starting point' : `Your ${monthOnly(status.month)} check-in`}
          </h2>
          <p className="mt-1 text-[15px] text-zinc-700 dark:text-zinc-300">
            {first ? 'These come from your plan. Make sure they’re right for today.' : editing ? 'Everything updates when you save.' : 'What’s true today? Rough numbers are fine.'}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4 px-5 py-5 sm:px-6">
          <NumberField id="ci-savings" label="Saved for a home" prefix="$" value={v.savings} onChange={set('savings')} step={100} decimals={0} hint={was('savings')} />
          <NumberField id="ci-monthly" label="You save a month" prefix="$" value={v.monthlySave} onChange={set('monthlySave')} step={50} decimals={0} hint={was('monthlySave')} />
          <NumberField id="ci-debts" label="Debt payments a month" prefix="$" value={v.debts} onChange={set('debts')} step={25} decimals={0} hint={was('debts')} />
          <NumberField id="ci-income" label="Income a year, before tax" prefix="$" value={v.income} onChange={set('income')} step={1000} decimals={0} hint={was('income')} />
        </div>
        {open.length > 0 && (
          <fieldset className="border-t border-hairline px-5 py-5 sm:px-6">
            <legend className="float-left mb-2 w-full text-sm font-semibold text-zinc-950 dark:text-white">Did you get to any of these?</legend>
            <ul className="clear-both grid gap-1">
              {open.map((s) => (
                <li key={s.id}>
                  <label className="flex min-h-11 items-center gap-3 text-[15px] text-zinc-800 dark:text-zinc-200">
                    <input
                      type="checkbox"
                      className="size-5 shrink-0 accent-emerald-600"
                      checked={done.includes(s.id)}
                      onChange={(e) => setDone((d) => (e.target.checked ? [...d, s.id] : d.filter((x) => x !== s.id)))}
                    />
                    {stepCopy(s, { now: new Date(`${prev.at}T12:00:00`) }).title}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-hairline px-5 py-4 sm:px-6">
          <Button type="submit" variant="primary" className="max-sm:w-full max-sm:py-3">
            {editing ? 'Save' : first ? 'Set my starting point' : 'See what moved'} <ArrowRight className="size-4" aria-hidden />
          </Button>
          {editing && <Button onClick={onCancel}>Cancel</Button>}
        </div>
      </form>
    </Card>
  );
}

/** The answer: how far they moved, the ready month, and (with `full`) what moved it. */
function Result({ entry, change, full }) {
  const h = headline(entry, change);
  const r = readyLine(entry, change);
  const Icon = h.tone === 'good' ? TrendingUp : h.tone === 'down' ? TrendingDown : Check;
  return (
    <Card id="checkin-result">
      <div className="px-5 py-5 sm:px-6 sm:py-6" role="status">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          <Icon className="size-4" aria-hidden /> {monthName(entry.month)}
        </p>
        <h2 className="mt-1.5 text-2xl leading-tight font-semibold tracking-tight text-balance text-zinc-950 sm:text-3xl dark:text-white">{h.title}</h2>
        <p className="mt-2 text-[15px] text-zinc-700 dark:text-zinc-300">{h.text}</p>
      </div>
      <dl className="grid grid-cols-2 border-t border-hairline">
        <div className="px-5 py-4 sm:px-6">
          <dt className="caption">You could buy up to</dt>
          <dd className="tabular mt-1 text-xl font-semibold tracking-tight text-zinc-950 sm:text-2xl dark:text-white">
            <Rolling value={entry.best} from={change ? entry.best - change.best : undefined} format={money} />
          </dd>
          <dd className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{entry.best > 0 && (entry.units === 2 ? 'A duplex, renting out one unit.' : 'A home on your own.')}</dd>
        </div>
        <div className="border-l border-hairline px-5 py-4 sm:px-6">
          <dt className="caption">Ready for {compactMoney(entry.profile.targetPrice)}</dt>
          <dd className="mt-1 text-xl font-semibold tracking-tight text-zinc-950 sm:text-2xl dark:text-white">{r.value}</dd>
          <dd className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{r.text}</dd>
        </div>
      </dl>
      {full && change && change.lines.length > 0 && (
        <div className="border-t border-hairline px-5 py-5 text-sm sm:px-6">
          <LedgerHeading>What moved your buying power</LedgerHeading>
          {/* The lines land one by one while the number above rolls, and the total last. */}
          {change.lines.map((l, i) => (
            <div key={l.key} className="land" style={{ '--i': i, '--after': '350ms' }}>
              <LedgerLine label={l.label} value={money(l.value, { signed: true })} valueClass={signedClass(l.value)} />
            </div>
          ))}
          <div className="land" style={{ '--i': change.lines.length, '--after': '350ms' }}>
            <LedgerLine label="Altogether" value={money(change.best, { signed: true })} total />
          </div>
        </div>
      )}
    </Card>
  );
}

/** The three things most worth doing, with what each is worth and where to do it. */
function Steps({ entry, now, onToggle, onStep }) {
  const steps = entry.steps.map((s) => stepCopy(s, { now, profile: entry.profile }));
  const done = steps.filter((s) => s.done).length;
  if (!steps.length) return null;
  return (
    <Card>
      <CardHeader title={steps.length === 3 ? 'Your next three steps' : 'Your next steps'} subtitle="Picked for your numbers." actions={<span className="tabular text-sm text-zinc-600 dark:text-zinc-400">{done} of {steps.length} done</span>} />
      <ol className="divide-y divide-hairline">
        {steps.map((s) => (
          <li key={s.id} className="flex gap-3 px-3 py-4 sm:px-4">
            <button
              type="button"
              role="checkbox"
              aria-checked={s.done}
              aria-label={s.title}
              onClick={() => onToggle(s.id)}
              className="grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-emerald-500"
            >
              <span className={`grid size-6 place-items-center rounded-full ring-2 transition duration-200 ring-inset ${s.done ? 'bg-emerald-600 text-white ring-emerald-600' : 'ring-zinc-400'}`}>{s.done && <Check className="draw size-4" aria-hidden />}</span>
            </button>
            <div className="min-w-0 flex-1 pt-2 pr-2">
              <p className={`text-[15px] font-semibold text-zinc-950 dark:text-white ${s.done ? 'line-through opacity-60' : ''}`}>{s.title}</p>
              {s.worth && <p className="mt-0.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">{s.worth}</p>}
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{s.text}</p>
              {s.view && !s.done && (
                <button type="button" onClick={() => onStep({ view: s.view, anchor: s.anchor })} className="mt-1 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
                  {s.view === 'homes' ? 'See homes that fit' : s.view === 'home' ? 'Change my goal' : 'How to do it'} <ArrowRight className="size-3.5" aria-hidden />
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** Savings at each check-in against the cash the home takes, up to a year of them, and every check-in as a table. */
function Progress({ log }) {
  const shown = log.slice(-12);
  const last = shown.at(-1);
  const have = (e) => e.profile.savings + e.profile.gift;
  const need = last.need;
  const top = Math.max(need, ...shown.map(have), 1) * 1.04;
  const [on, setOn] = useState(null);
  const pick = shown[on] ?? last;
  return (
    <Card>
      <CardHeader title="Cash toward your home" actions={<PlusTag />} />
      <div className="px-5 py-5">
        <p className="text-sm text-zinc-600 dark:text-zinc-400" aria-live="polite">
          {monthName(pick.month)}
          <span className="tabular block text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">{money(have(pick))}</span>
        </p>
        <div className="relative mt-4 h-40 border-b border-(--line-strong)" onPointerLeave={() => setOn(null)}>
          <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-zinc-400" style={{ bottom: `${(need / top) * 100}%` }} aria-hidden />
          <div className="flex h-full items-end gap-1">
            {shown.map((e, i) => (
              <button
                key={e.month}
                type="button"
                aria-label={`${monthName(e.month)}: ${money(have(e))} saved`}
                onPointerEnter={() => setOn(i)}
                onFocus={() => setOn(i)}
                onBlur={() => setOn(null)}
                className="flex h-full flex-1 items-end justify-center focus-visible:outline-2 focus-visible:outline-emerald-500"
              >
                <span className={`grow-up block w-full max-w-6 rounded-t bg-emerald-600 transition-opacity dark:bg-emerald-400 ${on != null && on !== i ? 'opacity-45' : ''}`} style={{ '--i': i, height: `${Math.max((have(e) / top) * 100, 1)}%` }} />
              </button>
            ))}
          </div>
        </div>
        <div className="mt-1.5 flex gap-1 text-xs text-zinc-600 dark:text-zinc-400" aria-hidden>
          {shown.map((e) => (
            <span key={e.month} className="flex-1 text-center">
              {shown.length > 8 ? monthShort(e.month)[0] : monthShort(e.month)}
            </span>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          <span className="w-5 shrink-0 border-t-2 border-dashed border-zinc-400" aria-hidden /> {money(need)} to close on your {compactMoney(last.profile.targetPrice)} home
        </p>
      </div>
      <details className="border-t border-hairline px-5 py-3.5 text-sm">
        <summary className="cursor-pointer font-semibold text-zinc-900 dark:text-white">Every check-in</summary>
        <table className="tabular mt-2 w-full">
          <thead>
            <tr className="text-left text-xs text-zinc-600 dark:text-zinc-400">
              <th className="py-1.5 font-medium">Month</th>
              <th className="py-1.5 text-right font-medium">Saved</th>
              <th className="py-1.5 text-right font-medium">Could buy</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {[...log].reverse().map((e) => (
              <tr key={e.month} className="text-zinc-800 dark:text-zinc-200">
                <td className="py-2">{monthShort(e.month)} {e.month.slice(0, 4)}</td>
                <td className="py-2 text-right">{money(have(e))}</td>
                <td className="py-2 text-right">{money(e.best)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Card>
  );
}

/** When to come back, with a monthly reminder for their own calendar. */
function NextCheckin({ next, now }) {
  const remind = () => {
    const ics = calendarReminder({ now, url: `${window.location.origin}/app/?view=checkin` });
    const href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = Object.assign(document.createElement('a'), { href, download: 'monthly-check-in.ics' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 5000);
  };
  return (
    <Card className="px-5 py-5">
      <p className="flex items-center gap-2 text-[15px] font-semibold text-zinc-950 dark:text-white">
        <CalendarDays className="size-4 text-emerald-600" aria-hidden /> Next check-in: {monthName(next)}
      </p>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Put it in your calendar so it doesn’t slip by.</p>
      <Button className="mt-3" onClick={remind}>
        <CalendarPlus className="size-4" aria-hidden /> Remind me monthly
      </Button>
    </Card>
  );
}
