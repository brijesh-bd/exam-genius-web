import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { AvailabilityMap } from '../../core/api/content.models';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SyllabusNode } from '../../core/api/api.models';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { filterByName, matches } from '../../shared/search';
import { Leaf, isLeaf, leavesOf, visibleChapters } from '../../shared/syllabus-tree';
import { Icon, IconName } from '../../shared/ui/icon';
import { SearchBox } from '../../shared/ui/search-box';
import { StateMessage } from '../../shared/ui/state-message';
import { ExamTab, Link, StudyUnit, TabContext, UnitStatus, actionFor, comingSoon, isImportant, perChapter, statusFor } from './exam-home-logic';

interface ChapterRow {
  node: SyllabusNode;
  leaves: Leaf[];
}

interface Action {
  link: Link | null;
  status: UnitStatus | null;
  soon: boolean;
  /** Inline reading: the link only sets ?read= on this page (merged). */
  merge: boolean;
  /** Id shown in the reader pane when this button is used (inline reading only). */
  readId: string | null;
}

const BUTTON: Record<ExamTab, { label: I18nKey; aria: I18nKey; icon: IconName }> = {
  notes: { label: 'examHome.readNotes', aria: 'examHome.readNotesFor', icon: 'fileText' },
  revision: { label: 'examHome.doRevision', aria: 'examHome.doRevisionFor', icon: 'refresh' },
  practice: { label: 'examHome.doPractice', aria: 'examHome.doPracticeFor', icon: 'pencil' },
  mock: { label: 'examHome.takeTest', aria: 'examHome.takeTestFor', icon: 'clipboard' },
  full: { label: 'examHome.takeTest', aria: 'examHome.takeTestFor', icon: 'clipboard' },
};

/**
 * One subject's syllabus (chapters → sub-topics, with search), shared by the
 * four tabs of the exam page. Only the row button and the status change per
 * tab: notes / practice act on final sub-topics, revision / tests on chapters.
 */
@Component({
  selector: 'app-syllabus-browser',
  imports: [NgTemplateOutlet, RouterLink, Icon, SearchBox, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './syllabus-browser.html',
  styleUrl: './syllabus-browser.scss',
})
export class SyllabusBrowser {
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);

  readonly tab = input.required<ExamTab>();
  /** Concept tree chapters, or null for a subject without a tree (flat topics). */
  readonly nodes = input<readonly SyllabusNode[] | null>(null);
  readonly topics = input<readonly { id: string; name: string }[]>([]);
  readonly ctx = input.required<TabContext>();
  /** Published content per node (GET /content/availability); null = unknown. */
  readonly availability = input<AvailabilityMap | null>(null);
  /** Chapter shown open (from the URL). */
  readonly open = input<string | null>(null);
  readonly openChange = output<string | null>();
  /**
   * Notes / Quick Revision on md+: the button opens the content in the
   * reader pane beside this list (?read=) instead of going to another page.
   */
  readonly inline = input(false);
  /** Id open in the reader pane (its button is highlighted). */
  readonly reading = input<string | null>(null);

  protected readonly query = signal('');
  protected readonly button = computed(() => BUTTON[this.tab()]);
  protected readonly chapterLevel = computed(() => perChapter(this.tab()));
  protected readonly isLeaf = isLeaf;
  protected readonly isImportant = isImportant;

  constructor() {
    // A new subject starts with a fresh search.
    effect(() => {
      this.ctx().subjectId;
      this.query.set('');
    });
  }

  protected readonly flat = computed(() => filterByName([...this.topics()], this.query()));

  protected readonly chapters = computed<ChapterRow[]>(() => {
    const nodes = this.nodes();
    if (!nodes) return [];
    const q = this.query();
    const names = (n: SyllabusNode) => [n.titleEn, n.titleHi ?? ''];
    return visibleChapters(nodes)
      .map((node) => {
        const all = leavesOf(node);
        if (!q || matches(names(node), q)) return { node, leaves: all };
        return { node, leaves: all.filter((l) => [l.node, ...l.trail].some((n) => matches(names(n), q))) };
      })
      .filter((r) => !q || r.leaves.length || matches(names(r.node), q));
  });

  protected readonly resultCount = computed(() => (this.nodes() ? this.chapters().length : this.flat().length));

  protected act(id: string, scope: StudyUnit['scope'], node: SyllabusNode | null = null): Action {
    const u: StudyUnit = { id, scope, testCount: node?.testDefaults?.count };
    const link = actionFor(this.tab(), u, this.ctx());
    const base = {
      status: statusFor(this.tab(), u, this.ctx().status, this.t),
      soon: comingSoon(this.tab(), u, this.ctx(), this.availability()),
    };
    // Notes: ['/notes', examId, id]; revision: ['/revision', examId, chapterTopic].
    const readId = this.inline() && link && (this.tab() === 'notes' || this.tab() === 'revision') ? (link.commands[2] ?? null) : null;
    if (readId) return { ...base, link: { commands: [], queryParams: { read: readId } }, merge: true, readId };
    return { ...base, link, merge: false, readId: null };
  }

  protected isOpen(id: string): boolean {
    return this.query().trim() !== '' || this.open() === id;
  }

  protected toggle(id: string): void {
    this.openChange.emit(this.open() === id ? null : id);
  }

  protected titleLang(n: SyllabusNode): 'hi' | 'en' {
    return this.i18n.lang() === 'hi' && n.titleHi ? 'hi' : 'en';
  }

  /** The chapter-level node this leaf sits under (itself when it is one). */
  protected unitOf(l: Leaf): SyllabusNode {
    return l.trail[0] ?? l.node;
  }

  protected trailText(l: Leaf): string {
    return l.trail.map((n) => this.i18n.title(n)).join(' › ');
  }
}
