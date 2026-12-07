import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PracticeLanguage } from '../../core/api/api.models';
import { LibraryApi } from '../../core/api/library.service';
import { LanguageService } from '../../core/i18n/language.service';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { PracticeResultView } from '../practice/practice-result';
import { PracticeRunner } from '../practice/practice-runner';
import { PracticeStore, PracticeTarget } from '../practice/practice-store';

/**
 * /library/practice/:setId[?lang=…&category=…] — Practice Again: a new
 * attempt with the set's original questions (POST /library/sets/:id/start),
 * answered in the usual practice runner. Its submit becomes the set's next
 * attempt. An attempt in progress survives leaving and reloading.
 */
@Component({
  selector: 'app-library-practice',
  imports: [RouterLink, Breadcrumbs, Skeleton, StateMessage, PracticeRunner, PracticeResultView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <ui-breadcrumbs [label]="t('crumb.label')" [items]="crumbs()" />
      @let st = state();
      @if (error()) {
        <ui-state variant="error" icon="alert" [title]="t('common.loadError')" [text]="error()!"
                  [retryLabel]="t('common.retry')" (retry)="begin()">
          <a class="link-btn" [routerLink]="back()">{{ t('library.backLibrary') }}</a>
        </ui-state>
      } @else if (st.phase === 'result') {
        <app-practice-result [state]="st" [title]="title()" titleLang="en" (again)="begin()" />
      } @else if (st.session && (st.phase === 'answering' || st.phase === 'submitting')) {
        <app-practice-runner [target]="target()" [state]="st" [title]="title()" titleLang="en" />
      } @else {
        <div class="stack" aria-busy="true" [attr.aria-label]="t('library.starting')">
          <p class="muted">{{ t('library.starting') }}</p>
          <ui-skeleton height="200px" radius="var(--radius-lg)" />
        </div>
      }
    </div>
  `,
  styles: `
    .stack { display: flex; flex-direction: column; gap: var(--space-3); }
    .muted { margin: 0; }
    .link-btn { display: inline-flex; align-items: center; min-height: 44px; padding: 0 var(--space-4); font-weight: 600; color: var(--color-primary); }
  `,
})
export class LibraryPracticePage {
  private readonly api = inject(LibraryApi);
  private readonly store = inject(PracticeStore);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly setId = input.required<string>();
  readonly lang = input<string>();
  readonly category = input<string>();

  private readonly navState = this.router.getCurrentNavigation()?.extras.state as { title?: string; fresh?: boolean } | undefined;
  private readonly navTitle = this.navState?.title ?? '';
  /** Opened from a Library card: always a new attempt (not the last one's result). */
  private fresh = this.navState?.fresh === true;

  protected readonly language = computed<PracticeLanguage>(() => (this.lang() === 'hi' ? 'hi' : 'en'));
  protected readonly target = computed<PracticeTarget>(() => ({ examId: 'library', scope: 'set', id: this.setId() }));
  protected readonly state = computed(() => this.store.state(this.target(), this.language())());
  protected readonly title = computed(() => this.navTitle || this.state().session?.examName || this.t('library.again'));
  protected readonly error = signal<string | null>(null);
  protected readonly back = computed(() => (this.category() ? ['/library', this.category()!] : ['/library']));

  protected readonly crumbs = computed<Crumb[]>(() => [
    { label: this.t('nav.home'), link: '/' },
    { label: this.t('nav.library'), link: '/library' },
    { label: this.t('library.again') },
  ]);

  constructor() {
    // No attempt in progress for this set: start one.
    effect(() => {
      const st = this.state();
      untracked(() => {
        if (this.fresh) {
          this.fresh = false;
          if (st.phase !== 'setup') {
            this.store.reset(this.target(), this.language());
            return; // the reset re-runs this effect in 'setup'
          }
        }
        if (st.phase === 'setup' && !this.error() && !this.busy) this.begin();
      });
    });
  }

  private busy = false;

  protected begin(): void {
    if (this.busy) return;
    this.busy = true;
    this.error.set(null);
    this.api.start(this.setId()).subscribe({
      next: (session) => {
        this.busy = false;
        this.store.open(this.target(), this.language(), session);
      },
      error: (e: unknown) => {
        this.busy = false;
        this.error.set(this.i18n.apiError(e));
      },
    });
  }
}
