import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { ApiErrorBody } from '../api/api.models';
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

  set(lang: Lang): void {
    this.lang.set(lang);
  }

  /** A translated, user-safe message for a failed request. */
  apiError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) return this.t('api.offline');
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
