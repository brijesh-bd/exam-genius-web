import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subscription, interval, map } from 'rxjs';
import { RevisionCopy } from '../../core/api/revision.models';
import { RevisionApi, RevisionFlags } from '../../core/api/revision.service';
import { LanguageService, apiErrorCode, isRetryableError } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Markdown } from '../../shared/markdown';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { OptionButton, OptionState } from '../../shared/ui/option-button';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { elapsedSeconds, formatDuration } from '../practice/practice-store';
import { RevisionSection, groupFormulas, presentRevisionSections } from './revision-logic';

/** After this long the waiting screen says writing can take a couple of minutes. */
const SLOW_AFTER = 20;
const LETTERS = ['A', 'B', 'C', 'D'];

/**
 * /revision/:examId/:itemId[?name=…] — one chapter's quick revision: read the
 * shared copy, or have it written when there is none yet; bookmark it, mark it
 * revised, and check yourself with the short quiz.
 */
import { NextStep } from '../catalog/next-step';
@Component({
  selector: 'app-revision-reader',
  imports: [RouterLink, NextStep, Markdown, Breadcrumbs, Button, Icon, OptionButton, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './revision-reader.html',
  styleUrl: './revision-reader.scss',
})
export class RevisionReaderPage {
  private readonly api = inject(RevisionApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly letters = LETTERS;

  readonly examId = input.required<string>();
  readonly itemId = input.required<string>();
  /** Query param: the chapter name, shown before the copy is loaded or written. */
  readonly name = input<string>();
  /** Query param from Quick Revision's language switch; default the UI language. */
  readonly langParam = input<string>(undefined, { alias: 'lang' });
  /** Query params from the exam page / notes: subject, and the sub-topic to practise next. */
  readonly subject = input<string>();
  readonly node = input<string>();

  protected readonly lang = computed<'en' | 'hi'>(() => {
    const l = this.langParam();
    return l === 'en' || l === 'hi' ? l : this.i18n.practiceLanguage();
  });
  private readonly key = computed(() => ({ examId: this.examId(), itemId: this.itemId(), lang: this.lang() }));
  protected readonly load = loader(this.key, (k) => this.api.content(k.examId, k.itemId, k.lang));

  /** The copy shown, replaced after writing it or changing a flag. */
  protected readonly copy = signal<RevisionCopy | null>(null);
  protected readonly notGenerated = computed(() => {
    const s = this.load.state();
    return s.status === 'error' && apiErrorCode(s.error) === 'REVISION_NOT_GENERATED';
  });

  protected readonly generating = signal(false);
  protected readonly genError = signal<unknown>(null);
  private readonly startedAt = signal<number | null>(null);
  private readonly now = toSignal(interval(1000).pipe(map(() => Date.now())), { initialValue: Date.now() });
  protected readonly waited = computed(() => elapsedSeconds(this.startedAt(), this.now()));
  protected readonly waitedText = computed(() => formatDuration(this.waited()));
  protected readonly slow = computed(() => this.waited() >= SLOW_AFTER);
  protected readonly genIsLimit = computed(() => !isRetryableError(this.genError()));

  protected readonly saving = signal<keyof RevisionFlags | null>(null);
  protected readonly flagError = signal<unknown>(null);

  /** Quiz answers: question index → chosen option. */
  protected readonly picked = signal<Record<number, number>>({});

  protected readonly sections = computed<RevisionSection[]>(() => presentRevisionSections(this.copy()?.content));
  protected readonly formulaGroups = computed(() => groupFormulas(this.copy()?.content.formulas ?? []));
  protected readonly score = computed(() => {
    const quiz = this.copy()?.content.quiz ?? [];
    const p = this.picked();
    const answered = quiz.filter((_, i) => p[i] !== undefined);
    return { answered: answered.length, correct: quiz.filter((q, i) => p[i] === q.correctIndex).length, total: quiz.length };
  });

  protected readonly title = computed(() => this.copy()?.chapter || this.name() || this.t('revision.title'));

  protected readonly crumbs = computed<Crumb[]>(() => [
    { label: this.t('revision.title'), link: '/revision', queryParams: { exam: this.examId() } },
    { label: this.title(), lang: 'en' },
  ]);

  private sub: Subscription | null = null;

  constructor() {
    effect(() => {
      const s = this.load.state();
      untracked(() => {
        this.copy.set(s.status === 'ok' ? s.data : null);
        this.picked.set({});
        this.genError.set(null);
        this.flagError.set(null);
      });
    });
    inject(DestroyRef).onDestroy(() => this.sub?.unsubscribe());
  }

  /** Writes the copy (or the new format of an outdated one). The server keeps one per chapter. */
  protected generate(): void {
    if (this.generating()) return;
    this.generating.set(true);
    this.genError.set(null);
    this.startedAt.set(Date.now());
    const k = this.key();
    this.sub?.unsubscribe();
    this.sub = this.api.generate(k.examId, k.itemId, k.lang).subscribe({
      next: (c) => {
        this.copy.set(c);
        this.picked.set({});
        this.generating.set(false);
      },
      error: (e: unknown) => {
        this.genError.set(e);
        this.generating.set(false);
      },
    });
  }

  protected toggle(flag: keyof RevisionFlags): void {
    const c = this.copy();
    if (!c || this.saving()) return;
    const value = !c[flag];
    this.saving.set(flag);
    this.flagError.set(null);
    this.api.progress(this.examId(), c.itemId, c.language, { [flag]: value }).subscribe({
      next: (p) => {
        this.copy.update((x) => (x ? { ...x, bookmarked: p.bookmarked, revised: p.revised } : x));
        this.saving.set(null);
      },
      error: (e: unknown) => {
        this.flagError.set(e);
        this.saving.set(null);
      },
    });
  }

  protected pick(q: number, option: number): void {
    if (this.picked()[q] !== undefined) return;
    this.picked.update((p) => ({ ...p, [q]: option }));
  }

  protected optionState(q: number, option: number, correct: number): OptionState {
    const chosen = this.picked()[q];
    if (chosen === undefined) return 'default';
    if (option === correct) return 'correct';
    return option === chosen ? 'wrong' : 'disabled';
  }

  protected optionLabel(q: number, option: number, correct: number): string {
    const st = this.optionState(q, option, correct);
    if (st === 'correct') return this.t('revision.correct');
    return st === 'wrong' ? this.t('revision.yourAnswer') : '';
  }

  protected resetQuiz(): void {
    this.picked.set({});
  }

  protected sectionTitle(k: RevisionSection): string {
    return this.t(`revision.s.${k}` as const);
  }

  protected date(iso: string): string {
    return new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(new Date(iso));
  }

  protected print(): void {
    globalThis.print?.();
  }
}
