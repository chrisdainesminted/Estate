// The monthly check-in: the same few numbers once a month, what changed since
// last time and why, how that compares with the plan, and three things worth
// doing next, each with what it's worth to this person. Built on journey.js
// and firstHome.js, so it never disagrees with My plan.

import { RULES, benefits, normalizeProfile } from './firstHome.js';
import { monthName, myPlan, stepsFor } from './journey.js';

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const dollars = (n) => `$${Math.round(Math.abs(num(n))).toLocaleString('en-US')}`;
// Tax refunds depend on the whole return: rounded to $100, so they don't read as a promise.
const roughly = (n) => dollars(Math.round(num(n) / 100) * 100);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_LOG = 60;

// The answers a check-in keeps, so a later one can say what each change was worth.
const KEPT = ['income', 'savings', 'gift', 'debts', 'monthlySave', 'firstTime', 'newBuild', 'city', 'rentOther', 'taxPct', 'targetPrice', 'targetUnits', 'credit', 'selfEmployed', 'rentNow'];

const STEP_IDS = ['fhsaOpen', 'fhsaDeposit', 'debt', 'save', 'credit', 'aim', 'docs', 'preapproval', 'realtor', 'search', 'offer'];
// Steps that are also on the Get ready checklist: ticking one ticks the other.
export const CHECKLIST = { fhsaOpen: 'fhsa', credit: 'credit', docs: 'docs', preapproval: 'preapproval', realtor: 'realtor', search: 'search', offer: 'offer' };

const pad = (n) => String(n).padStart(2, '0');
export const monthOf = (now = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
const dayOf = (now) => `${monthOf(now)}-${pad(now.getDate())}`;
const index = (key) => Number(key.slice(0, 4)) * 12 + Number(key.slice(5)) - 1;
const fromIndex = (i) => `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`;
export const monthsBetween = (a, b) => index(b) - index(a);
export const monthAfter = (key) => fromIndex(index(key) + 1);

export const DEFAULT_CHECKINS = { log: [] };

function cleanEntry(e) {
  if (!e || typeof e !== 'object' || !MONTH.test(e.month) || !e.profile || typeof e.profile !== 'object') return null;
  const p = normalizeProfile({ ...e.profile, entered: true });
  const steps = (Array.isArray(e.steps) ? e.steps : [])
    .filter((s) => s && STEP_IDS.includes(s.id))
    .slice(0, 3)
    .map((s) => ({ id: s.id, value: num(s.value), amount: num(s.amount), done: s.done === true }));
  return {
    month: e.month,
    at: DAY.test(e.at) ? e.at : `${e.month}-01`,
    profile: Object.fromEntries(KEPT.map((k) => [k, p[k]])),
    rate: num(e.rate),
    best: Math.max(num(e.best), 0),
    units: Number(e.units) === 2 ? 2 : 1,
    need: Math.max(num(e.need), 0),
    short: Math.max(num(e.short), 0),
    readyBy: MONTH.test(e.readyBy) ? e.readyBy : null,
    steps,
  };
}

/** Saved check-ins, oldest first, one a month (the last one wins). */
export function normalizeCheckins(c) {
  const byMonth = new Map();
  for (const raw of Array.isArray(c?.log) ? c.log : []) {
    const e = cleanEntry(raw);
    if (e) byMonth.set(e.month, e);
  }
  return { log: [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-MAX_LOG) };
}

/** Where someone is this month: 'first' (never checked in), 'due', or 'done' (with the month of the next one). */
export function checkinStatus(log, now = new Date()) {
  const month = monthOf(now);
  const last = log.at(-1) ?? null;
  if (!last) return { key: 'first', month };
  if (last.month >= month) return { key: 'done', month, next: monthAfter(last.month) };
  return { key: 'due', month, since: monthsBetween(last.month, month) };
}

const planFor = (profile, rate, now) => myPlan({ profile: { ...profile, entered: true }, ratePct: rate, now });
const bestFor = (profile, rate, now) => planFor(profile, rate, now).best.price;

/**
 * The three things most worth doing now, best first, each with what it's
 * worth: dollars of buying power, dollars back, or months sooner. Ones worth
 * nothing to this person are left out.
 */
export function nextThree({ profile, ready = {}, rate, now = new Date() }) {
  const p = normalizeProfile({ ...profile, entered: true });
  const plan = planFor(p, rate, now);
  const g = plan.goal;
  const todo = stepsFor(p).filter((s) => ready[s.id] !== true).map((s) => s.id);
  const left = (id) => todo.includes(CHECKLIST[id]);
  const out = [];
  const add = (id, value = 0, amount = 0) => {
    if (out.length < 3 && !out.some((s) => s.id === id)) out.push({ id, value: Math.round(value), amount: Math.round(amount), done: false });
  };
  const saving = g.short > 0;
  const refund = p.firstTime ? benefits({ profile: p, price: g.price, units: g.units }).list.find((b) => b.key === 'fhsa')?.amount ?? 0 : 0;
  const yearEnd = now.getMonth() >= 9;

  // Nearly there, or there: the paperwork is what's left.
  const near = g.qualifies && (!saving || (g.months != null && g.months <= 4));
  if (near) {
    for (const id of ['credit', 'docs', 'preapproval', 'realtor', ...(saving ? [] : ['search', 'offer'])]) if (left(id)) add(id);
  }

  // What each lever is worth to them.
  const cut = Math.min(p.debts, 100);
  const debtGain = cut >= 25 ? bestFor({ ...p, debts: p.debts - cut }, rate, now) - plan.best.price : 0;
  const faster = saving ? planFor({ ...p, monthlySave: p.monthlySave + 100 }, rate, now).goal.months : null;
  const sooner = faster == null ? 0 : g.months == null ? 0 : g.months - faster;

  // An income that won't carry the home they want is the first thing to settle: no amount of saving fixes it.
  if (!g.qualifies && g.within2 > 0 && g.within2 < g.price) add('aim', g.within2, g.within2);
  if (saving && p.firstTime && left('fhsaOpen')) add('fhsaOpen', refund);
  else if (saving && p.firstTime && yearEnd && refund > 0) add('fhsaDeposit', refund, Math.min(RULES.fhsaYear, p.monthlySave * 12));
  if (left('credit') && p.credit === 'under600') add('credit');
  if (plan.best.limit === 'income' || !g.qualifies) {
    if (debtGain > 0) add('debt', debtGain, cut);
    if (sooner > 0) add('save', sooner, 100);
  } else if (sooner > 0) add('save', sooner, 100);
  if (left('credit')) add('credit');
  if (debtGain > 0) add('debt', debtGain, cut);
  for (const id of ['docs', 'preapproval', 'realtor']) if (left(id)) add(id);
  return out;
}

/** A step in words, with its value and where in the app to do it. */
export function stepCopy(s, { now = new Date(), profile } = {}) {
  const year = now.getFullYear();
  const copy = {
    fhsaOpen: {
      title: 'Open a First Home Savings Account',
      text: `Your room only starts building the year you open one. Open it by December 31 and ${year} counts. Deposits come off your taxable income.`,
      worth: s.value > 0 ? `About ${roughly(s.value)} back on a year of savings` : '',
      view: 'ready',
      anchor: 'step-fhsa',
    },
    fhsaDeposit: {
      title: `Move savings into your FHSA by December 31`,
      text: `Deposits made by December 31 can come off your ${year} income. Unlike an RRSP, there are no extra 60 days. Check your room in CRA My Account first.`,
      worth: `About ${roughly(s.value)} back on ${dollars(s.amount)}`,
      view: 'ready',
      anchor: 'step-fhsa',
    },
    debt: {
      title: `Bring your monthly debt payments down by ${dollars(s.amount)}`,
      text: 'Lenders subtract these payments before they decide what you can borrow. Clearing a small loan or card is often the quickest way.',
      worth: `${dollars(s.value)} more buying power`,
    },
    save: {
      title: `Put away ${dollars(s.amount)} more a month`,
      text: `An automatic transfer on payday is the easiest way to keep it going.${profile?.firstTime ? ' In an FHSA, the tax refund helps too.' : ''}`,
      worth: `Ready ${plural(s.value, 'month')} sooner`,
    },
    credit: { title: 'Check your credit report', text: 'Free from Equifax and TransUnion. Fix mistakes now, before a lender looks.', worth: 'Free, about 15 minutes', view: 'ready', anchor: 'step-credit' },
    aim: {
      title: `Look at homes around ${dollars(s.amount)}`,
      text: 'A lender wouldn’t approve the home you’re aiming at on your income today. This price is within about two years for you.',
      worth: 'Within reach',
      view: 'home',
    },
    docs: { title: 'Gather your documents', text: 'T4s or Notices of Assessment, pay stubs, a job letter and 90 days of bank statements.', worth: 'Needed for pre-approval', view: 'ready', anchor: 'step-docs' },
    preapproval: { title: 'Get pre-approved', text: 'Holds a rate, usually for 90 to 120 days, and shows sellers you’re serious.', worth: 'Free', view: 'ready', anchor: 'step-preapproval' },
    realtor: { title: 'Choose a realtor', text: 'Talk to two or three. The seller usually pays their fee.', worth: 'Usually free to you', view: 'ready', anchor: 'step-realtor' },
    search: { title: 'Find a home that fits', text: 'Homes in your budget, with what each would cost you a month.', worth: 'You have the cash', view: 'homes' },
    offer: { title: 'Make an offer, with conditions', text: 'Conditional on financing and an inspection, so you can walk away.', worth: '', view: 'ready', anchor: 'step-offer' },
  }[s.id];
  return { ...s, ...copy };
}

/** This month's check-in, ready to save. */
export function makeEntry({ profile, ready, rate, now = new Date() }) {
  const p = normalizeProfile({ ...profile, entered: true });
  const plan = planFor(p, rate, now);
  return cleanEntry({
    month: monthOf(now),
    at: dayOf(now),
    profile: p,
    rate: num(rate),
    best: plan.best.price,
    // A rental unit only gets the credit when its rent raises the number.
    units: plan.duplex.price > plan.solo.price ? 2 : 1,
    need: plan.goal.check.cashNeeded,
    short: plan.goal.short,
    readyBy: plan.goal.readyBy,
    steps: nextThree({ profile: p, ready, rate, now }),
  });
}

/** Save an entry, replacing this month's if there is one. */
export const withEntry = (log, entry) => normalizeCheckins({ log: [...log.filter((e) => e.month !== entry.month), entry] }).log;

const PLACE = ['city', 'rentOther', 'taxPct', 'firstTime', 'newBuild'];

/**
 * What moved between two check-ins. Buying power is walked from the old
 * number to the new one a change at a time (rules, rate, income, debts,
 * savings, place), so the lines always add up to the difference. Savings
 * are held against what the last check-in planned to put away, and the ready
 * month against where keeping to that plan would have left them today.
 */
export function whatChanged(prev, entry, now = new Date()) {
  const a = prev.profile;
  const b = entry.profile;
  const months = Math.max(monthsBetween(prev.month, entry.month), 1);
  const lines = [];
  let at = prev.best;
  let mix = { ...a };
  let rate = prev.rate;
  const walk = (key, label) => {
    const next = bestFor(mix, rate, now);
    if (next !== at) lines.push({ key, label, value: next - at });
    at = next;
  };
  walk('rules', 'Lending rules or local costs changed');
  if (entry.rate !== prev.rate) {
    rate = entry.rate;
    walk('rate', `Mortgage rate went ${entry.rate < prev.rate ? 'down' : 'up'} to ${entry.rate}%`);
  }
  if (b.income !== a.income) {
    mix = { ...mix, income: b.income };
    walk('income', `Income ${b.income > a.income ? 'up' : 'down'} ${dollars(b.income - a.income)} a year`);
  }
  if (b.debts !== a.debts) {
    mix = { ...mix, debts: b.debts };
    walk('debts', `Debt payments ${b.debts < a.debts ? 'down' : 'up'} ${dollars(b.debts - a.debts)} a month`);
  }
  const hadA = a.savings + a.gift;
  const hadB = b.savings + b.gift;
  if (b.savings !== a.savings || b.gift !== a.gift) {
    mix = { ...mix, savings: b.savings, gift: b.gift };
    walk('savings', `Savings ${hadB >= hadA ? 'up' : 'down'} ${dollars(hadB - hadA)}`);
  }
  if (PLACE.some((k) => a[k] !== b[k])) {
    mix = { ...mix, ...Object.fromEntries(PLACE.map((k) => [k, b[k]])) };
    walk('place', 'Where or what you’re buying changed');
  }
  if (at !== entry.best) lines.push({ key: 'other', label: 'Other changes', value: entry.best - at });

  const planned = a.monthlySave * months;
  const saved = b.savings - a.savings;
  // Same home, same day: today's plan next to the one they'd have by saving exactly what they said.
  const sameGoal = a.targetPrice === b.targetPrice && a.targetUnits === b.targetUnits && a.city === b.city;
  const onPlan = planFor({ ...a, savings: a.savings + planned }, prev.rate, now).goal.months;
  const actual = planFor(b, entry.rate, now).goal.months;
  const sooner = sameGoal && onPlan != null && actual != null ? onPlan - actual : null;
  return { best: entry.best - prev.best, lines, months, saved, planned, pace: saved - planned, sameGoal, sooner };
}

/** The headline for a check-in: { title, text, tone }. */
export function headline(entry, change) {
  const p = entry.profile;
  const ready = entry.short === 0;
  if (!change) {
    return {
      tone: 'even',
      title: entry.best > 0 ? `You’re starting at ${dollars(entry.best)}` : 'You’ve got your starting point',
      text: entry.best > 0 ? 'Next month you’ll see how far you’ve moved, and why.' : 'Not enough saved to buy yet. Next month you’ll see how far you’ve moved, and why.',
    };
  }
  const span = change.months === 1 ? 'since last month' : `in ${change.months} months`;
  const title =
    change.best > 0 ? `You can buy ${dollars(change.best)} more than ${change.months === 1 ? 'last month' : `${change.months} months ago`}` : change.best < 0 ? `Your buying power is down ${dollars(change.best)}` : change.saved > 0 ? `You saved ${dollars(change.saved)} ${span}` : 'Your number held steady';
  let text;
  if (ready) text = 'You have the cash for the home you want. The paperwork is next.';
  else if (planned(change) && change.pace >= 0) text = change.pace === 0 ? `You saved ${dollars(change.saved)}, right on plan.` : `You saved ${dollars(change.saved)}, ${dollars(change.pace)} more than you planned.`;
  else if (change.saved > 0) text = `You saved ${dollars(change.saved)}. The plan was ${dollars(change.planned)}, and every bit still counts.`;
  else if (change.saved < 0) text = `Your savings went down ${dollars(change.saved)}. It happens: your plan has been updated to match.`;
  else text = `Nothing added to savings this time. ${p.monthlySave > 0 ? `${dollars(p.monthlySave)} next month puts you back on track.` : 'Even a small amount moves your date.'}`;
  return { tone: change.best > 0 ? 'good' : change.best < 0 ? 'down' : 'even', title, text };
}
const planned = (c) => c.saved > 0;

/** The ready month in words, with how it compares to keeping to last time's plan. */
export function readyLine(entry, change) {
  if (entry.short === 0) return { value: 'Now', text: 'You have the cash to close.' };
  if (!entry.readyBy) return { value: 'No date yet', text: 'Save a little each month to set one.' };
  const s = change?.sooner;
  const text = change && !change.sameGoal ? 'You changed the home you’re aiming at.' : s > 0 ? `${plural(s, 'month')} sooner than your old pace.` : s < 0 ? `${plural(-s, 'month')} later than your old pace.` : change ? 'The same as your old pace.' : `At ${dollars(entry.profile.monthlySave)} a month.`;
  return { value: monthName(entry.readyBy), text };
}

// A deadline that falls on a weekend moves to the Monday.
function businessDay(d) {
  const day = d.getDay();
  if (day === 6) d.setDate(d.getDate() + 2);
  if (day === 0) d.setDate(d.getDate() + 1);
  return d;
}

/** Tax dates in the next five months that matter to someone saving for a home: [{ key, date, title, text }]. */
export function comingDates({ profile, ready = {}, now = new Date() }) {
  const p = normalizeProfile(profile);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const until = new Date(today.getFullYear(), today.getMonth() + 5, today.getDate());
  const out = [];
  for (const y of [today.getFullYear(), today.getFullYear() + 1]) {
    if (p.firstTime) {
      out.push({
        key: 'fhsa',
        date: new Date(y, 11, 31),
        title: ready.fhsa ? `Last day for ${y} FHSA deposits` : `Last day to open an FHSA and get ${y} room`,
        text: ready.fhsa ? `Deposits after this count for ${y + 1}.` : `Open it in time and you start ${y + 1} with two years of room: $16,000.`,
      });
      // The 60th day of the year.
      out.push({ key: 'rrsp', date: businessDay(new Date(y, 0, 60)), title: `Last day for RRSP deposits on your ${y - 1} return`, text: `The Home Buyers’ Plan lets you take out up to ${dollars(RULES.hbp)}. Money has to sit in the RRSP for 90 days first.` });
    }
    out.push({ key: 'tax', date: businessDay(new Date(y, 3, 30)), title: `File your ${y - 1} tax return`, text: p.firstTime ? 'Claim your FHSA deposits, and put the refund toward your home.' : 'Lenders ask for your Notice of Assessment.' });
  }
  return out
    .filter((d) => d.date >= today && d.date <= until)
    .sort((a, b) => a.date - b.date)
    .map((d) => ({ ...d, date: dayOf(d.date) }));
}

/** A monthly calendar reminder on the first, from next month, as an .ics file's text. */
export function calendarReminder({ now = new Date(), url }) {
  const start = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const day = dayOf(start).replace(/-/g, '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Squarely//Monthly check-in//EN',
    'BEGIN:VEVENT',
    'UID:monthly-check-in@squarely',
    `DTSTAMP:${stamp}`,
    `DTSTART:${day}T190000`,
    `DTEND:${day}T191000`,
    'RRULE:FREQ=MONTHLY;BYMONTHDAY=1',
    'SUMMARY:Monthly home check-in',
    `DESCRIPTION:Two minutes: update your savings and see what moved. ${url}`,
    `URL:${url}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
