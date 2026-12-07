import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { combineLatest, map } from 'rxjs';
import { SyllabusNode } from '../../core/api/api.models';
import { CatalogService } from '../../core/api/catalog.service';
import { PracticeApi } from '../../core/api/practice.service';
import { LanguageService } from '../../core/i18n/language.service';
import { categoryName } from '../../shared/catalog-ui';
import { loader } from '../../shared/load';
import { filterByName, matches } from '../../shared/search';
import { subjectIcon } from '../../shared/subject-icon';
import { Leaf, isLeaf, leavesOf, visibleChapters } from '../../shared/syllabus-tree';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Icon } from '../../shared/ui/icon';
import { SearchBox } from '../../shared/ui/search-box';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { notesLink } from '../notes/notes-logic';
import { practiceLink } from '../practice/practice-link';

interface ChapterRow {
  node: SyllabusNode;
  leaves: Leaf[];
}

/**
 * /exams/:category/:examId — subjects (chips, ?subject=) and their chapters.
 * Same data as the Flutter app: GET /exams/:examId/syllabus, plus the concept
 * tree (GET /syllabus/:examId/:subjectId/tree) for subjects that have one.
 */
@Component({
  selector: 'app-exam-syllabus',
  imports: [RouterLink, Breadcrumbs, Icon, SearchBox, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './exam-syllabus.html',
  styleUrls: ['./catalog-pages.scss', './exam-syllabus.scss'],
})
export class ExamSyllabus {
  private readonly catalog = inject(CatalogService);
  private readonly practiceApi = inject(PracticeApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly practiceLink = practiceLink;
  protected readonly notesLink = notesLink;

  /** Route params + ?subject= query param. */
  readonly category = input.required<string>();
  readonly examId = input.required<string>();
  readonly subject = input<string>();

  private readonly key = computed(() => ({ category: this.category(), examId: this.examId() }));
  protected readonly data = loader(this.key, ({ category, examId }) =>
    combineLatest([this.catalog.categories(), this.catalog.syllabus(examId)]).pipe(
      map(([cats, syllabus]) => {
        const cat = cats.find((c) => c.id === category) ?? null;
        const exam = cat?.exams.find((e) => e.id === examId) ?? null;
        return cat && exam ? { cat, exam, subjects: syllabus.subjects } : null;
      }),
    ),
  );

  protected readonly subjects = computed(() => {
    const s = this.data.state();
    return s.status === 'ok' && s.data ? s.data.subjects : [];
  });
  /** ?subject= if valid, else the first subject. */
  protected readonly active = computed(() => {
    const list = this.subjects();
    return list.find((x) => x.id === this.subject()) ?? list[0] ?? null;
  });

  private readonly treeKey = computed(() => {
    const a = this.active();
    return a ? { examId: this.examId(), subjectId: a.id } : null;
  });
  protected readonly tree = loader(this.treeKey, ({ examId, subjectId }) => this.practiceApi.tree(examId, subjectId));

  protected readonly query = signal('');
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());

  constructor() {
    // A new subject starts with a fresh search and collapsed chapters.
    effect(() => {
      this.active();
      this.query.set('');
      this.expanded.set(new Set());
    });
  }

  /** Flat topics of the active subject (subjects without a concept tree). */
  protected readonly topics = computed(() => filterByName(this.active()?.topics ?? [], this.query()));

  /** Tree chapters, filtered by the search (title of chapter or any sub-topic, EN or HI). */
  protected readonly chapters = computed<ChapterRow[]>(() => {
    const s = this.tree.state();
    if (s.status !== 'ok' || !s.data) return [];
    const q = this.query();
    const names = (n: SyllabusNode) => [n.titleEn, n.titleHi ?? ''];
    return visibleChapters(s.data.nodes)
      .map((node) => {
        const all = leavesOf(node);
        if (!q || matches(names(node), q)) return { node, leaves: all };
        return { node, leaves: all.filter((l) => [l.node, ...l.trail].some((n) => matches(names(n), q))) };
      })
      .filter((r) => !q || r.leaves.length || matches(names(r.node), q));
  });

  protected readonly crumbs = computed<Crumb[]>(() => {
    const s = this.data.state();
    const d = s.status === 'ok' ? s.data : null;
    const items: Crumb[] = [{ label: this.t('nav.home'), link: '/' }];
    if (d) {
      items.push({ label: categoryName(d.cat, this.t), link: ['/exams', d.cat.id] });
      items.push({ label: d.exam.name, lang: 'en' });
    }
    return items;
  });

  protected readonly subjectIcon = subjectIcon;
  protected readonly isLeaf = isLeaf;

  protected isOpen(id: string): boolean {
    // While searching, matching chapters are shown open.
    return this.query().trim() !== '' || this.expanded().has(id);
  }

  protected toggle(id: string): void {
    const next = new Set(this.expanded());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.expanded.set(next);
  }

  protected titleLang(n: SyllabusNode): 'hi' | 'en' {
    return this.i18n.lang() === 'hi' && n.titleHi ? 'hi' : 'en';
  }

  protected trailText(l: Leaf): string {
    return l.trail.map((n) => this.i18n.title(n)).join(' › ');
  }
}
