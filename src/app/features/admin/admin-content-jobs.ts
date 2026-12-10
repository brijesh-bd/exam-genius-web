import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { ContentJob, ContentType, JobSummary } from '../../core/api/content.models';
import { ContentAdminApi } from '../../core/api/content.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { ToastService } from '../../core/ui/toast.service';
import { loader } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { formatUsd, jobActive, jobPaused, jobPercent } from './content-logic';

const POLL_MS = 4000;
const TYPE_KEYS: Record<ContentType, I18nKey> = {
  notes: 'gen.typeNotes',
  revision: 'gen.typeRevision',
  questions: 'gen.typeQuestions',
};

/** Content generator side panel: AI usage and the jobs list (polled while a job runs). */
@Component({
  selector: 'app-content-jobs',
  imports: [Button, Icon, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-content-jobs.html',
  styleUrl: './admin-content-jobs.scss',
})
export class AdminContentJobs {
  private readonly api = inject(ContentAdminApi);
  private readonly toasts = inject(ToastService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly jobActive = jobActive;
  protected readonly jobPaused = jobPaused;
  protected readonly jobPercent = jobPercent;
  protected readonly usd = formatUsd;

  protected readonly usage = loader(computed(() => true), () => this.api.usage());
  protected readonly jobs = signal<JobSummary[] | null>(null);
  protected readonly jobsError = signal<unknown>(null);
  protected readonly openJobId = signal<string | null>(null);
  protected readonly job = signal<ContentJob | null>(null);
  protected readonly jobBusy = signal<string | null>(null);

  private readonly subs = new Subscription();

  constructor() {
    this.refreshJobs();
    const timer = setInterval(() => this.poll(), POLL_MS);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      this.subs.unsubscribe();
    });
  }

  /** A job was just started: show it open. */
  follow(id: string): void {
    this.refreshJobs();
    this.usage.reload();
    this.openJobId.set(id);
    this.job.set(null);
    this.loadJob(id);
  }

  protected refreshJobs(): void {
    this.subs.add(
      this.api.jobs().subscribe({
        next: (j) => {
          this.jobs.set(j);
          this.jobsError.set(null);
        },
        error: (e: unknown) => this.jobsError.set(e),
      }),
    );
  }

  protected openJob(id: string): void {
    if (this.openJobId() === id) {
      this.openJobId.set(null);
      this.job.set(null);
      return;
    }
    this.openJobId.set(id);
    this.job.set(null);
    this.loadJob(id);
  }

  private loadJob(id: string): void {
    this.subs.add(
      this.api.job(id).subscribe({
        next: (j) => {
          if (this.openJobId() === id) this.job.set(j);
        },
        error: () => undefined,
      }),
    );
  }

  /** Poll only while something is running. */
  private poll(): void {
    if (this.jobs()?.some((j) => jobActive(j.status))) {
      this.refreshJobs();
      this.usage.reload();
    }
    const j = this.job();
    if (j && jobActive(j.status)) this.loadJob(j.id);
  }

  private act(key: string, req: ReturnType<ContentAdminApi['cancel']>, jobId: string): void {
    if (this.jobBusy()) return;
    this.jobBusy.set(key);
    req.subscribe({
      next: () => {
        this.jobBusy.set(null);
        this.refreshJobs();
        if (this.openJobId() === jobId) this.loadJob(jobId);
      },
      error: (e: unknown) => {
        this.jobBusy.set(null);
        this.toasts.show(this.i18n.apiError(e));
      },
    });
  }

  protected stop(id: string): void {
    this.act('stop:' + id, this.api.cancel(id), id);
  }

  protected resume(id: string): void {
    this.act('resume:' + id, this.api.resume(id), id);
  }

  protected retry(jobId: string, itemId: string): void {
    this.act('retry:' + itemId, this.api.retryItem(jobId, itemId), jobId);
  }

  protected statusKey(s: string): I18nKey {
    return `gen.status.${s}` as I18nKey;
  }

  protected typeKey(s: ContentType): I18nKey {
    return TYPE_KEYS[s] ?? 'gen.typeNotes';
  }

  protected dateTime(iso?: string | null): string {
    return iso
      ? new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
      : '';
  }

  protected shortDate(iso: string): string {
    const d = new Date(iso);
    return isNaN(d.getTime())
      ? iso
      : new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' }).format(d);
  }
}
