import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { LibrarySet, SetAttempt } from '../../core/api/library.models';
import { LibraryApi } from '../../core/api/library.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { Load, toLoad } from '../../shared/load';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { isMockSet, scoreText } from './library-logic';

/** One saved set: details, last score, and Review / Practice again / History / Delete. */
@Component({
  selector: 'app-library-set-card',
  imports: [Button, Icon, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './library-set-card.html',
  styleUrl: './library-set-card.scss',
})
export class LibrarySetCard {
  private readonly api = inject(LibraryApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly set = input.required<LibrarySet>();
  readonly title = input('');
  readonly starting = input(false);
  readonly review = output<void>();
  readonly again = output<void>();
  readonly remove = output<void>();
  /** A result id from the history list. */
  readonly openAttempt = output<string>();

  protected readonly confirming = signal(false);
  protected readonly historyOpen = signal(false);
  protected readonly history = signal<Load<SetAttempt[]> | null>(null);

  protected readonly mock = computed(() => isMockSet(this.set()));
  protected readonly attempts = computed(() => this.set().stats?.attempts ?? 0);
  protected readonly scoreLine = computed(() => {
    const st = this.set().stats;
    if (!this.attempts() || !st) return null;
    return this.t('library.score', {
      s: scoreText(st.latestScore),
      m: scoreText(st.latestMaxScore),
      a: this.i18n.number(this.attempts()),
    });
  });
  protected readonly topics = computed(() => this.set().topics.slice(0, 4));
  protected readonly moreTopics = computed(() => Math.max(0, this.set().topics.length - 4));

  protected date(iso?: string): string {
    if (!iso) return '';
    return new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(new Date(iso));
  }

  protected dateTime(iso?: string): string {
    if (!iso) return '';
    return new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  }

  protected diffKey(d: string): I18nKey {
    return (['easy', 'medium', 'hard'].includes(d) ? `library.diff.${d}` : 'library.diff.medium') as I18nKey;
  }

  protected toggleHistory(): void {
    const open = !this.historyOpen();
    this.historyOpen.set(open);
    if (open) this.loadHistory();
  }

  protected loadHistory(): void {
    toLoad(this.api.attempts(this.set().id)).subscribe((s) => this.history.set(s));
  }

  protected attemptLine(a: SetAttempt): string {
    return this.t('library.historyLine', {
      s: scoreText(a.score),
      m: scoreText(a.maxScore),
      p: this.i18n.number(a.accuracy ?? 0, { style: 'percent', maximumFractionDigits: 0 }),
    });
  }
}
