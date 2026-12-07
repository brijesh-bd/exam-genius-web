import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AuditEntry } from '../../core/api/admin.models';
import { AdminApi } from '../../core/api/admin.service';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { adminErrorKey, auditActionKey, filterAudit, roleKey } from './admin-logic';

/** /admin/activity — latest role and account-status changes (Super Admin only). */
@Component({
  selector: 'app-admin-activity',
  imports: [Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="intro">
      <h2>{{ t('admin.activityTitle') }}</h2>
      <p class="muted">{{ t('admin.activitySub') }}</p>
    </header>

    <label class="search">
      <span class="visually-hidden">{{ t('admin.activitySearchHint') }}</span>
      <ui-icon name="search" [size]="18" />
      <input type="search" [placeholder]="t('admin.activitySearchHint')" [value]="text()" (input)="text.set($any($event.target).value)" />
    </label>

    @let s = log.state();
    @if (s.status === 'loading') {
      <div class="stack" aria-busy="true" [attr.aria-label]="t('common.loading')">
        @for (k of [1, 2, 3]; track k) {
          <ui-skeleton height="56px" radius="var(--radius-md)" />
        }
      </div>
    } @else if (s.status === 'error') {
      <ui-state variant="error" icon="alert" [title]="t('common.loadError')" [text]="errorText(s.error)"
                [retryLabel]="t('common.retry')" (retry)="log.reload()" />
    } @else if (!s.data.length) {
      <ui-state icon="history" [title]="t('admin.noActivity')" />
    } @else if (!items().length) {
      <ui-state icon="search" [title]="t('admin.noMatches')" />
    } @else {
      <ol class="log">
        @for (e of items(); track e.id) {
          <li>
            <span class="ic" [class.bad]="e.to === 'suspended'"><ui-icon [name]="e.action === 'change_status' ? 'lock' : 'user'" [size]="18" /></span>
            <span class="text">
              <strong>{{ action(e) }}: {{ e.targetName || e.targetId || '—' }}</strong>
              <span>{{ change(e) }}</span>
              <span class="muted">{{ t('admin.by', { name: e.actorName || e.actorId || '—' }) }} · {{ when(e.at) }}</span>
              @if (e.reason) {
                <span class="muted">{{ t('admin.reasonShown', { reason: e.reason }) }}</span>
              }
            </span>
          </li>
        }
      </ol>
      <p class="muted small">{{ t('admin.activityLatest') }}</p>
    }
  `,
  styleUrl: './admin-activity.scss',
})
export class AdminActivityPage {
  private readonly api = inject(AdminApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  protected readonly log = loader(computed(() => true), () => this.api.audit());
  protected readonly text = signal('');
  protected readonly items = computed(() => {
    const s = this.log.state();
    return s.status === 'ok' ? filterAudit(s.data, this.text()) : [];
  });

  protected errorText(e: unknown): string {
    const key = adminErrorKey(apiErrorCode(e));
    return key ? this.t(key) : this.i18n.apiError(e);
  }

  protected action(e: AuditEntry): string {
    const key = auditActionKey(e.action);
    return key ? this.t(key) : (e.action ?? '');
  }

  protected change(e: AuditEntry): string {
    if (!e.from && !e.to) return '';
    const label = (v: string | null | undefined): string => {
      if (!v) return '—';
      if (v === 'active') return this.t('admin.statusActive');
      if (v === 'suspended') return this.t('admin.statusSuspended');
      return this.t(roleKey(v));
    };
    return this.t('admin.change', { from: label(e.from), to: label(e.to) });
  }

  protected when(iso?: string | null): string {
    return iso
      ? new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
      : '';
  }
}
