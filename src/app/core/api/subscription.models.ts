/** A Pro option on the Plans page (price incl. GST). */
export interface PlanOffer {
  id: string;
  months: number;
  priceInr: number;
  popular?: boolean;
}

/** Limits of the current plan (null / missing = not limited that way). */
export interface PlanLimits {
  /** Practice sets per day (bank + AI together). */
  setsPerDay?: number | null;
  /** AI sets per day; 0 = AI not in the plan, null = no separate cap. */
  aiSetsPerDay?: number | null;
  questionsPerDay?: number | null;
  maxQuestionsPerSet: number;
  maxSaved?: number | null;
  freshAi?: boolean;
  customCount?: boolean;
}

/** GET /subscription — the server is the source of truth. */
export interface SubscriptionStatus {
  tier: 'free' | 'pro' | string;
  /** 'trial' | 'manual' | 'purchase' when Pro. */
  source?: string | null;
  expiresAt?: string | null;
  trialAvailable?: boolean;
  trialDays?: number;
  limits: PlanLimits;
  usageToday?: { sets?: number; questions?: number; aiSets?: number };
  resetsAt?: string;
  offers?: PlanOffer[];
}
