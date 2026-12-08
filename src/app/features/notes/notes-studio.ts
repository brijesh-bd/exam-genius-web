import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { ExamCategory, SyllabusNode } from '../../core/api/api.models';
import { CatalogService } from '../../core/api/catalog.service';
import { PracticeApi } from '../../core/api/practice.service';
import { AuthService } from '../../core/auth/auth.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { categoryName } from '../../shared/catalog-ui';
import { loader } from '../../shared/load';
import { findPath, isLeaf, visibleChapters } from '../../shared/syllabus-tree';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { NOTE_VARIANTS, NoteVariant, notesLink } from './notes-logic';
import { TopicSummaryPanel } from './topic-summary';

/** The one topic the notes are for: a final-level tree node, or a flat topic. */
interface Pick {
  id: string;
  scope: 'node' | 'topic';
}

/**
 * /notes — AI Study Notes on one progressive screen, as in the Flutter app
 * (NotesStudioScreen): category → exam → subject → syllabus (one final-level
 * subtopic) → language → style → topic overview → Generate complete notes.
 * Generating opens the topic's notes page, which streams the notes.
 */
@Component({
  selector: 'app-notes-studio',
  imports: [NgTemplateOutlet, RouterLink, Button, Icon, Skeleton, StateMessage, TopicSummaryPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notes-studio.html',
  styleUrl: './notes-studio.scss',
})
export class NotesStudioPage {
  private readonly catalog = inject(CatalogService);
  private readonly practiceApi = inject(PracticeApi);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly variants = NOTE_VARIANTS;
  protected readonly isLeaf = isLeaf;

  /** undefined while loading, null on error. */
  protected readonly cats = toSignal(this.catalog.categories().pipe(catchError(() => of(null))), { initialValue: undefined });

  private readonly chosenCategory = signal<string | null>(null);
  private readonly chosenExam = signal<string | null>(null);
  private readonly chosenSubject = signal<string | null>(null);
  protected readonly picked = signal<Pick | null>(null);
  protected readonly lang = signal<'en' | 'hi'>(this.i18n.practiceLanguage());
  protected readonly variant = signal<NoteVariant>('standard');
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());

  /** Nothing chosen yet: start from the student's exam (as the app does). */
  protected readonly examId = computed(() => this.chosenExam() ?? this.auth.user()?.targetExamId ?? null);

  /** Chosen category, or the one containing the exam, or the first. */
  protected readonly category = computed<ExamCategory | null>(() => {
    const cats = this.cats() ?? [];
    const exam = this.examId();
    return (
      cats.find((c) => c.id === this.chosenCategory()) ??
      cats.find((c) => c.exams.some((e) => e.id === exam)) ??
      cats[0] ??
      null
    );
  });
  protected readonly exam = computed(() => this.category()?.exams.find((e) => e.id === this.examId()) ?? null);

  private readonly syllabusKey = computed(() => this.exam()?.id ?? null);
  protected readonly syllabus = loader(this.syllabusKey, (id) => this.catalog.syllabus(id));
  protected readonly subject = computed(() => {
    const s = this.syllabus.state();
    return s.status === 'ok' ? (s.data.subjects.find((x) => x.id === this.chosenSubject()) ?? null) : null;
  });

  private readonly treeKey = computed(() => {
    const e = this.exam();
    const s = this.subject();
    return e && s ? { examId: e.id, subjectId: s.id } : null;
  });
  protected readonly tree = loader(this.treeKey, (k) => this.practiceApi.tree(k.examId, k.subjectId));
  protected readonly chapters = computed(() => {
    const s = this.tree.state();
    return s.status === 'ok' && s.data ? visibleChapters(s.data.nodes) : [];
  });

  /** The picked subtopic with its path (chapter › … › subtopic). */
  protected readonly pickedInfo = computed(() => {
    const p = this.picked();
    if (!p) return null;
    if (p.scope === 'topic') {
      const topic = this.subject()?.topics.find((x) => x.id === p.id);
      return { title: topic?.name ?? p.id, trail: '' };
    }
    const path = findPath(this.chapters(), p.id) ?? [];
    const leaf = path.at(-1);
    return {
      title: leaf ? this.i18n.title(leaf) : p.id,
      trail: path
        .slice(0, -1)
        .map((n) => this.i18n.title(n))
        .join(' › '),
    };
  });

  protected categoryLabel(c: ExamCategory): string {
    return categoryName(c, this.t);
  }

  protected variantLabel(v: NoteVariant): I18nKey {
    return `studio.style.${v}` as I18nKey;
  }

  protected selectCategory(id: string): void {
    if (id === this.category()?.id) return;
    this.chosenCategory.set(id);
    this.chosenExam.set(this.cats()?.find((c) => c.id === id)?.exams[0]?.id ?? null);
    this.resetSubject();
  }

  protected selectExam(id: string): void {
    if (id === this.examId()) return;
    this.chosenExam.set(id);
    this.resetSubject();
  }

  protected selectSubject(id: string): void {
    if (id === this.chosenSubject()) return;
    this.chosenSubject.set(id);
    this.picked.set(null);
    this.expanded.set(new Set());
  }

  protected pick(id: string, scope: 'node' | 'topic'): void {
    const p = this.picked();
    this.picked.set(p?.id === id ? null : { id, scope });
  }

  protected isOpen(id: string): boolean {
    return this.expanded().has(id);
  }

  protected toggle(id: string): void {
    const next = new Set(this.expanded());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.expanded.set(next);
  }

  protected kids(n: SyllabusNode): SyllabusNode[] {
    return (n.children ?? []).filter((c) => !c.retired);
  }

  protected titleLang(n: SyllabusNode): 'hi' | 'en' {
    return this.i18n.lang() === 'hi' && n.titleHi ? 'hi' : 'en';
  }

  protected generate(): void {
    const e = this.exam();
    const p = this.picked();
    if (!e || !p) return;
    const link = notesLink(e.id, p.id, { scope: p.scope, subjectId: this.subject()?.id });
    const queryParams: Record<string, string> = { ...link.queryParams, lang: this.lang(), auto: '1' };
    if (this.variant() !== 'standard') queryParams['variant'] = this.variant();
    void this.router.navigate(link.commands, { queryParams });
  }

  private resetSubject(): void {
    this.chosenSubject.set(null);
    this.picked.set(null);
    this.expanded.set(new Set());
  }
}
