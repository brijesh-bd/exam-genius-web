import { AuditRow, AuditSection } from '../../core/api/audit.models';
import { I18nKey } from '../../core/i18n/i18n';
import { Tone } from './paper-logic';

/** Pure helpers for the Syllabus audit pages (unit tested). */

export const issueTotal = (r: AuditRow): number => Object.values(r.issues).reduce((a, b) => a + b, 0);

export const subjectName = (r: AuditRow, lang: string): string => (lang === 'hi' ? r.subjectHi : r.subjectEn);

export const titleOf = (n: { titleEn: string; titleHi: string }, lang: string): string =>
  lang === 'hi' && n.titleHi ? n.titleHi : n.titleEn;

export interface AuditQuery {
  text: string;
  category: string | null;
  exam: string | null;
  issuesOnly: boolean;
  lang: string;
}

export function filterAuditRows(rows: readonly AuditRow[], q: AuditQuery): AuditRow[] {
  const t = q.text.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (q.category === null || r.categoryId === q.category) &&
      (q.exam === null || r.examName === q.exam) &&
      (!q.issuesOnly || issueTotal(r) > 0) &&
      (!t ||
        r.examName.toLowerCase().includes(t) ||
        subjectName(r, q.lang).toLowerCase().includes(t) ||
        r.subjectEn.toLowerCase().includes(t)),
  );
}

export const categoriesOf = (rows: readonly AuditRow[]): string[] => [...new Set(rows.map((r) => r.categoryId))].filter(Boolean);

export const auditExamsOf = (rows: readonly AuditRow[], category: string | null): string[] =>
  [...new Set(rows.filter((r) => category === null || r.categoryId === category).map((r) => r.examName))].sort((a, b) =>
    a.localeCompare(b),
  );

export interface AuditTotals {
  trees: number;
  exams: number;
  chapters: number;
  issues: number;
  official: number;
  unverified: number;
}

export function auditTotals(rows: readonly AuditRow[]): AuditTotals {
  const sum = (f: (r: AuditRow) => number): number => rows.reduce((a, r) => a + f(r), 0);
  return {
    trees: rows.length,
    exams: new Set(rows.map((r) => r.examId)).size,
    chapters: sum((r) => r.counts['chapters'] ?? 0),
    issues: sum(issueTotal),
    official: sum((r) => r.status['official'] ?? 0),
    unverified: sum((r) => (r.status['unverified'] ?? 0) + (r.status['draft'] ?? 0)),
  };
}

export const STATUS_ORDER = ['official', 'supplementary', 'unverified', 'draft'] as const;

const STATUS_KEYS: Record<string, I18nKey> = {
  official: 'audit.statusOfficial',
  supplementary: 'audit.statusSupplementary',
  unverified: 'audit.statusUnverified',
  draft: 'audit.statusDraft',
};
export const statusKey = (s: string): I18nKey | null => STATUS_KEYS[s] ?? null;

export function statusTone(s: string): Tone {
  return s === 'official' ? 'ok' : s === 'supplementary' ? 'info' : s === 'unverified' ? 'warn' : 'neutral';
}

export const SECTION_KEYS: Record<AuditSection, I18nKey> = {
  missingChapters: 'audit.missingChapters',
  chaptersWithoutTopics: 'audit.chaptersWithoutTopics',
  topicsWithoutSubtopics: 'audit.topicsWithoutSubtopics',
  titleProblems: 'audit.titleProblems',
  duplicates: 'audit.duplicates',
  repeatsParentTitle: 'audit.repeatsParent',
  retired: 'audit.retired',
  superseded: 'audit.superseded',
};

/** Only http(s) links are shown as links; anything else stays text. */
export const safeUrl = (u: string | null): string | null => (u && /^https?:\/\//i.test(u) ? u : null);
