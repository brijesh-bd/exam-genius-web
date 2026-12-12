import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { ContentApi } from '../../core/api/content.service';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Icon } from '../../shared/ui/icon';
import { LangChoice } from '../../shared/ui/lang-choice';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { ProUpsell, isProRequired } from '../../shared/pro/pro-upsell';
import { SaveToLibrary } from '../library/save-to-library';
import { NoteBody } from './note-body';
import { NavLink, NavTarget, ReaderNav } from './reader-nav';

export type ReaderKind = 'notes' | 'revision';

/**
 * Exam page (md+), right pane of the Notes / Quick Revision tabs: the
 * published notes or revision of the topic picked in the syllabus on the
 * left, without leaving the page. The full pages (/notes/…, /revision/…)
 * stay for phones, shared links and the Library.
 */
@Component({
  selector: 'app-content-reader',
  imports: [Icon, LangChoice, NoteBody, Skeleton, StateMessage, ProUpsell, SaveToLibrary, ReaderNav],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = load.state();
    <header class="head">
      <div class="head-top">
        <p class="eyebrow">{{ t(kind() === 'revision' ? 'revision.eyebrow' : 'notes.studyNotes') }}</p>
        <button type="button" class="close" [attr.aria-label]="t('common.close')" [title]="t('common.close')" (click)="closed.emit()">
          <ui-icon name="x" [size]="18" />
        </button>
      </div>
      <h2 class="title">{{ title() }}</h2>
      <div class="tools">
        <ui-lang-choice [label]="t('studio.language')" [value]="lang()" (valueChange)="chosenLang.set($event)" />
        @if (kind() === 'notes' && s.status === 'ok' && s.data) {
          <app-save-to-library kind="notes" [refId]="examId() + ':' + itemId()" [title]="title()"
                               [examId]="examId()" [nodeId]="itemId()" />
        }
      </div>
    </header>

    @if (s.status === 'loading') {
      <div class="stack" aria-busy="true" [attr.aria-label]="t('common.loading')">
        @for (k of [1, 2, 3, 4]; track k) {
          <ui-skeleton height="18px" />
        }
        <ui-skeleton height="160px" radius="var(--radius-lg)" />
      </div>
    } @else if (s.status === 'error' && proRequired(s.error)) {
      <app-pro-upsell />
    } @else if (s.status === 'error') {
      <ui-state variant="error" icon="alert" [title]="t('common.loadError')" [text]="i18n.apiError(s.error)"
                [retryLabel]="t('common.retry')" (retry)="load.reload()" />
    } @else if (s.data) {
      <app-note-body [text]="s.data.markdown" [lang]="s.data.lang" [fallback]="!!s.data.fallbackLang" [card]="false" [headingBase]="2" />
    } @else {
      <div class="soon" aria-live="polite">
        <ui-icon name="clock" [size]="28" />
        <strong>{{ t('content.comingSoon') }}</strong>
        <span>{{ t('content.comingSoonText') }}</span>
      </div>
    }

    @if (s.status !== 'loading' && (prev() || next())) {
      <!-- One bar per topic, so "reached the end" is seen again for the next topic. -->
      @for (id of [itemId()]; track id) {
        <app-reader-nav [prev]="prev()" [next]="next()" [practice]="practice()" [merge]="true"
                        [read]="kind() === 'notes' && s.status === 'ok' && s.data ? read() : null"
                        (readChange)="readChange.emit($event)" (nextClicked)="finished()" (reachedEnd)="finished()" />
      }
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: var(--space-4); }
    .head { display: flex; flex-direction: column; gap: var(--space-2); padding-bottom: var(--space-4); border-bottom: 1px solid var(--color-border); }
    .head-top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); }
    .eyebrow { margin: 0; font-size: var(--fs-xs); font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-primary); }
    .title { margin: 0; font-size: var(--fs-2xl); overflow-wrap: anywhere; }
    .close {
      display: grid; place-items: center; flex-shrink: 0; width: 40px; height: 40px;
      color: var(--color-text-muted); cursor: pointer;
      background: transparent; border: 1px solid var(--color-border); border-radius: var(--radius-full);
    }
    .close:hover { color: var(--color-text); background: var(--color-bg); }
    .tools { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--space-3); margin-top: var(--space-2); }
    .close:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
    .stack { display: flex; flex-direction: column; gap: var(--space-3); }
    .soon {
      display: flex; flex-direction: column; align-items: center; gap: var(--space-2);
      padding: var(--space-10, 2.5rem) var(--space-4); text-align: center; color: var(--color-text-muted);
    }
    .soon strong { color: var(--color-text); font-size: var(--fs-lg); }
  `,
})
export class ContentReader {
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  /** 403 PRO_REQUIRED: the upgrade card instead of an error. */
  protected readonly proRequired = isProRequired;
  private readonly content = inject(ContentApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly kind = input.required<ReaderKind>();
  readonly examId = input.required<string>();
  /** Notes: the syllabus node / topic id. Revision: the chapter topic id. */
  readonly itemId = input.required<string>();
  /** Title from the syllabus, used until (or when) the content has none. */
  readonly titleHint = input<string>('');
  /** Previous / Next in the syllabus order (null = first / last). */
  readonly prev = input<NavTarget | null>(null);
  readonly next = input<NavTarget | null>(null);
  /** "Practice this chapter" at a chapter's last topic. */
  readonly practice = input<NavLink | null>(null);
  /** This topic is marked read (notes). */
  readonly read = input(false);
  readonly closed = output<void>();
  /** "Mark as read" toggled. */
  readonly readChange = output<boolean>();
  /** Notes read to the end (bottom bar seen, or Next used): mark read. */
  readonly done = output<void>();

  /** Language picked here (overrides the student's question language). */
  protected readonly chosenLang = signal<'en' | 'hi' | null>(null);
  protected readonly lang = computed<'en' | 'hi'>(() => {
    const l = this.chosenLang() ?? this.i18n.practiceLanguage();
    return l === 'hi' ? 'hi' : 'en';
  });

  private readonly key = computed(() => ({ kind: this.kind(), examId: this.examId(), itemId: this.itemId(), lang: this.lang() }));
  protected readonly load = loader(this.key, (k) =>
    k.kind === 'revision' ? this.content.revision(k.examId, k.itemId, k.lang) : this.content.notes(k.examId, k.itemId, k.lang),
  );

  protected readonly title = computed(() => {
    const s = this.load.state();
    return (s.status === 'ok' && s.data?.title) || this.titleHint() || this.t(this.kind() === 'revision' ? 'revision.title' : 'notes.studyNotes');
  });

  /** Only real notes count as read (not a "coming soon" or Pro card). */
  protected finished(): void {
    const s = this.load.state();
    if (this.kind() === 'notes' && s.status === 'ok' && s.data) this.done.emit();
  }

  constructor() {
    // A new topic starts at its top (the pane scrolls on its own).
    effect(() => {
      this.itemId();
      this.host.nativeElement.closest('.reader-pane')?.scrollTo({ top: 0 });
    });
  }
}
