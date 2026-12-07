import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { Topic } from '../../core/api/api.models';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { subjectIcon } from '../../shared/subject-icon';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';

/** Case- and accent-insensitive match on the topic name. */
export function filterTopics(topics: readonly Topic[], query: string): Topic[] {
  const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const q = norm(query.trim());
  return q ? topics.filter((t) => norm(t.name).includes(q)) : [...topics];
}

@Component({
  selector: 'app-subject-topics',
  imports: [RouterLink, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './subject-topics.html',
  styleUrl: './subject-topics.scss',
})
export class SubjectTopics {
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  /** Route param (component input binding). */
  readonly subjectId = input.required<string>();

  private readonly key = computed(() => {
    const examId = this.auth.user()?.targetExamId;
    return examId ? { examId, subjectId: this.subjectId() } : null;
  });

  protected readonly subject = loader(this.key, ({ examId, subjectId }) =>
    this.catalog.syllabus(examId).pipe(map((s) => s.subjects.find((x) => x.id === subjectId) ?? null)),
  );

  protected readonly query = signal('');
  protected readonly topics = computed(() => {
    const s = this.subject.state();
    return s.status === 'ok' && s.data ? filterTopics(s.data.topics, this.query()) : [];
  });
  protected readonly icon = computed(() => subjectIcon(this.subjectId()));
  protected readonly skeletons = [1, 2, 3, 4, 5, 6, 7, 8];

  protected onSearch(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value);
  }
}
