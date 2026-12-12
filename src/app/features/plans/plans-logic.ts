import { PlanOffer, SubscriptionStatus } from '../../core/api/subscription.models';

export const isPro = (s: SubscriptionStatus): boolean => s.tier === 'pro';

/** Price per month, rounded to whole rupees. */
export const perMonth = (o: PlanOffer): number => Math.round(o.priceInr / o.months);

/** % saved against paying monthly; null for the monthly offer or when there is none. */
export function savePercent(o: PlanOffer, offers: readonly PlanOffer[]): number | null {
  const monthly = offers.find((x) => x.months === 1);
  if (!monthly || o.months === 1) return null;
  const pct = Math.round(100 - (o.priceInr * 100) / (monthly.priceInr * o.months));
  return pct > 0 ? pct : null;
}

/** The chosen offer, else the popular one, else the last. */
export function selectedOffer(offers: readonly PlanOffer[], id: string | null): PlanOffer | null {
  return offers.find((o) => o.id === id) ?? offers.find((o) => o.popular) ?? offers.at(-1) ?? null;
}

/** A cell of the Free vs Pro table. */
export type Cell =
  | { kind: 'count'; n: number }
  /** The first n chapters of each subject. */
  | { kind: 'firstChapters'; n: number }
  | { kind: 'allChapters' }
  /** Only in the free chapter(s). */
  | { kind: 'freeChapter' }
  | { kind: 'unlimited' }
  /** No limit, in the free chapter(s). */
  | { kind: 'unlimitedFree' }
  | { kind: 'yes' }
  | { kind: 'no' };

export interface CompareRow {
  key: 'chapters' | 'study' | 'sets' | 'tests' | 'full' | 'lang' | 'library';
  free: Cell;
  pro: Cell;
}

/** Known Free defaults, used when the student is Pro (the server sends only the current plan). */
const FREE_DEFAULTS = { chapters: 1, fullMocks: 1 };

/**
 * Free vs Pro rows (2026-12-11 model): Free = the first chapter of every
 * subject (notes, revision, unlimited practice and chapter tests) and one
 * full-length test; Pro = everything. Free numbers come from the server when
 * the student is on Free, else the known defaults.
 */
export function compareRows(s: SubscriptionStatus): CompareRow[] {
  const pro = isPro(s);
  const l = s.limits;
  const chapters = pro ? FREE_DEFAULTS.chapters : (l.freeChaptersPerSubject ?? FREE_DEFAULTS.chapters);
  const full = pro ? FREE_DEFAULTS.fullMocks : (s.fullMocks?.total ?? FREE_DEFAULTS.fullMocks);
  return [
    { key: 'chapters', free: { kind: 'firstChapters', n: chapters }, pro: { kind: 'allChapters' } },
    { key: 'study', free: { kind: 'freeChapter' }, pro: { kind: 'allChapters' } },
    { key: 'sets', free: { kind: 'unlimitedFree' }, pro: { kind: 'unlimited' } },
    { key: 'tests', free: { kind: 'unlimitedFree' }, pro: { kind: 'unlimited' } },
    { key: 'full', free: { kind: 'count', n: full }, pro: { kind: 'unlimited' } },
    { key: 'lang', free: { kind: 'yes' }, pro: { kind: 'yes' } },
    { key: 'library', free: { kind: 'yes' }, pro: { kind: 'yes' } },
  ];
}

/** Free full-length tests left; null = not limited (Pro) or unknown. */
export function fullMocksLeft(s: SubscriptionStatus | null): number | null {
  if (!s || isPro(s)) return null;
  return s.fullMocks?.left ?? null;
}

/** Backend error codes that Pro solves: offer it (never about how many attempts were made). */
const LIMIT_CODES = new Set(['AI_NOT_IN_PLAN', 'SET_SIZE', 'PRO_REQUIRED']);
export const isPlanLimit = (code: string | null): boolean => code !== null && LIMIT_CODES.has(code);
