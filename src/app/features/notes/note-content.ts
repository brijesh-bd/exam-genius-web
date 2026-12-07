import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NoteContentJson, NoteParagraphJson } from '../../core/api/notes.models';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { Markdown } from '../../shared/markdown';
import { Icon } from '../../shared/ui/icon';
import { OptionButton, OptionState } from '../../shared/ui/option-button';
import { LETTERS } from '../practice/practice-runner';
import { NoteFigureView } from './note-figure';
import { NoteFigure, SectionId, legacyFigures, nextTopics, notesLink, presentSections, scopeOf, toFigure } from './notes-logic';

export const SECTION_KEYS: Record<SectionId, I18nKey> = {
  overview: 'notes.sOverview',
  objectives: 'notes.sObjectives',
  explanation: 'notes.sExplanation',
  timeline: 'notes.sTimeline',
  concepts: 'notes.sConcepts',
  examples: 'notes.sExamples',
  figures: 'notes.sFigures',
  formulas: 'notes.sFormulas',
  derivations: 'notes.sDerivations',
  tips: 'notes.sTips',
  mistakes: 'notes.sMistakes',
  keyPoints: 'notes.sKeyPoints',
  keyFacts: 'notes.sKeyFacts',
  quickRevision: 'notes.sQuickRevision',
  mcqs: 'notes.sMcqs',
  practice: 'notes.sPractice',
  more: 'notes.sMore',
};

interface Paragraph {
  heading: string;
  body: string;
  level: number;
  figures: NoteFigure[];
}

/**
 * The body of a study note: every section in the Flutter reading order, with
 * an "On this page" list. AI text is shown as text only (Markdown subset).
 */
@Component({
  selector: 'app-note-content',
  imports: [RouterLink, Markdown, Icon, OptionButton, NoteFigureView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './note-content.html',
  styleUrl: './note-content.scss',
})
export class NoteContentView {
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly letters = LETTERS;
  protected readonly keys = SECTION_KEYS;

  readonly content = input.required<NoteContentJson>();
  /** Language the note was written in. */
  readonly lang = input<'en' | 'hi'>('en');
  readonly examId = input('');
  readonly subjectId = input('');

  protected readonly c = this.content;
  protected readonly sections = computed(() => presentSections(this.content()));
  protected readonly paragraphs = computed<Paragraph[]>(() =>
    (this.content().explanation ?? []).map((p: NoteParagraphJson) => ({
      heading: p.heading?.trim() ?? '',
      body: p.body ?? '',
      level: Math.min(3, Math.max(1, p.level ?? 1)),
      figures: (p.visuals ?? []).map(toFigure).filter((f): f is NoteFigure => f !== null),
    })),
  );
  protected readonly figures = computed(() => legacyFigures(this.content()));
  protected readonly next = computed(() => nextTopics(this.content()));

  /** MCQs whose answer is shown, and the option the student picked. */
  protected readonly picked = signal<Record<number, number>>({});
  protected readonly revealed = signal<Record<number, boolean>>({});
  protected readonly practiceShown = signal<Record<number, boolean>>({});

  protected pick(i: number, o: number): void {
    if (this.revealed()[i]) return;
    this.picked.update((p) => ({ ...p, [i]: o }));
  }

  protected reveal(i: number): void {
    this.revealed.update((r) => ({ ...r, [i]: true }));
  }

  protected togglePractice(i: number): void {
    this.practiceShown.update((r) => ({ ...r, [i]: !r[i] }));
  }

  protected mcqState(i: number, o: number, correct: number | undefined): OptionState {
    if (!this.revealed()[i]) return this.picked()[i] === o ? 'selected' : 'default';
    if (o === correct) return 'correct';
    return this.picked()[i] === o ? 'wrong' : 'default';
  }

  protected nextLink(id: string): { commands: string[]; queryParams: Record<string, string> } {
    return notesLink(this.examId(), id, scopeOf(id, this.subjectId()));
  }

  protected jump(e: Event, id: SectionId): void {
    e.preventDefault();
    const el = document.getElementById('sec-' + id);
    el?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    el?.focus({ preventScroll: true });
  }
}
