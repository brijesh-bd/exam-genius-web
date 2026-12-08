import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { interval, map } from 'rxjs';
import { LanguageService } from '../../core/i18n/language.service';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { OptionButton } from '../../shared/ui/option-button';
import { ReportQuestion } from '../mock-test/report-question';
import { QuestionVisualView } from './question-visual';
import { PracticeState, PracticeStore, PracticeTarget, answeredCount, elapsedSeconds, formatDuration } from './practice-store';

export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

/** Answering screen: one question at a time, Previous / Next, question navigator, Submit. */
@Component({
  selector: 'app-practice-runner',
  imports: [Button, Icon, OptionButton, QuestionVisualView, ReportQuestion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './practice-runner.html',
  styleUrl: './practice-runner.scss',
})
export class PracticeRunner {
  private readonly store = inject(PracticeStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly letters = LETTERS;

  readonly target = input.required<PracticeTarget>();
  readonly state = input.required<PracticeState>();
  readonly title = input('');
  readonly titleLang = input<'en' | 'hi'>('en');

  protected readonly confirming = signal(false);

  protected readonly questions = computed(() => this.state().session?.questions ?? []);
  protected readonly index = computed(() => this.state().current);
  protected readonly question = computed(() => this.questions()[this.index()] ?? null);
  /** Wrong question? Students report it; it is hidden from every new set at once. */
  protected readonly sessionId = computed(() => this.state().session?.sessionId ?? null);
  protected readonly selected = computed(() => {
    const q = this.question();
    return q ? (this.state().answers[q.id] ?? null) : null;
  });
  protected readonly answered = computed(() => answeredCount(this.state()));
  protected readonly unanswered = computed(() => this.questions().length - this.answered());
  protected readonly submitting = computed(() => this.state().phase === 'submitting');
  protected readonly submitError = computed(() => (this.state().error ? this.i18n.apiError(this.state().error) : null));
  /** Text language of the set (as requested from the API). */
  protected readonly setLang = computed(() => this.state().language);

  private readonly now = toSignal(interval(1000).pipe(map(() => Date.now())), { initialValue: Date.now() });
  protected readonly elapsed = computed(() => formatDuration(elapsedSeconds(this.state().answeringStartedAt, this.now())));

  protected choose(option: number): void {
    const q = this.question();
    if (!q || this.submitting()) return;
    this.store.answer(this.target(), q.id, option);
  }

  protected clear(): void {
    const q = this.question();
    if (q) this.store.clearAnswer(this.target(), q.id);
  }

  protected go(i: number): void {
    this.confirming.set(false);
    this.store.goTo(this.target(), i);
    // Move focus to the question so keyboard / screen-reader users start there.
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('.q-text')?.focus());
  }

  protected askSubmit(): void {
    this.confirming.set(true);
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('.confirm')?.focus());
  }

  protected submit(): void {
    this.confirming.set(false);
    this.store.submit(this.target());
  }

  /** Arrow keys move the selection within the radio group. */
  protected onOptionsKey(e: KeyboardEvent): void {
    const q = this.question();
    if (!q) return;
    const n = q.options.length;
    const cur = this.selected() ?? -1;
    let next: number | null = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (cur + 1) % n;
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (cur - 1 + n) % n;
    if (next === null) return;
    e.preventDefault();
    this.choose(next);
    queueMicrotask(() =>
      this.host.nativeElement.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus(),
    );
  }

  protected isAnswered(id: string): boolean {
    return this.state().answers[id] !== undefined;
  }
}
