import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LearningItem, LearningPath } from '../../core/api/learning.service';
import { LearningApi } from '../../core/api/learning.service';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { practiceLink } from '../practice/practice-link';
import { itemLink, pathGroups } from './notes-logic';

/**
 * /notes/path/:examId/:subjectId — a subject's syllabus in study order: what
 * is done, what is next, weak topics from practice; open an item's notes or
 * practice, and mark it complete.
 */
@Component({
  selector: 'app-learning-path',
  imports: [RouterLink, Breadcrumbs, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './learning-path.html',
  styleUrl: './learning-path.scss',
})
export class LearningPathPage {
  private readonly api = inject(LearningApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly examId = input.required<string>();
  readonly subjectId = input.required<string>();

  private readonly key = computed(() => ({ examId: this.examId(), subjectId: this.subjectId() }));
  protected readonly load = loader(this.key, (k) => this.api.path(k.examId, k.subjectId));
  private readonly recKey = computed(() => ({ ...this.key(), lang: this.i18n.practiceLanguage() }));
  protected readonly recs = loader(this.recKey, (k) => this.api.recommendations(k.examId, k.subjectId, k.lang));

  /** The path shown, replaced after marking an item. */
  protected readonly path = signal<LearningPath | null>(null);
  protected readonly saving = signal<string | null>(null);
  protected readonly actionError = signal<unknown>(null);

  protected readonly groups = computed(() => pathGroups(this.path()?.items ?? []));
  protected readonly current = computed(() => {
    const p = this.path();
    return p?.items.find((i) => i.id === p.currentId) ?? null;
  });
  protected readonly percent = computed(() => {
    const p = this.path();
    return p && p.total ? Math.round((p.completed / p.total) * 100) : 0;
  });
  protected readonly revise = computed(() => {
    const r = this.recs.state();
    return r.status === 'ok' ? r.data.revise : [];
  });

  protected readonly crumbs = computed<Crumb[]>(() => {
    const p = this.path();
    const items: Crumb[] = [{ label: this.t('nav.notes'), link: '/notes' }];
    if (p) {
      items.push({ label: p.examName, link: ['/exams', p.category, p.examId], queryParams: { subject: p.subjectId }, lang: 'en' });
      items.push({ label: p.subjectName, lang: 'en' });
    }
    return items;
  });

  constructor() {
    effect(() => {
      const s = this.load.state();
      untracked(() => {
        this.path.set(s.status === 'ok' ? s.data : null);
        this.actionError.set(null);
      });
    });
  }

  protected notes(item: LearningItem) {
    return itemLink(this.examId(), this.subjectId(), item);
  }

  protected practice(item: LearningItem) {
    return practiceLink(this.examId(), item.id, { subjectId: this.subjectId() });
  }

  /** The path item a weak practice topic belongs to (first unit of a broad topic). */
  protected itemOfTopic(topicId: string): LearningItem | null {
    return this.path()?.items.find((i) => i.topicId === topicId) ?? null;
  }

  protected toggle(item: LearningItem): void {
    if (this.saving()) return;
    this.saving.set(item.id);
    this.actionError.set(null);
    this.api.setCompleted(this.examId(), item.id, item.status !== 'completed').subscribe({
      next: (p) => {
        this.path.set(p);
        this.saving.set(null);
        this.recs.reload();
      },
      error: (e: unknown) => {
        this.actionError.set(e);
        this.saving.set(null);
      },
    });
  }

  protected statusLabel(item: LearningItem): string {
    return this.t(`path.${item.status}` as const);
  }
}
