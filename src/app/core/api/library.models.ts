/** My Learning Library (`/api/v1/library/*`): saved practice and mock sets. */

export interface NamedRef {
  id: string;
  name: string;
}

export interface TopicRef extends NamedRef {
  subjectId?: string | null;
}

export interface SetStats {
  attempts?: number;
  latestScore?: number | null;
  latestMaxScore?: number | null;
  latestAccuracy?: number | null;
  /** Scored result of the latest attempt: opens the answer review. */
  latestResultId?: string | null;
  bestScore?: number | null;
  lastAttemptAt?: string | null;
}

export interface LibrarySet {
  id: string;
  /** railway / ssc / banking: the Library never mixes categories. */
  category: string;
  examId: string;
  examName: string;
  subjects: NamedRef[];
  topics: TopicRef[];
  difficulty: string;
  language?: 'en' | 'hi';
  questionCount: number;
  createdAt: string;
  stats?: SetStats;
  isPreview?: boolean;
  /** 'mock' for mock tests; practice sets otherwise. */
  kind?: string;
  mockKind?: string | null;
}

export interface CategoryCount {
  category: string;
  sets: number;
  questions: number;
  attempted?: number;
}

/** GET /library/summary */
export interface LibrarySummary {
  totalSets: number;
  totalQuestions: number;
  bookmarks?: number;
  notes?: number;
  categories: CategoryCount[];
  recent: LibrarySet[];
}

export type LibrarySort = 'latest' | 'oldest';
export type LibraryDifficulty = 'easy' | 'medium' | 'hard';
export const LIBRARY_DIFFICULTIES: readonly LibraryDifficulty[] = ['easy', 'medium', 'hard'];

/** Filters of one category library; undefined = not filtered. */
export interface LibraryFilter {
  examId?: string;
  subjectId?: string;
  topicId?: string;
  difficulty?: string;
  language?: string;
  /** Last N days (7 / 30). */
  days?: number;
  q?: string;
  sort: LibrarySort;
}

/** GET /library/sets */
export interface LibraryPage {
  items: LibrarySet[];
  total: number;
  page: number;
  pageSize: number;
}

/** GET /library/facets: filter options, with the exams each occurs in. */
export interface LibraryFacets {
  exams: NamedRef[];
  subjects: (NamedRef & { examIds?: string[] })[];
  topics: (TopicRef & { examIds?: string[] })[];
}

/** GET /library/sets/:id/attempts items. */
export interface SetAttempt {
  id: string;
  resultId: string;
  attemptNo?: number | null;
  score?: number;
  maxScore?: number;
  accuracy?: number;
  completedAt?: string;
}
