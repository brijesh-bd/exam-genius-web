import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MockDifficulty, MockSubject } from '../../core/api/mock.models';
import { MockApi } from '../../core/api/mock.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { defaultMinutes, forLevel, selectionAvailable, startQuery } from './mock-logic';

export const MOCK_COUNTS = [10, 25, 50, 100] as const;
export const MOCK_MINUTES = [15, 30, 45, 60, 90, 120] as const;

/** /mock-tests/custom?exam=… — pick subjects/chapters, difficulty, size and time. */
@Component({
  selector: 'app-mock-custom',
  imports: [RouterLink, Breadcrumbs, Button, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mock-custom.html',
  styleUrl: './mock-custom.scss',
})
export class MockCustomPage {
  private readonly api = inject(MockApi);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly counts = MOCK_COUNTS;
  protected readonly minuteOptions = MOCK_MINUTES;

  readonly exam = input<string>('');

  private readonly key = computed(() => (this.exam() ? { examId: this.exam(), lang: this.i18n.practiceLanguage() } : null));
  protected readonly dash = loader(this.key, (k) => this.api.dashboard(k.examId, k.lang));

  protected readonly subjectIds = signal<string[]>([]);
  protected readonly topicIds = signal<string[]>([]);
  protected readonly open = signal<string | null>(null);
  protected readonly difficulty = signal<MockDifficulty>('mixed');
  protected readonly count = signal<number>(25);
  /** null = automatic (one minute per question). */
  protected readonly minutes = signal<number | null>(null);

  protected readonly levels: { id: MockDifficulty; key: I18nKey }[] = [
    { id: 'mixed', key: 'mock.levelMixed' },
    { id: 'easy', key: 'mock.levelEasy' },
    { id: 'medium', key: 'mock.levelMedium' },
    { id: 'hard', key: 'mock.levelHard' },
  ];

  private readonly subjects = computed<MockSubject[]>(() => {
    const s = this.dash.state();
    return s.status === 'ok' ? s.data.subjects : [];
  });

  protected readonly available = computed(() =>
    selectionAvailable(this.subjects(), this.subjectIds(), this.topicIds(), this.difficulty()),
  );
  protected readonly hasSelection = computed(() => this.subjectIds().length + this.topicIds().length > 0);
  protected readonly minCount = computed(() => {
    const s = this.dash.state();
    return s.status === 'ok' ? s.data.limits.minCount : 5;
  });
  /** The size actually requested: never more than the bank has. */
  protected readonly size = computed(() => Math.min(this.count(), this.available()));
  protected readonly canStart = computed(() => this.hasSelection() && this.size() >= this.minCount());
  protected readonly autoMinutes = computed(() => defaultMinutes(this.size()));

  protected readonly crumbs = computed<Crumb[]>(() => [
    { label: this.t('nav.mock'), link: '/mock-tests', queryParams: { exam: this.exam() } },
    { label: this.t('mock.customTitle') },
  ]);

  protected levelCount(s: MockSubject): number {
    return forLevel(s.available, this.difficulty());
  }

  protected subjectState(s: MockSubject): 'all' | 'some' | 'none' {
    if (s.chapters.some((c) => this.topicIds().includes(c.id))) return 'some';
    return this.subjectIds().includes(s.id) ? 'all' : 'none';
  }

  protected toggleSubject(s: MockSubject): void {
    const state = this.subjectState(s);
    const chapterIds = new Set(s.chapters.map((c) => c.id));
    this.topicIds.update((ids) => ids.filter((id) => !chapterIds.has(id)));
    this.subjectIds.update((ids) => (state === 'none' ? [...ids, s.id] : ids.filter((id) => id !== s.id)));
  }

  protected toggleChapter(s: MockSubject, chapterId: string): void {
    this.topicIds.update((ids) => (ids.includes(chapterId) ? ids.filter((id) => id !== chapterId) : [...ids, chapterId]));
    // Chapters picked → the subject counts by chapters only (the backend rule), so keep the subject listed.
    if (!this.subjectIds().includes(s.id)) this.subjectIds.update((ids) => [...ids, s.id]);
    if (!s.chapters.some((c) => this.topicIds().includes(c.id))) {
      this.subjectIds.update((ids) => ids.filter((id) => id !== s.id));
    }
  }

  protected toggleOpen(id: string): void {
    this.open.update((o) => (o === id ? null : id));
  }

  protected chapterLevel(n: { available: MockSubject['available'] }): number {
    return forLevel(n.available, this.difficulty());
  }

  protected setMinutes(v: string): void {
    this.minutes.set(v === 'auto' ? null : Number(v));
  }

  protected next(): void {
    if (!this.canStart()) return;
    const queryParams = startQuery({
      examId: this.exam(),
      kind: 'custom',
      subjectIds: this.subjectIds(),
      topicIds: this.topicIds(),
      difficulty: this.difficulty(),
      count: this.size(),
      durationMinutes: this.minutes() ?? undefined,
    });
    void this.router.navigate(['/mock-tests/start'], { queryParams });
  }
}
