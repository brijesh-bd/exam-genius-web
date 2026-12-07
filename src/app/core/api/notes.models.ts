import { PracticeLanguage } from './api.models';

// Study notes (/notes/*): shapes as the backend sends them. Note content is
// AI-written and untrusted: it is only ever rendered as text.

/** One visual inside an explanation section (schema v2). */
export interface NoteVisualJson {
  v?: number;
  kind?: string;
  title?: string;
  caption?: string;
  explanation?: string;
  [key: string]: unknown;
}

export interface NoteParagraphJson {
  heading?: string;
  body?: string;
  level?: number;
  visuals?: NoteVisualJson[];
}

/** `content` of a note, loosely typed: every field may be missing on older notes. */
export interface NoteContentJson {
  overview?: string;
  objectives?: string[];
  explanation?: NoteParagraphJson[];
  timeline?: { period?: string; event?: string }[];
  concepts?: { term?: string; definition?: string }[];
  examples?: { title?: string; problem?: string; steps?: string[]; answer?: string }[];
  codeExamples?: { language?: string; code?: string; caption?: string }[];
  sqlExamples?: { query?: string; input?: string; output?: { headers?: string[]; rows?: string[][] }; explanation?: string }[];
  flowcharts?: { title?: string; steps?: string[] }[];
  graphs?: { title?: string; xLabel?: string; yLabel?: string; points?: { x?: number; y?: number }[]; caption?: string }[];
  charts?: { type?: string; title?: string; unit?: string; labels?: string[]; values?: number[]; caption?: string }[];
  diagrams?: { title?: string; kind?: string; parts?: { label?: string; description?: string }[]; explanation?: string }[];
  formulas?: { name?: string; expression?: string; meaning?: string }[];
  tables?: { title?: string; headers?: string[]; rows?: string[][] }[];
  derivations?: { formula?: string; steps?: string[] }[];
  tips?: string[];
  mistakes?: string[];
  keyPoints?: string[];
  keyFacts?: string[];
  quickRevision?: string[];
  mcqs?: { question?: string; options?: string[]; correctIndex?: number; explanation?: string }[];
  practice?: { question?: string; answer?: string }[];
  relatedConcepts?: string[];
  furtherLearning?: string[];
  nextTopics?: (string | { id?: string | null; name?: string })[];
}

export interface StudyNote {
  id: string;
  category: string;
  examId: string;
  examName: string;
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  parentTopicName?: string | null;
  unitName?: string | null;
  language: PracticeLanguage;
  explanationLevel: string;
  bookmarked: boolean;
  personalNote: string;
  createdAt: string;
  /** Absent in list results. */
  content?: NoteContentJson | null;
}

/** GET /notes */
export interface NotesPage {
  items: StudyNote[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface NotesQuery {
  category: string;
  examId?: string;
  subjectId?: string;
  topicId?: string;
  language?: PracticeLanguage;
  bookmarked?: boolean;
  q?: string;
  page?: number;
  pageSize?: number;
}

/** POST /notes/generate body (complete Standard Notes, as the Flutter app asks). */
export interface NotesGenerateRequest {
  examId: string;
  topicId?: string;
  nodeId?: string;
  language: PracticeLanguage;
  coverage: 'complete';
  requestKey: string;
}

/** POST /notes/topic-summary — a short AI overview of a topic (cached on the server). */
export interface TopicSummary {
  covers?: string;
  keyConcepts?: string[];
  definitions?: { term?: string; definition?: string }[];
  formulas?: { name?: string; expression?: string }[];
  principles?: string[];
  examFocus?: string[];
}
