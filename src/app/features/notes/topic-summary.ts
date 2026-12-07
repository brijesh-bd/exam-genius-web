import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { PracticeLanguage } from '../../core/api/api.models';
import { TopicSummary } from '../../core/api/notes.models';
import { NotesApi } from '../../core/api/notes.service';
import { LanguageService } from '../../core/i18n/language.service';
import { I18nKey } from '../../core/i18n/i18n';
import { loader } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Skeleton } from '../../shared/ui/skeleton';

interface SummaryBlock {
  title: I18nKey;
  items: string[];
}

/** The lists of a topic summary that have content, as plain lines. */
export function summaryBlocks(s: TopicSummary | null | undefined): SummaryBlock[] {
  const clean = (v: (string | undefined)[] | undefined) => (v ?? []).map((x) => (typeof x === 'string' ? x.trim() : '')).filter(Boolean);
  const blocks: SummaryBlock[] = [
    { title: 'notes.sumConcepts', items: clean(s?.keyConcepts) },
    { title: 'notes.sumDefinitions', items: clean((s?.definitions ?? []).map((d) => (d?.term && d.definition ? `${d.term}: ${d.definition}` : ''))) },
    { title: 'notes.sumFormulas', items: clean((s?.formulas ?? []).map((f) => (f?.name ? `${f.name}: ${f.expression ?? ''}` : f?.expression))) },
    { title: 'notes.sumPrinciples', items: clean(s?.principles) },
    { title: 'notes.sumExamFocus', items: clean(s?.examFocus) },
  ];
  return blocks.filter((b) => b.items.length);
}

/**
 * A short overview of the topic (what it covers, key ideas, exam focus),
 * shown before full notes are written. Cached on the server, so it is cheap.
 */
@Component({
  selector: 'app-topic-summary',
  imports: [Button, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel" aria-labelledby="sum-title" [attr.aria-busy]="s().status === 'loading'">
      <p class="eyebrow" id="sum-title">{{ t('notes.sumTitle') }}</p>
      @let st = s();
      @if (st.status === 'loading') {
        @for (k of [1, 2, 3]; track k) {
          <ui-skeleton height="14px" />
        }
      } @else if (st.status === 'error') {
        <p class="muted">{{ t('notes.sumUnavailable') }}</p>
        <ui-button variant="ghost" size="sm" (click)="load.reload()">{{ t('common.retry') }}</ui-button>
      } @else {
        <div [lang]="lang()">
          @if (st.data.covers) {
            <p>{{ st.data.covers }}</p>
          }
          @for (b of blocks(); track b.title) {
            <h3>{{ t(b.title) }}</h3>
            <ul>
              @for (x of b.items; track $index) {
                <li>{{ x }}</li>
              }
            </ul>
          }
        </div>
      }
    </section>
  `,
  styles: `
    .panel {
      display: flex; flex-direction: column; gap: var(--space-2);
      padding: var(--space-5); background: var(--color-surface);
      border: 1px solid var(--color-border); border-radius: var(--radius-lg);
    }
    .eyebrow { margin: 0; font-size: var(--fs-xs); font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--color-primary); }
    p { margin: 0 0 var(--space-2); }
    .muted { color: var(--color-text-muted); }
    h3 { margin: var(--space-3) 0 var(--space-1); font-size: var(--fs-sm); }
    ul { margin: 0; padding-left: var(--space-5); }
    li + li { margin-top: var(--space-1); }
  `,
})
export class TopicSummaryPanel {
  private readonly api = inject(NotesApi);
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly examId = input.required<string>();
  readonly targetId = input.required<string>();
  readonly scope = input<'topic' | 'node'>('topic');
  readonly lang = input.required<PracticeLanguage>();

  private readonly key = computed(() => ({ examId: this.examId(), id: this.targetId(), scope: this.scope(), language: this.lang() }));
  protected readonly load = loader(this.key, (k) =>
    this.api.topicSummary({ examId: k.examId, ...(k.scope === 'node' ? { nodeId: k.id } : { topicId: k.id }), language: k.language }),
  );
  protected readonly s = this.load.state;
  protected readonly blocks = computed(() => {
    const st = this.s();
    return st.status === 'ok' ? summaryBlocks(st.data) : [];
  });
}
