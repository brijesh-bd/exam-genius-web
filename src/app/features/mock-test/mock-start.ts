import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { MockApi } from '../../core/api/mock.service';
import { LanguageService, apiErrorCode } from '../../core/i18n/language.service';
import { loader } from '../../shared/load';
import { examBase, injectPlace } from '../catalog/exam-links';
import { isPlanLimit } from '../plans/plans-logic';
import { Breadcrumbs, Crumb } from '../../shared/ui/breadcrumbs';
import { Button } from '../../shared/ui/button';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';
import { ProUpsell, isProRequired } from '../../shared/pro/pro-upsell';
import {
  StartSpec,
  defaultMinutes,
  forgetRequestKey,
  insufficientAvailable,
  parseStartSpec,
  requestKeyFor,
} from './mock-logic';

interface Summary {
  title: string;
  questions: number | null;
  minutes: number | null;
  marks: number | null;
  sectional: boolean;
  negative: boolean;
  sections: { name: string; questions: number; minutes: number | null }[];
}

/**
 * /mock-tests/start?exam=…&kind=… (full-length tests), or `test/start` in the
 * exam page's right panel (embedded: chapter tests) — test summary and instructions, then
 * POST /mock/start (same request key on retry → the same test, never two).
 */
@Component({
  selector: 'app-mock-start',
  imports: [RouterLink, Breadcrumbs, Button, Icon, Skeleton, StateMessage, ProUpsell],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mock-start.html',
  styleUrl: './mock-start.scss',
})
export class MockStartPage {
  private readonly api = inject(MockApi);
  private readonly router = inject(Router);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  /** 403 PRO_REQUIRED: the upgrade card instead of an error. */
  protected readonly proRequired = isProRequired;

  // Query params.
  readonly exam = input<string>();
  /** In the exam page's right panel (route data), with that page's params. */
  readonly embedded = input(false);
  readonly category = input<string>();
  readonly examId = input<string>();
  private readonly place = injectPlace();
  protected readonly back = computed(() => {
    const cat = this.category();
    const exam = this.examId();
    return this.embedded() && cat && exam ? { commands: examBase(cat, exam), queryParams: this.place() } : null;
  });
  readonly kind = input<string>();
  readonly pattern = input<string>();
  readonly paper = input<string>();
  readonly subjects = input<string>();
  readonly topics = input<string>();
  readonly level = input<string>();
  readonly count = input<string>();
  readonly minutes = input<string>();

  protected readonly spec = computed<StartSpec | null>(() =>
    parseStartSpec({
      exam: this.exam(),
      kind: this.kind(),
      pattern: this.pattern(),
      paper: this.paper(),
      subjects: this.subjects(),
      topics: this.topics(),
      level: this.level(),
      count: this.count(),
      minutes: this.minutes(),
    }),
  );

  private readonly key = computed(() => {
    const s = this.spec();
    return s ? { examId: s.examId, lang: this.i18n.practiceLanguage() } : null;
  });
  protected readonly dash = loader(this.key, (k) => this.api.dashboard(k.examId, k.lang));

  protected readonly agreed = signal(false);
  protected readonly starting = signal(false);
  protected readonly error = signal<unknown>(null);
  /** A daily limit of the Free plan: offer Pro. */
  protected readonly planLimit = computed(() => isPlanLimit(apiErrorCode(this.error())));
  private sub: Subscription | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.sub?.unsubscribe());
  }

  protected readonly summary = computed<Summary | null>(() => {
    const spec = this.spec();
    const s = this.dash.state();
    if (!spec || s.status !== 'ok') return null;
    const d = s.data;
    if (spec.kind === 'full') {
      const p = spec.patternId ? d.patterns.find((x) => x.id === spec.patternId) : d.patterns.find((x) => x.available);
      if (!p) return null;
      const paper = spec.paperId ? p.papers?.find((x) => x.id === spec.paperId) : undefined;
      if (spec.paperId && !paper) return null;
      return {
        title: paper?.title ?? `${d.examName} · ${p.stage}`,
        questions: paper?.totalQuestions ?? p.totalQuestions ?? null,
        minutes: paper?.durationMinutes ?? p.durationMinutes ?? null,
        marks: paper?.totalMarks ?? p.totalMarks ?? null,
        sectional: !!p.sectionalTiming,
        negative: p.sections.some((x) => x.negativePerQuestion > 0),
        sections: p.sections.map((x) => ({ name: x.name, questions: x.questions, minutes: x.minutes ?? null })),
      };
    }
    const names = d.subjects.filter((x) => spec.subjectIds.includes(x.id)).map((x) => x.name);
    const count = spec.count ?? 25;
    return {
      title: `${d.examName} · ${names.join(', ') || this.t('mock.kindCustom')}`,
      questions: count,
      minutes: spec.durationMinutes ?? defaultMinutes(count, d.limits.minMinutes),
      marks: null,
      sectional: false,
      negative: true,
      sections: [],
    };
  });

  protected readonly offer = computed(() => {
    const n = insufficientAvailable(this.error());
    const spec = this.spec();
    const s = this.dash.state();
    const min = s.status === 'ok' ? s.data.limits.minCount : 5;
    return spec && spec.kind !== 'full' && n >= min ? n : 0;
  });
  protected readonly errorText = computed(() => {
    const e = this.error();
    if (!e) return '';
    if (apiErrorCode(e) === 'MOCK_INSUFFICIENT') {
      return this.t('mock.insufficient', { n: this.i18n.number(insufficientAvailable(e)) });
    }
    return this.i18n.apiError(e);
  });

  protected readonly crumbs = computed<Crumb[]>(() => [
    { label: this.t('nav.mock'), link: '/mock-tests', queryParams: { exam: this.spec()?.examId ?? '' } },
    { label: this.t('mock.instructions') },
  ]);

  protected start(acceptAvailable = false): void {
    const spec = this.spec();
    if (!spec || this.starting()) return;
    this.starting.set(true);
    this.error.set(null);
    this.sub = this.api
      .start({
        examId: spec.examId,
        kind: spec.kind,
        language: this.i18n.practiceLanguage(),
        patternId: spec.patternId,
        paperId: spec.paperId,
        subjectIds: spec.subjectIds,
        topicIds: spec.topicIds,
        difficulty: spec.difficulty,
        count: spec.kind === 'full' ? undefined : spec.count,
        durationMinutes: spec.kind === 'full' ? undefined : spec.durationMinutes,
        acceptAvailable,
        // "Start with N" is a different request: it needs its own key.
        requestKey: requestKeyFor(spec, acceptAvailable),
      })
      .subscribe({
        next: (session) => {
          forgetRequestKey(spec);
          const b = this.back();
          if (b) void this.router.navigate([...b.commands, 'test', 'exam', session.sessionId], { queryParams: b.queryParams, replaceUrl: true });
          else void this.router.navigate(['/mock-tests/exam', session.sessionId], { replaceUrl: true });
        },
        error: (e: unknown) => {
          // A refused start made no test: the next try may use a new key.
          if (apiErrorCode(e)) forgetRequestKey(spec);
          this.starting.set(false);
          this.error.set(e);
        },
      });
  }
}
