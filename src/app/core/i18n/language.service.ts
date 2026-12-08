import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { ApiErrorBody, PracticeLanguage } from '../api/api.models';
import { EN, HI, I18nKey } from './i18n';

export type Lang = 'en' | 'hi';
const STORAGE_KEY = 'eg.lang';

/** Known backend messages (sent in English) mapped to translated keys. */
const API_MESSAGES: Record<string, I18nKey> = {
  'Invalid email/mobile or password': 'api.badCredentials',
  'This account is suspended. Contact support': 'api.suspended',
  'This mobile number is already registered': 'api.mobileTaken',
  'This email is already registered': 'api.emailTaken',
};

/** Backend error codes (practice limits, syllabus rules) mapped to translated keys. */
const API_CODES: Record<string, I18nKey> = {
  BANK_INSUFFICIENT: 'api.bankInsufficient',
  DAILY_SETS: 'api.dailySets',
  DAILY_AI_SETS: 'api.dailyAiSets',
  AI_NOT_IN_PLAN: 'api.aiNotInPlan',
  DAILY_QUESTIONS: 'api.dailyQuestions',
  SET_SIZE: 'api.setSize',
  AI_HOURLY_LIMIT: 'api.aiHourly',
  NOT_LEAF: 'api.notLeaf',
  MULTIPLE_NODES: 'api.notLeaf',
  DAILY_MOCKS: 'api.dailyMocks',
  PATTERN_UNAVAILABLE: 'api.patternUnavailable',
  PAPER_UNAVAILABLE: 'api.paperUnavailable',
  MOCK_INSUFFICIENT: 'api.mockInsufficient',
  MOCK_EXPIRED: 'api.mockExpired',
  MOCK_CLOSED: 'api.mockClosed',
  NOTES_HOURLY: 'api.notesHourly',
  INVALID_NODES: 'api.invalidNodes',
  SELECTION_MISMATCH: 'api.selectionMismatch',
  AI_OVERLOADED: 'api.aiBusy',
  AI_BUSY: 'api.aiBusy',
  AI_TIMEOUT: 'api.aiBusy',
  AI_NETWORK: 'api.aiBusy',
  AI_GATEWAY_ERROR: 'api.aiBusy',
  AI_INTERRUPTED: 'api.aiBusy',
  AI_PROVIDER_ERROR: 'api.aiBusy',
  AI_INCOMPLETE: 'api.aiBusy',
  AI_TRUNCATED: 'api.aiBusy',
  AI_INVALID_RESPONSE: 'api.aiBusy',
  AI_EMPTY: 'api.aiBusy',
  AI_NOT_CONFIGURED: 'api.aiUnavailable',
  AI_AUTH_FAILED: 'api.aiUnavailable',
  AI_MODEL_NOT_FOUND: 'api.aiUnavailable',
  AI_QUOTA_EXHAUSTED: 'api.aiQuota',
  AI_DAILY_LIMIT: 'api.aiDailyLimit',
  AI_BAD_REQUEST: 'api.aiUnavailable',
  AI_DECLINED: 'api.aiUnavailable',
  REVISION_BUSY: 'api.revisionBusy',
  COVERAGE_INCOMPLETE: 'api.coverageIncomplete',
};

/** The backend error code of a failed request, if any. */
export function apiErrorCode(err: unknown): string | null {
  return err instanceof HttpErrorResponse ? ((err.error as ApiErrorBody | null)?.code ?? null) : null;
}

/**
 * Whether trying the same request again can work: network failures, server
 * errors the backend marks `retryable`, server errors (5xx) and errors without
 * a code. Plan limits and rule errors (4xx with a code) are not.
 */
export function isRetryableError(err: unknown): boolean {
  if (!(err instanceof HttpErrorResponse)) return true;
  if (err.status === 0) return true;
  const body = err.error as (ApiErrorBody & { retryable?: boolean }) | null;
  if (typeof body?.retryable === 'boolean') return body.retryable;
  return err.status >= 500 || !body?.code;
}

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly doc = inject(DOCUMENT);
  readonly lang = signal<Lang>(this.initial());

  constructor() {
    effect(() => {
      const lang = this.lang();
      this.doc.documentElement.lang = lang;
      try {
        localStorage.setItem(STORAGE_KEY, lang);
      } catch {
        /* storage blocked: keep the choice in memory */
      }
    });
  }

  /** Reads the language signal, so OnPush templates re-render when it changes. */
  t(key: I18nKey, params?: Record<string, string | number>): string {
    const text = (this.lang() === 'hi' ? HI : EN)[key];
    return params ? text.replace(/\{(\w+)\}/g, (m, p: string) => String(params[p] ?? m)) : text;
  }

  /** Locale-aware number formatting for the current language. */
  number(value: number, options?: Intl.NumberFormatOptions): string {
    return new Intl.NumberFormat(this.lang() === 'hi' ? 'hi-IN' : 'en-IN', options).format(value);
  }

  /**
   * THE single mapping from the UI language to the practice API's `language`
   * field (generate + bank availability). The current API writes a whole set in
   * one language ('en' | 'hi'). After feature/bilingual-questions is merged,
   * change only this function (and its return type) to match the new API.
   */
  practiceLanguage(): PracticeLanguage {
    return this.lang() === 'hi' ? 'hi' : 'en';
  }

  /** Picks the Hindi or English title of a bilingual API item. */
  title(item: { titleEn: string; titleHi?: string | null }): string {
    return this.lang() === 'hi' && item.titleHi ? item.titleHi : item.titleEn;
  }

  set(lang: Lang): void {
    this.lang.set(lang);
  }

  /** A translated, user-safe message for a failed request. */
  apiError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) return this.t('api.offline');
      const code = apiErrorCode(err);
      if (code && API_CODES[code]) return this.t(API_CODES[code]);
      const msg = (err.error as ApiErrorBody | null)?.error?.trim();
      if (msg) {
        const key = API_MESSAGES[msg.replace(/\.$/, '')];
        // Unknown server messages are shown as sent rather than hidden.
        return key ? this.t(key) : msg;
      }
      if (err.status === 429) return this.t('api.tooMany');
      if (err.status >= 500) return this.t('api.server');
    }
    return this.t('api.generic');
  }

  private initial(): Lang {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'hi') return saved;
    } catch {
      /* ignore */
    }
    return this.doc.defaultView?.navigator.language?.toLowerCase().startsWith('hi') ? 'hi' : 'en';
  }
}
