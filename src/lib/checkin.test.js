import { describe, expect, it } from 'vitest';
import { calendarReminder, checkinStatus, comingDates, headline, makeEntry, nextThree, normalizeCheckins, readyLine, stepCopy, whatChanged, withEntry } from './checkin.js';
import { myPlan } from './journey.js';

const me = { city: 'st-johns', income: 98000, savings: 21000, debts: 420, rentNow: 1500, monthlySave: 900, targetPrice: 400000, targetUnits: 1, firstTime: true, entered: true };
const nov = new Date(2026, 10, 3);
const dec = new Date(2026, 11, 16);
const rate = 5.14;
const entry = (p, now, r = rate, ready = {}) => makeEntry({ profile: { ...me, ...p }, ready, rate: r, now });

describe('checkinStatus', () => {
  it('goes from first, to done for the month, to due the next', () => {
    expect(checkinStatus([], nov).key).toBe('first');
    const log = [entry({}, nov)];
    expect(checkinStatus(log, nov)).toMatchObject({ key: 'done', next: '2026-12' });
    expect(checkinStatus(log, dec)).toMatchObject({ key: 'due', since: 1 });
  });
  it('counts months across a new year', () => {
    expect(checkinStatus([entry({}, dec)], new Date(2027, 1, 1)).since).toBe(2);
    expect(checkinStatus([entry({}, dec)], dec).next).toBe('2027-01');
  });
});

describe('makeEntry', () => {
  it('agrees with My plan', () => {
    const plan = myPlan({ profile: me, ratePct: rate, now: nov });
    const e = entry({}, nov);
    expect(e.best).toBe(plan.best.price);
    expect(e.readyBy).toBe(plan.goal.readyBy);
    expect(e.short).toBeCloseTo(plan.goal.short);
  });
  it('credits a rental unit only when it raises the number', () => {
    for (const savings of [14000, 150000]) {
      const plan = myPlan({ profile: { ...me, savings }, ratePct: rate, now: nov });
      expect(entry({ savings }, nov).units).toBe(plan.duplex.price > plan.solo.price ? 2 : 1);
    }
    expect(entry({ savings: 14000 }, nov).units).toBe(1);
    expect(entry({ savings: 150000 }, nov).units).toBe(2);
  });
  it('keeps one a month and survives a round trip', () => {
    const log = withEntry([entry({}, nov)], entry({ savings: 22000 }, nov));
    expect(log).toHaveLength(1);
    expect(log[0].profile.savings).toBe(22000);
    expect(normalizeCheckins(JSON.parse(JSON.stringify({ log }))).log).toEqual(log);
  });
  it('drops anything broken', () => {
    expect(normalizeCheckins({ log: [null, { month: '2026-13' }, { month: '2026-11' }, 'x'] }).log).toEqual([]);
    expect(normalizeCheckins(undefined).log).toEqual([]);
  });
});

describe('whatChanged', () => {
  it('lines always add up to the difference', () => {
    for (const p of [{ savings: 22400 }, { savings: 22400, debts: 250 }, { income: 84000, debts: 100, savings: 19000 }, { city: 'halifax', savings: 30000 }]) {
      const a = entry({}, nov);
      const b = entry(p, dec, 4.89);
      const c = whatChanged(a, b, dec);
      expect(c.lines.reduce((s, l) => s + l.value, 0)).toBe(b.best - a.best);
      expect(c.best).toBe(b.best - a.best);
    }
  });
  it('holds savings against the plan, over the months that passed', () => {
    const a = entry({}, nov);
    expect(whatChanged(a, entry({ savings: 22400 }, dec), dec)).toMatchObject({ saved: 1400, planned: 900, pace: 500 });
    const feb = new Date(2027, 1, 2);
    expect(whatChanged(a, entry({ savings: 22400 }, feb), feb)).toMatchObject({ months: 3, planned: 2700, pace: -1300 });
  });
  it('someone exactly on plan is neither sooner nor later, whatever the season', () => {
    for (let m = 0; m < 30; m++) {
      const t0 = new Date(2026, m, 5);
      const t1 = new Date(2026, m + 1, 5);
      const c = whatChanged(entry({}, t0), entry({ savings: me.savings + 900 }, t1), t1);
      expect(c.sooner).toBe(0);
    }
  });
  it('says sooner for saving more, and makes no claim when the home changed', () => {
    const a = entry({}, nov);
    expect(whatChanged(a, entry({ savings: 26000 }, dec), dec).sooner).toBeGreaterThan(0);
    expect(whatChanged(a, entry({ targetPrice: 350000 }, dec), dec).sooner).toBeNull();
  });
  it('names a rate change, and a rule change when only the answer moved', () => {
    const a = entry({ savings: 60000 }, nov);
    expect(whatChanged(a, entry({ savings: 60000 }, dec, 4.6), dec).lines.map((l) => l.key)).toEqual(['rate']);
    expect(whatChanged({ ...a, best: a.best - 8000 }, entry({ savings: 60000 }, dec), dec).lines).toEqual([expect.objectContaining({ key: 'rules', value: 8000 })]);
  });
});

describe('nextThree', () => {
  it('gives up to three different steps, each worth something', () => {
    const s = nextThree({ profile: me, rate, now: dec });
    expect(s).toHaveLength(3);
    expect(new Set(s.map((x) => x.id)).size).toBe(3);
    expect(s[0].id).toBe('fhsaOpen');
    for (const x of s) expect(stepCopy(x, { now: dec }).title).toBeTruthy();
  });
  it('once the FHSA is open, asks for the year-end deposit only late in the year', () => {
    const ids = (now) => nextThree({ profile: me, ready: { fhsa: true }, rate, now }).map((x) => x.id);
    expect(ids(dec)).toContain('fhsaDeposit');
    expect(ids(new Date(2027, 4, 1))).not.toContain('fhsaDeposit');
  });
  it('never suggests an FHSA to a repeat buyer', () => {
    const ids = nextThree({ profile: { ...me, firstTime: false }, rate, now: dec }).map((x) => x.id);
    expect(ids).not.toContain('fhsaOpen');
    expect(ids).not.toContain('fhsaDeposit');
  });
  it('moves to the paperwork once the cash is there', () => {
    const rich = { ...me, income: 120000, savings: 90000, targetPrice: 380000 };
    expect(nextThree({ profile: rich, ready: { credit: true, fhsa: true }, rate, now: dec }).map((x) => x.id)).toEqual(['docs', 'preapproval', 'realtor']);
  });
  it('the debt step is worth what it says', () => {
    const p = { ...me, savings: 150000, debts: 900, targetPrice: 600000 };
    const d = nextThree({ profile: p, ready: { fhsa: true, credit: true }, rate, now: dec }).find((x) => x.id === 'debt');
    const gain = myPlan({ profile: { ...p, debts: p.debts - d.amount }, ratePct: rate, now: dec }).best.price - myPlan({ profile: p, ratePct: rate, now: dec }).best.price;
    expect(d.value).toBe(gain);
  });
});

it('leaves debt out when paying it down wouldn’t change what they can borrow', () => {
  const p = { ...me, savings: 150000, debts: 420, targetPrice: 600000 };
  expect(nextThree({ profile: p, ready: { fhsa: true, credit: true }, rate, now: dec }).map((x) => x.id)).not.toContain('debt');
});

describe('words', () => {
  it('a first check-in, a good month, a short one and a hard one', () => {
    const a = entry({}, nov);
    expect(headline(a, null).title).toMatch(/starting/);
    const say = (p) => {
      const b = entry(p, dec);
      return headline(b, whatChanged(a, b, dec)).text;
    };
    expect(say({ savings: 22400 })).toBe('You saved $1,400, $500 more than you planned.');
    expect(say({ savings: 21900 })).toBe('You saved $900, right on plan.');
    expect(say({ savings: 21300 })).toMatch(/plan was \$900/);
    expect(say({ savings: 19000 })).toMatch(/went down \$2,000/);
    expect(say({})).toMatch(/Nothing added/);
  });
  it('the ready line', () => {
    const b = entry({ savings: 26000 }, dec);
    expect(readyLine(b, whatChanged(entry({}, nov), b, dec)).text).toMatch(/sooner/);
    expect(readyLine({ ...b, short: 0 }, null).value).toBe('Now');
  });
});

describe('comingDates', () => {
  it('the real 2026–27 deadlines, soonest first', () => {
    const d = comingDates({ profile: me, now: dec });
    expect(d.map((x) => [x.key, x.date])).toEqual([
      ['fhsa', '2026-12-31'],
      ['rrsp', '2027-03-01'],
      ['tax', '2027-04-30'],
    ]);
  });
  it('moves off a weekend, and handles a leap year', () => {
    expect(comingDates({ profile: me, now: new Date(2026, 0, 10) }).find((x) => x.key === 'rrsp').date).toBe('2026-03-02');
    expect(comingDates({ profile: me, now: new Date(2028, 0, 10) }).find((x) => x.key === 'rrsp').date).toBe('2028-02-29');
  });
  it('leaves out first-time accounts for repeat buyers', () => {
    expect(comingDates({ profile: { ...me, firstTime: false }, now: dec }).map((x) => x.key)).toEqual(['tax']);
  });
});

it('the calendar reminder repeats monthly from next month', () => {
  const ics = calendarReminder({ now: dec, url: 'https://example.com/app/?view=checkin' });
  expect(ics).toContain('DTSTART:20270101T190000');
  expect(ics).toContain('RRULE:FREQ=MONTHLY;BYMONTHDAY=1');
});

it('when income won’t carry the home, says so first', () => {
  const s = nextThree({ profile: { ...me, income: 70000, targetPrice: 420000 }, rate, now: dec });
  expect(s[0].id).toBe('aim');
  expect(s[0].amount).toBeLessThan(420000);
});
