/** A Pro option on the Plans page (price incl. GST). */
export interface PlanOffer {
  id: string;
  months: number;
  priceInr: number;
  popular?: boolean;
}

/** What the current plan allows. Attempts are never limited (null / missing = not limited). */
export interface PlanLimits {
  maxQuestionsPerSet: number;
  maxSaved?: number | null;
  freshAi?: boolean;
  customCount?: boolean;
  /** Free plan: the first N chapters of every subject are open; null = all (Pro). */
  freeChaptersPerSubject?: number | null;
}

/** Full-length tests: Free = a few per account; total null = no limit (Pro). */
export interface FullMockAllowance {
  total: number | null;
  used: number;
  left: number | null;
}

/** GET /subscription — the server is the source of truth. */
export interface SubscriptionStatus {
  tier: 'free' | 'pro' | string;
  /** 'manual' | 'purchase' when Pro. */
  source?: string | null;
  expiresAt?: string | null;
  limits: PlanLimits;
  fullMocks?: FullMockAllowance;
  offers?: PlanOffer[];
}
