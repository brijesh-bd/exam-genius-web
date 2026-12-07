import { PlanOffer, SubscriptionStatus } from '../../core/api/subscription.models';
import { compareRows, isPlanLimit, isTrial, perMonth, savePercent, selectedOffer, setsLeft } from './plans-logic';

const offers: PlanOffer[] = [
  { id: 'm', months: 1, priceInr: 99 },
  { id: 'q', months: 3, priceInr: 249 },
  { id: 'y', months: 12, priceInr: 499, popular: true },
];

const free: SubscriptionStatus = {
  tier: 'free',
  limits: { maxQuestionsPerSet: 10, setsPerDay: 2, aiSetsPerDay: 1, maxSaved: 10 },
  usageToday: { sets: 1 },
};
const pro: SubscriptionStatus = {
  tier: 'pro',
  source: 'trial',
  limits: { maxQuestionsPerSet: 40, questionsPerDay: 300 },
};

describe('plans logic', () => {
  it('prices per month and savings like the Flutter app', () => {
    expect(perMonth(offers[2])).toBe(42);
    expect(savePercent(offers[0], offers)).toBeNull();
    expect(savePercent(offers[1], offers)).toBe(16);
    expect(savePercent(offers[2], offers)).toBe(58);
    expect(savePercent(offers[2], offers.slice(1))).toBeNull();
  });

  it('selects the chosen offer, else the popular one, else the last', () => {
    expect(selectedOffer(offers, 'q')?.id).toBe('q');
    expect(selectedOffer(offers, null)?.id).toBe('y');
    expect(selectedOffer(offers.slice(0, 2), null)?.id).toBe('q');
    expect(selectedOffer([], null)).toBeNull();
  });

  it('builds the comparison for a free student', () => {
    const rows = compareRows(free);
    expect(rows.find((r) => r.key === 'sets')).toEqual({ key: 'sets', free: { kind: 'perDay', n: 2 }, pro: { kind: 'unlimited' } });
    expect(rows.find((r) => r.key === 'size')?.free).toEqual({ kind: 'upTo', n: 10 });
    expect(rows.find((r) => r.key === 'size')?.pro).toEqual({ kind: 'upTo', n: 40 });
    expect(rows.find((r) => r.key === 'saved')?.free).toEqual({ kind: 'count', n: 10 });
    expect(rows.find((r) => r.key === 'ai')).toEqual({ key: 'ai', free: { kind: 'perDay', n: 1 }, pro: { kind: 'unlimited' } });
  });

  it('builds the comparison for a pro student from known free defaults', () => {
    const rows = compareRows(pro);
    expect(rows.find((r) => r.key === 'sets')?.free).toEqual({ kind: 'perDay', n: 2 });
    expect(rows.find((r) => r.key === 'saved')?.free).toEqual({ kind: 'unlimited' });
    expect(rows.find((r) => r.key === 'size')?.pro).toEqual({ kind: 'upTo', n: 40 });
  });

  it('shows "no" when AI is not in a plan', () => {
    const rows = compareRows({ ...free, limits: { ...free.limits, aiSetsPerDay: 0 } });
    expect(rows.find((r) => r.key === 'ai')?.free).toEqual({ kind: 'no' });
  });

  it('counts free sets left and knows trials and limit errors', () => {
    expect(setsLeft(free)).toBe(1);
    expect(setsLeft({ ...free, usageToday: { sets: 5 } })).toBe(0);
    expect(setsLeft(pro)).toBeNull();
    expect(isTrial(pro)).toBe(true);
    expect(isTrial(free)).toBe(false);
    expect(isPlanLimit('DAILY_SETS')).toBe(true);
    expect(isPlanLimit('AI_BUSY')).toBe(false);
    expect(isPlanLimit(null)).toBe(false);
  });
});
