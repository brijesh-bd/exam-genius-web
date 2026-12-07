import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map, of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { AuthService } from '../../core/auth/auth.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { IconName } from '../../shared/ui/icon';
import { StateMessage } from '../../shared/ui/state-message';

/**
 * "Coming next" placeholder for Practice, Notes and Mock Tests.
 * Route data: titleKey, icon. Optional :topicId shows which topic was chosen.
 */
@Component({
  selector: 'app-coming-soon',
  imports: [RouterLink, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1>{{ t(titleKey()) }}</h1>
      @let topic = topicName();
      @if (topic) {
        <p class="topic" lang="en">{{ t('common.forTopic', { topic }) }}</p>
      }
      <ui-state variant="info" [icon]="icon()" [title]="t('common.comingNext')" [text]="t('common.comingNextText')">
        <a class="link-btn" routerLink="/">{{ t('common.goHome') }}</a>
      </ui-state>
    </div>
  `,
  styles: `
    h1 { margin: 0 0 var(--space-2); font-size: var(--fs-3xl); }
    .topic { margin: 0 0 var(--space-5); color: var(--color-text-muted); overflow-wrap: anywhere; }
    h1 + ui-state { margin-top: var(--space-5); }
    .link-btn {
      display: inline-flex; align-items: center; min-height: 44px; padding: 0 var(--space-5);
      font-weight: 600; color: var(--color-on-primary); text-decoration: none;
      background: var(--color-primary); border-radius: var(--radius-md);
    }
    .link-btn:hover { background: var(--color-primary-hover); }
  `,
})
export class ComingSoon {
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  /** From route data. */
  readonly titleKey = input<I18nKey>('common.comingNext');
  readonly icon = input<IconName>('sparkles');
  /** From the route param, if any. */
  readonly topicId = input<string>();

  private readonly topicKey = computed(() => {
    const id = this.topicId();
    const examId = this.auth.user()?.targetExamId;
    return id && examId ? { id, examId } : null;
  });
  private readonly topic = loader(this.topicKey, ({ id, examId }) =>
    id ? this.catalog.syllabus(examId).pipe(map((s) => s.subjects.flatMap((x) => x.topics).find((t) => t.id === id) ?? null)) : of(null),
  );
  /** Topic name when known; nothing while loading or on error (non-essential). */
  protected readonly topicName = computed(() => {
    const s = this.topic.state();
    return s.status === 'ok' ? (s.data?.name ?? null) : null;
  });
}
