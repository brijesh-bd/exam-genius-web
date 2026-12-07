/** Syllabus audit (admin): exam × subject trees with counts, statuses, issues and sources. */

export interface AuditNode {
  nodeId: string;
  titleEn: string;
  titleHi: string;
  /** Issue codes, replacement id, superseding subject … (shown as a caption). */
  extra: string | null;
}

export interface AuditSource {
  id: string;
  known: boolean;
  official: boolean;
  name: string | null;
  title: string | null;
  url: string | null;
}

export interface AuditChapter {
  node: AuditNode;
  status: string;
  leaves: number;
  topics: number;
  sources: string[];
  supersededBy: string | null;
}

export interface AuditRow {
  categoryId: string;
  examId: string;
  examName: string;
  subjectId: string;
  subjectEn: string;
  subjectHi: string;
  counts: Record<string, number>;
  status: Record<string, number>;
  issues: Record<string, number>;
}

export const AUDIT_SECTIONS = [
  'missingChapters',
  'chaptersWithoutTopics',
  'topicsWithoutSubtopics',
  'titleProblems',
  'duplicates',
  'repeatsParentTitle',
  'retired',
  'superseded',
] as const;
export type AuditSection = (typeof AUDIT_SECTIONS)[number];

export interface AuditDetail {
  counts: Record<string, number>;
  status: Record<string, number>;
  chapters: AuditChapter[];
  /** Issue lists in display order (empty lists kept). */
  sections: Record<AuditSection, AuditNode[]>;
  sources: AuditSource[];
  problems: string[];
  unknownSources: string[];
}
