import { Observable, catchError, combineLatest, concatMap, first, from, map, of, switchMap } from 'rxjs';
import { SyllabusNode } from '../core/api/api.models';
import { CatalogService } from '../core/api/catalog.service';
import { PracticeApi } from '../core/api/practice.service';
import { I18nKey } from '../core/i18n/i18n';
import { categoryName } from './catalog-ui';
import { findPath } from './syllabus-tree';

/** A syllabus topic (flat subjects) or a concept node (tree subjects) of one exam. */
export interface TopicKey {
  examId: string;
  id: string;
  scope: 'topic' | 'node';
  subjectId?: string;
}

interface Base {
  categoryId: string;
  categoryLabel: string;
  examId: string;
  examName: string;
  subjectId: string;
  subjectName: string;
}

export type TopicContextData = (Base & { topicName: string }) | (Base & { leaf: SyllabusNode });

export interface TopicContext extends Base {
  title: string;
  titleLang: 'en' | 'hi';
}

/**
 * Exam, subject and topic names for a topic page (header, breadcrumbs), or
 * null when the topic is not in the exam's syllabus.
 */
export function loadTopicContext(
  catalog: CatalogService,
  practiceApi: PracticeApi,
  t: (key: I18nKey) => string,
  k: TopicKey,
): Observable<TopicContextData | null> {
  return combineLatest([catalog.categories(), catalog.syllabus(k.examId)]).pipe(
    switchMap(([cats, syllabus]) => {
      const cat = cats.find((c) => c.exams.some((e) => e.id === k.examId));
      const exam = cat?.exams.find((e) => e.id === k.examId);
      if (!cat || !exam) return of(null);
      const base = { categoryId: cat.id, categoryLabel: categoryName(cat, t), examId: exam.id, examName: exam.name };
      if (k.scope === 'node') {
        // Without ?subject= (e.g. a link from My Library) look the node up in
        // each subject's tree (trees are cached) and take the first match.
        const subjects = k.subjectId ? syllabus.subjects.filter((s) => s.id === k.subjectId) : syllabus.subjects;
        if (!subjects.length) return of(null);
        return from(subjects).pipe(
          concatMap((subject) =>
            practiceApi.tree(exam.id, subject.id).pipe(
              catchError(() => of(null)),
              map((tree): TopicContextData | null => {
                const leaf = (tree ? findPath(tree.nodes, k.id) : null)?.at(-1);
                return leaf ? { ...base, subjectId: subject.id, subjectName: subject.name, leaf } : null;
              }),
            ),
          ),
          first((d): d is TopicContextData => d !== null, null),
        );
      }
      const subject = syllabus.subjects.find((s) => s.topics.some((tp) => tp.id === k.id));
      const topic = subject?.topics.find((tp) => tp.id === k.id);
      return of(topic && subject ? { ...base, subjectId: subject.id, subjectName: subject.name, topicName: topic.name } : null);
    }),
  );
}

/** Resolves the display title for the current language (tree titles have Hindi). */
export function resolveTopicContext(
  d: TopicContextData,
  lang: 'en' | 'hi',
  title: (n: { titleEn: string; titleHi?: string | null }) => string,
): TopicContext {
  if ('leaf' in d) {
    const { leaf, ...base } = d;
    return { ...base, title: title(leaf), titleLang: lang === 'hi' && leaf.titleHi ? 'hi' : 'en' };
  }
  const { topicName, ...base } = d;
  return { ...base, title: topicName, titleLang: 'en' };
}
