import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { Params, Router, RouterLink } from '@angular/router';
import { SyllabusNode, Topic } from '../../core/api/api.models';
import { ExamPattern } from '../../core/api/mock.models';
import { PracticeApi } from '../../core/api/practice.service';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { ProUpsell } from '../../shared/pro/pro-upsell';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { LangChoice } from '../../shared/ui/lang-choice';
import { Skeleton } from '../../shared/ui/skeleton';
import { defaultMinutes } from '../mock-test/mock-logic';
import { PlanStore } from '../plans/plan-store';
import { DEFAULT_SET_SIZE, PRACTICE_LEVELS, PracticeLevel, PracticeStore, PracticeTarget } from '../practice/practice-store';
import {
  DEFAULT_TEST_COUNT,
  PRACTICE_COUNTS,
  StudyUnit,
  TEST_COUNTS,
  TabContext,
  actionFor,
  chapterTopic,
  testMarking,
  testMinutes,
} from './exam-home-logic';

import { Place, panelLink } from './exam-links';

/** The syllabus row picked on the left. */
export interface PanelUnit extends StudyUnit {
  /** Tree node, or null for a flat topic. */
  node: SyllabusNode | null;
  topic: Topic | null;
  /** Needs Pro for this student. */
  locked: boolean;
}

const LEVEL_LABEL: Record<PracticeLevel, I18nKey> = {
  mixed: 'practicePanel.levelMixed',
  easy: 'practicePanel.levelEasy',
  medium: 'practicePanel.levelMedium',
  hard: 'practicePanel.levelHard',
};

/**
 * Exam page (md+), right pane of the Practice / Mock Test tabs: what the picked
 * topic's set or chapter's test looks like, its options and the Start button.
 * Start runs the set / test in this same panel. Free plan: the upgrade card.
 */
@Component({
  selector: 'app-practice-panel',
  imports: [RouterLink, Button, Icon, LangChoice, Skeleton, ProUpsell],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './practice-panel.html',
  styleUrl: './practice-panel.scss',
})
export class PracticePanel {
  private readonly api = inject(PracticeApi);
  private readonly plan = inject(PlanStore);
  private readonly store = inject(PracticeStore);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly levelLabel = LEVEL_LABEL;

  readonly kind = input.required<'practice' | 'mock'>();
  readonly unit = input.required<PanelUnit>();
  readonly ctx = input.required<TabContext>();
  /** Every stage of the exam (marking of chapter tests). */
  readonly patterns = input<readonly ExamPattern[]>([]);
  /** No approved questions for this chapter yet (tests). */
  readonly soon = input(false);
  /** The exam page's address and place: the set / test opens under it. */
  readonly base = input.required<readonly string[]>();
  readonly place = input<Place>({});
  readonly countChange = output<number>();
  readonly closed = output<void>();

  protected readonly title = computed(() => {
    const u = this.unit();
    return u.node ? this.i18n.title(u.node) : (u.topic?.name ?? '');
  });
  protected readonly titleLang = computed(() => (this.i18n.lang() === 'hi' && this.unit().node?.titleHi ? 'hi' : 'en'));

  // ── Options ──

  private readonly limits = computed(() => {
    const s = this.plan.state();
    return s.status === 'ok' ? s.data.limits : null;
  });
  /** Pro: any set size up to the plan's maximum. */
  protected readonly customMax = computed(() => {
    const l = this.limits();
    return this.kind() === 'practice' && l?.customCount ? l.maxQuestionsPerSet : null;
  });
  protected readonly count = computed(() =>
    this.kind() === 'practice' ? this.ctx().practiceCount : (this.ctx().testCount ?? this.unit().testCount ?? DEFAULT_TEST_COUNT),
  );
  protected readonly counts = computed<number[]>(() => {
    if (this.kind() === 'practice') {
      const max = this.limits()?.maxQuestionsPerSet ?? Infinity;
      return PRACTICE_COUNTS.filter((n) => n <= max);
    }
    // The chapter's own test size (e.g. 40) is offered too.
    const own = this.unit().testCount;
    return [...new Set<number>([...TEST_COUNTS, ...(own ? [own] : [])])].sort((a, b) => a - b);
  });
  protected readonly customText = signal('');

  protected pick(n: number): void {
    this.customText.set('');
    this.countChange.emit(n);
  }

  protected typeCount(text: string): void {
    this.customText.set(text);
    const n = Number(text);
    if (text && Number.isInteger(n) && n >= 1 && n <= (this.customMax() ?? 0)) this.countChange.emit(n);
  }

  /** Leaving the field: a size outside the plan's range becomes the nearest allowed one. */
  protected fixCount(text: string): void {
    const n = Math.round(Number(text));
    if (!text || !Number.isFinite(n)) return this.pick(DEFAULT_SET_SIZE);
    const ok = Math.min(this.customMax() ?? DEFAULT_SET_SIZE, Math.max(1, n));
    this.customText.set(String(ok));
    this.countChange.emit(ok);
  }

  /** The server filters by level only for flat topics; a tree topic's level is set by its syllabus. */
  protected readonly levels = computed<readonly PracticeLevel[]>(() => (this.unit().scope === 'topic' ? PRACTICE_LEVELS : ['mixed']));
  private readonly chosenLevel = signal<PracticeLevel>('mixed');
  protected readonly level = computed<PracticeLevel>(() => (this.levels().includes(this.chosenLevel()) ? this.chosenLevel() : 'mixed'));
  protected setLevel(l: PracticeLevel): void {
    this.chosenLevel.set(l);
  }

  /** Language of the practice questions (the test has its own switch). */
  protected readonly lang = signal<'en' | 'hi'>(this.i18n.practiceLanguage() === 'hi' ? 'hi' : 'en');

  // ── Facts ──

  private readonly poolKey = computed(
    () => {
      const u = this.unit();
      if (this.kind() !== 'practice' || u.locked) return null;
      const c = this.ctx();
      return { examId: c.examId, subjectId: c.subjectId, id: u.id, scope: u.scope, level: this.level(), language: this.lang() };
    },
    // Changing only the set size must not ask the server again.
    { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  );
  /** Questions the bank has for this topic (practice), at the chosen level. */
  protected readonly pool = loader(this.poolKey, (k) =>
    this.api.availability({
      examId: k.examId,
      subjectId: k.subjectId,
      topicIds: k.scope === 'topic' ? [k.id] : [],
      nodeIds: k.scope === 'node' ? [k.id] : [],
      language: k.language,
      difficulty: k.scope === 'topic' ? k.level : undefined,
    }),
  );
  /** The bank has nothing for this choice: no set can start. */
  protected readonly empty = computed(() => {
    const s = this.pool.state();
    return this.kind() === 'practice' && s.status === 'ok' && s.data.available === 0;
  });

  protected readonly practised = computed(() => this.ctx().status?.statuses[this.unit().id]?.practice ?? null);
  protected readonly tested = computed(() => {
    const status = this.ctx().status;
    const ch = chapterTopic(this.unit(), status);
    return (ch ? status?.statuses[ch]?.mock : undefined) ?? status?.statuses[this.unit().id]?.mock ?? null;
  });

  protected readonly minutes = computed(() => testMinutes(this.count(), this.ctx().pattern) ?? defaultMinutes(this.count()));
  protected readonly marking = computed(() => {
    const m = testMarking(this.unit().node?.testDefaults?.marking, this.patterns(), this.ctx().subjectId);
    const n = (v: number) => this.i18n.number(v, { maximumFractionDigits: 2 });
    return m.negative ? `+${n(m.marks)} / −${n(m.negative)}` : `+${n(m.marks)} / 0`;
  });

  /** The same link as the row button on phones, plus the level where it counts. */
  protected readonly link = computed<{ commands: string[]; queryParams: Params } | null>(() => {
    const l = actionFor(this.kind(), this.unit(), this.ctx());
    if (!l) return null;
    const link = panelLink(this.base(), this.place(), l);
    return this.kind() === 'practice' && this.unit().scope === 'topic' ? { ...link, queryParams: { ...link.queryParams, level: this.level() } } : link;
  });

  /** Practice starts at once: every choice was made here. */
  protected startPractice(): void {
    const l = this.link();
    if (!l) return;
    const c = this.ctx();
    const u = this.unit();
    const target: PracticeTarget = { examId: c.examId, scope: u.scope, id: u.id, subjectId: c.subjectId };
    this.store.reset(target, this.lang());
    if (u.scope === 'topic') this.store.setLevel(target, this.level());
    this.store.start(target, this.lang(), this.count());
    void this.router.navigate(l.commands, { queryParams: l.queryParams });
  }

  protected date(iso: string): string {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(this.i18n.lang() === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'medium' }).format(d);
  }
}
