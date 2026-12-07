import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { catchError, map, of } from 'rxjs';
import { PaperJob, PaperScope } from '../../core/api/paper.models';
import { PaperApi } from '../../core/api/paper.service';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon, IconName } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { adminErrorKey } from './admin-logic';
import { PaperNav } from './paper-nav';
import { JOB_FILTERS, jobStatusKey, jobTone, triggerKey } from './paper-logic';

/** /admin/papers/jobs — generation jobs with status, log and retry. */
@Component({
  selector: 'app-admin-paper-jobs',
  imports: [Button, Icon, Skeleton, StateMessage, PaperNav],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-paper-jobs.html',
  styleUrl: './admin-paper-jobs.scss',
})
export class AdminPaperJobsPage {
  private readonly api = inject(PaperApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly filters = JOB_FILTERS;
  protected readonly tone = jobTone;

  protected readonly stats = loader(computed(() => true), () => this.api.stats());
  /** Exam names for job scopes; the page still works without them. */
  private readonly scopes = loader(computed(() => true), () =>
    this.api.config().pipe(
      map((c) => c.scopes),
      catchError(() => of<PaperScope[]>([])),
    ),
  );
  protected readonly status = signal<string | null>(null);
  protected readonly jobs = loader(this.status, (s) => this.api.jobs(s));
  protected readonly text = signal('');
  protected readonly openId = signal<string | null>(null);
  protected readonly retrying = signal<string | null>(null);
  protected readonly message = signal<{ text: string; ok: boolean } | null>(null);

  private readonly names = computed(() => {
    const s = this.scopes.state();
    return new Map((s.status === 'ok' ? s.data : []).map((x) => [x.scope, `${x.examName} · ${x.stage}`]));
  });

  protected readonly items = computed(() => {
    const s = this.jobs.state();
    if (s.status !== 'ok') return [];
    const q = this.text().trim().toLowerCase();
    return s.data.filter((j) => !q || this.name(j).toLowerCase().includes(q) || j.scope.toLowerCase().includes(q));
  });

  protected name(j: PaperJob): string {
    return this.names().get(j.scope) ?? j.scope;
  }

  protected statusLabel(s: string): string {
    const k = jobStatusKey(s);
    return k ? this.t(k) : s;
  }

  protected trigger(tr: string): string {
    const k = triggerKey(tr);
    return k ? this.t(k) : tr;
  }

  protected icon(s: string): IconName {
    return s === 'running' ? 'refresh' : s === 'succeeded' ? 'check' : s === 'failed' ? 'alert' : 'clock';
  }

  protected lang(code: string): string {
    return this.t(code === 'hi' ? 'paper.hindi' : 'paper.english');
  }

  protected toggle(id: string): void {
    this.openId.update((cur) => (cur === id ? null : id));
  }

  protected retry(j: PaperJob): void {
    if (this.retrying()) return;
    this.retrying.set(j.id);
    this.message.set(null);
    this.api.retryJob(j.id).subscribe({
      next: () => {
        this.retrying.set(null);
        this.message.set({ text: this.t('paper.queued'), ok: true });
        this.refresh();
      },
      error: (e: unknown) => {
        this.retrying.set(null);
        this.message.set({ text: this.errorText(e), ok: false });
      },
    });
  }

  protected refresh(): void {
    this.stats.reload();
    this.jobs.reload();
  }

  protected errorText(e: unknown): string {
    const key = adminErrorKey(apiErrorCode(e));
    return key ? this.t(key) : this.i18n.apiError(e);
  }

  protected when(iso: string | null): string {
    return iso
      ? new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
      : '—';
  }

  protected n(v: number | undefined): string {
    return this.i18n.number(v ?? 0);
  }
}
