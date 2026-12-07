import { PlanOffer, SubscriptionStatus } from '../../core/api/subscription.models';

export const isPro = (s: SubscriptionStatus): boolean => s.tier === 'pro';
export const isTrial = (s: SubscriptionStatus): boolean => isPro(s) && s.source === 'trial';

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

/** A cell of the Free vs Pro table: a count per day, "up to" a number, unlimited, yes, or no. */
export type Cell =
  | { kind: 'perDay'; n: number }
  | { kind: 'upTo'; n: number }
  | { kind: 'count'; n: number }
  | { kind: 'unlimited' }
  | { kind: 'yes' }
  | { kind: 'no' };

export interface CompareRow {
  key: 'sets' | 'size' | 'review' | 'saved' | 'ai';
  free: Cell;
  pro: Cell;
}

const perDay = (n: number | null | undefined): Cell =>
  n === 0 ? { kind: 'no' } : n == null ? { kind: 'unlimited' } : { kind: 'perDay', n };

/**
 * Free vs Pro rows built from the server's limits. The server sends only the
 * CURRENT plan's limits; the other plan's numbers are the known defaults
 * (same as the Flutter app).
 */
export function compareRows(s: SubscriptionStatus): CompareRow[] {
  const pro = isPro(s);
  const l = s.limits;
  const freeSets = pro ? 2 : (l.setsPerDay ?? 2);
  const freeSize = pro ? 10 : l.maxQuestionsPerSet;
  const freeSaved = pro ? null : (l.maxSaved ?? null);
  const proSize = pro ? l.maxQuestionsPerSet : 40;
  const freeAi = pro ? 1 : l.aiSetsPerDay;
  const proAi = pro ? l.aiSetsPerDay : null;
  return [
    { key: 'sets', free: { kind: 'perDay', n: freeSets }, pro: { kind: 'unlimited' } },
    { key: 'size', free: { kind: 'upTo', n: freeSize }, pro: { kind: 'upTo', n: proSize } },
    { key: 'review', free: { kind: 'yes' }, pro: { kind: 'yes' } },
    { key: 'saved', free: freeSaved == null ? { kind: 'unlimited' } : { kind: 'count', n: freeSaved }, pro: { kind: 'unlimited' } },
    { key: 'ai', free: perDay(freeAi), pro: perDay(proAi) },
  ];
}

/** Free sets left today, or null when sets are not limited (Pro). */
export function setsLeft(s: SubscriptionStatus): number | null {
  const cap = s.limits.setsPerDay;
  if (cap == null) return null;
  return Math.min(cap, Math.max(0, cap - (s.usageToday?.sets ?? 0)));
}

/** Backend error codes that mean "your plan's limit was reached": offer Pro. */
const LIMIT_CODES = new Set(['DAILY_SETS', 'DAILY_AI_SETS', 'AI_NOT_IN_PLAN', 'DAILY_QUESTIONS', 'SET_SIZE', 'DAILY_MOCKS']);
export const isPlanLimit = (code: string | null): boolean => code !== null && LIMIT_CODES.has(code);
