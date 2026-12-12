import { PlanOffer, SubscriptionStatus } from '../../core/api/subscription.models';
import { compareRows, fullMocksLeft, isPlanLimit, perMonth, savePercent, selectedOffer } from './plans-logic';

const offers: PlanOffer[] = [
  { id: 'm', months: 1, priceInr: 99 },
  { id: 'q', months: 3, priceInr: 249 },
  { id: 'y', months: 12, priceInr: 499, popular: true },
];

const free: SubscriptionStatus = {
  tier: 'free',
  limits: { maxQuestionsPerSet: 10, maxSaved: null, freeChaptersPerSubject: 1 },
  fullMocks: { total: 1, used: 0, left: 1 },
};
const pro: SubscriptionStatus = {
  tier: 'pro',
  source: 'manual',
  limits: { maxQuestionsPerSet: 40 },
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

  it('compares the free-chapter model for a free student, in order', () => {
    const rows = compareRows(free);
    expect(rows.map((r) => r.key)).toEqual(['chapters', 'study', 'sets', 'tests', 'full', 'lang', 'library']);
    expect(rows.find((r) => r.key === 'chapters')).toEqual({ key: 'chapters', free: { kind: 'firstChapters', n: 1 }, pro: { kind: 'allChapters' } });
    expect(rows.find((r) => r.key === 'study')?.free).toEqual({ kind: 'freeChapter' });
    expect(rows.find((r) => r.key === 'sets')).toEqual({ key: 'sets', free: { kind: 'unlimitedFree' }, pro: { kind: 'unlimited' } });
    expect(rows.find((r) => r.key === 'tests')?.free).toEqual({ kind: 'unlimitedFree' });
    expect(rows.find((r) => r.key === 'full')).toEqual({ key: 'full', free: { kind: 'count', n: 1 }, pro: { kind: 'unlimited' } });
    expect(rows.find((r) => r.key === 'lang')).toEqual({ key: 'lang', free: { kind: 'yes' }, pro: { kind: 'yes' } });
    expect(rows.find((r) => r.key === 'library')).toEqual({ key: 'library', free: { kind: 'yes' }, pro: { kind: 'yes' } });
  });

  it('uses the server numbers on Free and the known defaults on Pro', () => {
    const more = compareRows({ ...free, limits: { ...free.limits, freeChaptersPerSubject: 2 }, fullMocks: { total: 2, used: 0, left: 2 } });
    expect(more.find((r) => r.key === 'chapters')?.free).toEqual({ kind: 'firstChapters', n: 2 });
    expect(more.find((r) => r.key === 'full')?.free).toEqual({ kind: 'count', n: 2 });
    const rows = compareRows(pro);
    expect(rows.find((r) => r.key === 'chapters')?.free).toEqual({ kind: 'firstChapters', n: 1 });
    expect(rows.find((r) => r.key === 'full')?.free).toEqual({ kind: 'count', n: 1 });
  });

  it('free full-length tests left', () => {
    expect(fullMocksLeft(free)).toBe(1);
    expect(fullMocksLeft({ ...free, fullMocks: { total: 1, used: 1, left: 0 } })).toBe(0);
    expect(fullMocksLeft(pro)).toBeNull();
    expect(fullMocksLeft(null)).toBeNull();
  });

  it('offers Pro for locked chapters and set sizes, never for the number of attempts', () => {
    expect(isPlanLimit('DAILY_SETS')).toBe(false);
    expect(isPlanLimit('DAILY_MOCKS')).toBe(false);
    expect(isPlanLimit('PRO_REQUIRED')).toBe(true);
    expect(isPlanLimit('AI_BUSY')).toBe(false);
    expect(isPlanLimit(null)).toBe(false);
  });
});
