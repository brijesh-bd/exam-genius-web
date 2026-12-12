import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { ContentApi } from '../../core/api/content.service';
import { RevisionApi, RevisionFlags } from '../../core/api/revision.service';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { ProUpsell, isProRequired } from '../../shared/pro/pro-upsell';
import { NextStep } from '../catalog/next-step';
import { NoteBody } from '../notes/note-body';

/**
 * /revision/:examId/:itemId[?name=…] — one chapter's published quick revision
 * (GET /content/revision). Not published yet → "coming soon". The student can
 * still mark it revised (revision progress).
 */
@Component({
  selector: 'app-revision-reader',
  imports: [RouterLink, NextStep, NoteBody, Breadcrumbs, Button, Icon, Skeleton, StateMessage, ProUpsell],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './revision-reader.html',
  styleUrl: './revision-reader.scss',
})
export class RevisionReaderPage {
  private readonly api = inject(RevisionApi);
  private readonly content = inject(ContentApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  /** 403 PRO_REQUIRED: the upgrade card instead of an error. */
  protected readonly proRequired = isProRequired;

  readonly examId = input.required<string>();
  readonly itemId = input.required<string>();
  /** Query param: the chapter name, shown before the copy is loaded. */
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
  protected readonly load = loader(this.key, (k) => this.content.revision(k.examId, k.itemId, k.lang));
  /** Existing revision progress (revised flag), when the server has it. */
  private readonly progress = loader(this.key, (k) => this.api.content(k.examId, k.itemId, k.lang).pipe(catchError(() => of(null))));

  protected readonly revised = signal(false);
  protected readonly saving = signal<keyof RevisionFlags | null>(null);
  protected readonly flagError = signal<unknown>(null);

  protected readonly title = computed(() => {
    const s = this.load.state();
    return (s.status === 'ok' && s.data?.title) || this.name() || this.t('revision.title');
  });

  protected readonly crumbs = computed<Crumb[]>(() => [
    { label: this.t('revision.title'), link: '/revision', queryParams: { exam: this.examId() } },
    { label: this.title(), lang: 'en' },
  ]);

  constructor() {
    effect(() => {
      const p = this.progress.state();
      untracked(() => this.revised.set(p.status === 'ok' && !!p.data?.revised));
    });
  }

  protected toggleRevised(): void {
    if (this.saving()) return;
    const value = !this.revised();
    this.saving.set('revised');
    this.flagError.set(null);
    this.api.progress(this.examId(), this.itemId(), this.lang(), { revised: value }).subscribe({
      next: (p) => {
        this.revised.set(!!p.revised);
        this.saving.set(null);
      },
      error: (e: unknown) => {
        this.flagError.set(e);
        this.saving.set(null);
      },
    });
  }

  protected date(iso: string): string {
    return new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(new Date(iso));
  }

  protected print(): void {
    globalThis.print?.();
  }
}
