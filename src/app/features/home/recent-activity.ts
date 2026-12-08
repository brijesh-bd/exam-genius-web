import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { ActivityApi, ActivityType, RecentActivity } from '../../core/api/activity.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon, IconName } from '../../shared/ui/icon';

type T = (key: I18nKey, params?: Record<string, string | number>) => string;

export const ACTIVITY_ICON: Record<ActivityType, IconName> = {
  notes: 'book',
  practice: 'pencil',
  mock: 'clipboard',
  revision: 'refresh',
};

/** Splits an app URL into routerLink commands + query params. */
export function splitLink(url: string): { path: string; queryParams: Record<string, string> } {
  const [path, query = ''] = url.split('?');
  return { path, queryParams: Object.fromEntries(new URLSearchParams(query)) };
}

/** "2 hours ago" / "2 घंटे पहले" (Intl, no library). */
export function timeAgo(iso: string, lang: 'en' | 'hi', now = Date.now()): string {
  const sec = Math.round((new Date(iso).getTime() - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { numeric: 'auto' });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [['second', 60], ['minute', 60], ['hour', 24], ['day', 7], ['week', 4.35], ['month', 12], ['year', Infinity]];
  let v = Math.min(sec, 0);
  for (const [unit, size] of steps) {
    if (Math.abs(v) < size) return unit === 'second' ? rtf.format(0, 'second') : rtf.format(Math.round(v), unit);
    v /= size;
  }
  return '';
}

/** Topic / test name in the UI language. */
export function activityTitle(a: RecentActivity, t: T, lang: 'en' | 'hi'): string {
  if (lang === 'hi' && a.titleHi) return a.titleHi;
  if (a.title) return a.title;
  return a.type === 'mock' ? t('mock.fullMock', { exam: a.examName }) : a.examName;
}

export function statusText(a: RecentActivity, t: T): string {
  const s = a.status;
  if (s.kind === 'stopped') return t('activity.stoppedAt', { n: s.answered, total: s.total });
  if (s.kind === 'read') return t('activity.read');
  if (s.kind === 'revised') return t('activity.revised');
  if (!('score' in s) && !('correct' in s)) return '';
  return 'correct' in s ? t('activity.score', { n: s.correct, total: s.total }) : t('activity.score', { n: s.score, total: s.maxScore });
}

/**
 * Home → Recent activity: the latest notes, practice, mock tests and revision.
 * Non-essential: while loading, on error or with no activity it renders nothing.
 */
@Component({
  selector: 'app-recent-activity',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rows().length) {
      <section aria-labelledby="recent-title">
        <h2 id="recent-title" class="section-title">{{ t('activity.title') }}</h2>
        <ul class="list">
          @for (r of rows(); track r.key) {
            <li>
              <a class="row" [routerLink]="r.path" [queryParams]="r.queryParams">
                <span class="icon" [class]="r.type"><ui-icon [name]="r.icon" [size]="20" /></span>
                <span class="text">
                  <strong [attr.lang]="r.titleLang">{{ r.title }}</strong>
                  <span class="meta">{{ r.meta }}</span>
                  <span class="status" [class.open]="r.open">{{ r.status }}</span>
                </span>
                <span class="cta" [class.secondary]="!r.open">
                  {{ r.open ? t('activity.continue') : t('activity.review') }}
                  <ui-icon name="chevronRight" [size]="16" />
                </span>
              </a>
            </li>
          }
        </ul>
      </section>
    }
  `,
  styles: `
    :host { display: block; }
    .section-title { margin: 0 0 var(--space-4); font-size: var(--fs-xl); }
    .list { display: grid; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
    .row {
      display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3);
      min-height: 64px; padding: var(--space-3) var(--space-4);
      color: var(--color-text); text-decoration: none;
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg);
      transition: border-color 150ms ease-out;
    }
    .row:hover { border-color: var(--color-primary); }
    .row:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
    .icon {
      display: grid; place-items: center; flex-shrink: 0; width: 40px; height: 40px;
      color: var(--color-primary); background: var(--color-primary-soft); border-radius: var(--radius-md);
    }
    .icon.practice { color: var(--color-success); background: var(--color-success-soft); }
    .icon.mock { color: var(--color-warning); background: var(--color-warning-soft); }
    .icon.revision { color: var(--color-info); background: var(--color-info-soft); }
    .text { display: flex; flex: 1; flex-direction: column; gap: 2px; min-width: 0; }
    .text strong { overflow: hidden; font-size: var(--fs-base); font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
    .meta, .status { overflow: hidden; font-size: var(--fs-sm); color: var(--color-text-muted); text-overflow: ellipsis; white-space: nowrap; }
    .status.open { color: var(--color-warning-ink); font-weight: 500; }
    .cta {
      display: inline-flex; align-items: center; flex-shrink: 0; gap: var(--space-1);
      min-height: 44px; padding: 0 var(--space-3);
      font-size: var(--fs-sm); font-weight: 600; color: var(--color-on-primary);
      background: var(--color-primary); border-radius: var(--radius-md);
      width: 100%; justify-content: center;
    }
    .cta.secondary { color: var(--color-primary); background: var(--color-primary-soft); }
    /* Phones: button on its own line; wider screens: on the right. */
    @media (min-width: 480px) {
      .row { flex-wrap: nowrap; }
      .cta { width: auto; }
    }
  `,
})
export class RecentActivityList {
  private readonly api = inject(ActivityApi);
  private readonly i18n = inject(LanguageService);
  protected readonly t: T = this.i18n.t.bind(this.i18n);

  private readonly items = toSignal(this.api.recent().pipe(catchError(() => of([] as RecentActivity[]))), {
    initialValue: [] as RecentActivity[],
  });

  protected readonly rows = computed(() => {
    const lang = this.i18n.lang() === 'hi' ? 'hi' : 'en';
    return this.items().map((a) => {
      const title = activityTitle(a, this.t, lang);
      return {
        key: a.key,
        type: a.type,
        icon: ACTIVITY_ICON[a.type] ?? 'history',
        title,
        titleLang: lang === 'hi' && a.titleHi ? 'hi' : 'en',
        meta: [a.examName, a.subjectName, timeAgo(a.at, lang)].filter(Boolean).join(' · '),
        status: statusText(a, this.t),
        open: a.status.state === 'in_progress',
        ...splitLink(a.link),
      };
    });
  });
}
