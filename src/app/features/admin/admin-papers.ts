import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PaperScope, PaperStatus, PaperSummary } from '../../core/api/paper.models';
import { PaperApi } from '../../core/api/paper.service';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { Load, loader, toLoad } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { adminErrorKey } from './admin-logic';
import { PaperBudget } from './paper-budget';
import { PaperNav } from './paper-nav';
import { PAPER_FILTERS, PAPER_STATUS_KEYS, examsOf, filterPapers, marks, paperTone, stagesOf } from './paper-logic';

/** /admin/papers — statistics, generation and the list of papers (the 'papers' permission). */
@Component({
  selector: 'app-admin-papers',
  imports: [RouterLink, Button, Icon, Skeleton, StateMessage, PaperNav, PaperBudget],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-papers.html',
  styleUrl: './admin-papers.scss',
})
export class AdminPapersPage {
  private readonly api = inject(PaperApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly statusKeys = PAPER_STATUS_KEYS;
  protected readonly filters = PAPER_FILTERS;
  protected readonly tone = paperTone;
  protected readonly marks = marks;

  protected readonly stats = loader(computed(() => true), () => this.api.stats());

  /** null = all statuses. Pending review first: that is the work waiting. */
  protected readonly status = signal<PaperStatus | null>('pending_review');
  protected readonly list = loader(this.status, (s) => this.api.papers(s));

  protected readonly text = signal('');
  protected readonly exam = signal<string | null>(null);
  protected readonly stage = signal<string | null>(null);
  protected readonly language = signal<string | null>(null);

  private readonly rows = computed(() => {
    const s = this.list.state();
    return s.status === 'ok' ? s.data : [];
  });
  protected readonly exams = computed(() => examsOf(this.rows()));
  protected readonly stages = computed(() => stagesOf(this.rows(), this.exam()));
  protected readonly items = computed(() =>
    filterPapers(this.rows(), { text: this.text(), exam: this.exam(), stage: this.stage(), language: this.language() }),
  );

  // Generate panel.
  protected readonly genOpen = signal(false);
  protected readonly scopes = signal<Load<PaperScope[]> | null>(null);
  protected readonly scope = signal('');
  protected readonly count = signal(1);
  protected readonly busy = signal(false);
  protected readonly message = signal<{ text: string; ok: boolean } | null>(null);
  protected readonly readyScopes = computed(() => {
    const s = this.scopes();
    return s?.status === 'ok' ? s.data.filter((x) => x.patternAvailable) : [];
  });
  private readonly selected = computed(() => this.readyScopes().find((s) => s.scope === this.scope()) ?? null);
  protected readonly canQueue = computed(() => !!this.selected() && !this.busy());

  protected setStatus(s: PaperStatus | null): void {
    this.status.set(s);
  }

  protected setExam(e: string | null): void {
    this.exam.set(e);
    this.stage.set(null);
  }

  protected openGenerate(): void {
    this.genOpen.set(true);
    this.message.set(null);
    if (this.scopes()?.status !== 'ok') {
      toLoad(this.api.config()).subscribe((l) =>
        this.scopes.set(l.status === 'ok' ? { status: 'ok', data: l.data.scopes } : l),
      );
    }
  }

  protected queue(): void {
    const s = this.selected();
    if (!s || this.busy()) return;
    this.busy.set(true);
    this.message.set(null);
    this.api.generate(s.patternId, s.language, this.count()).subscribe({
      next: () => {
        this.busy.set(false);
        this.genOpen.set(false);
        this.message.set({ text: this.t('paper.queued'), ok: true });
        this.stats.reload();
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.message.set({ text: this.errorText(e), ok: false });
      },
    });
  }

  protected refresh(): void {
    this.stats.reload();
    this.list.reload();
  }

  protected errorText(e: unknown): string {
    const key = adminErrorKey(apiErrorCode(e));
    return key ? this.t(key) : this.i18n.apiError(e);
  }

  protected lang(code: string): string {
    return this.t(code === 'hi' ? 'paper.hindi' : 'paper.english');
  }

  protected scopeLabel(s: PaperScope): string {
    return [s.examName, s.stage, this.lang(s.language)].filter(Boolean).join(' · ');
  }

  protected meta(p: PaperSummary): string {
    return [p.examName, p.stage, this.lang(p.language)].filter(Boolean).join(' · ');
  }

  protected figures(p: PaperSummary): string {
    const parts = [
      this.t('admin.patternFigures', { questions: p.totalQuestions, marks: marks(p.totalMarks), minutes: p.durationMinutes }),
    ];
    if (p.createdAt) parts.push(this.date(p.createdAt));
    return parts.join(' · ');
  }

  protected date(iso: string): string {
    return new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(new Date(iso));
  }

  protected n(v: number | undefined): string {
    return this.i18n.number(v ?? 0);
  }
}
