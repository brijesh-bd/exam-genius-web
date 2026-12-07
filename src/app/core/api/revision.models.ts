import { PracticeLanguage } from './api.models';

/** A chapter or unit in the revision tree, with this student's flags. */
export interface RevisionNode {
  id: string;
  name: string;
  /** A shared revision copy exists in this language. */
  available: boolean;
  bookmarked: boolean;
  revised: boolean;
}

export interface RevisionChapter extends RevisionNode {
  /** Learning units; when present the chapter itself is a parent (units are revised one by one). */
  units: RevisionNode[];
}

export interface RevisionSubject {
  id: string;
  name: string;
  kind: string;
  chapters: RevisionChapter[];
}

/** A chapter the student opened (tree "recent", Library items, progress updates). */
export interface RevisionProgress {
  examId: string;
  examName: string;
  category: string | null;
  itemId: string;
  subjectId: string | null;
  subjectName: string | null;
  chapter: string;
  language: PracticeLanguage;
  bookmarked: boolean;
  revised: boolean;
  viewedAt: string | null;
}

export interface RevisionTree {
  examId: string;
  examName: string;
  categoryId: string;
  language: PracticeLanguage;
  subjects: RevisionSubject[];
  recent: RevisionProgress[];
}

export interface RevisionFormula {
  group: string;
  name: string;
  formula: string;
  meaning: string;
  symbols: { symbol: string; meaning: string; unit: string }[];
  conditions: string;
  example: { problem: string; steps: string[]; answer: string };
  shortcut: string;
}

export interface RevisionQuizItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

/** Revision content as the backend validates it; every list may be empty. */
export interface RevisionContentJson {
  overview?: string;
  asOf?: string;
  definitions?: { term: string; definition: string }[];
  concepts?: { heading: string; body: string; correct?: string; incorrect?: string }[];
  formulas?: RevisionFormula[];
  reactions?: { equation: string; note: string }[];
  examples?: { title: string; problem: string; steps: string[]; answer: string }[];
  facts?: string[];
  timeline?: { when: string; event: string }[];
  vocabulary?: { word: string; meaning: string }[];
  tables?: { title: string; headers: string[]; rows: string[][] }[];
  tricks?: string[];
  confusions?: string[];
  mistakes?: string[];
  examPoints?: string[];
  lastMinute?: string[];
  quiz?: RevisionQuizItem[];
  diagram?: { title: string; parts: { label: string; description: string }[] } | null;
}

export interface RevisionCopy {
  id: string;
  examId: string;
  itemId: string;
  subjectId: string;
  subjectName: string;
  chapter: string;
  kind: string;
  language: PracticeLanguage;
  version: number;
  status: string;
  updatedAt: string;
  content: RevisionContentJson;
  source: 'cache' | 'ai';
  /** Written in an older format; the student may ask for the new one. */
  outdated: boolean;
  bookmarked: boolean;
  revised: boolean;
}

export interface RevisionSearchResult {
  itemId: string;
  name: string;
  subjectName: string;
  available: boolean;
  snippet: string | null;
}

export interface RevisionLibraryPage {
  items: RevisionProgress[];
  total?: number;
  page?: number;
  pageSize?: number;
  hasMore?: boolean;
}
