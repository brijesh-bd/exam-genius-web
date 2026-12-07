import {
  PaperConfigOverview,
  PaperDetail,
  PaperJob,
  PaperQuestion,
  PaperScope,
  PaperStats,
  PaperStatus,
  PaperSummary,
  ScopeConfig,
  ValidationIssue,
} from './paper.models';

/** Turns the server's loose JSON into the typed paper models (same defaults as the Flutter app). */

type Json = Record<string, unknown>;

const obj = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const strOrNull = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const int = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : 0);
const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const bool = (v: unknown, d = false): boolean => (typeof v === 'boolean' ? v : d);
const counts = (v: unknown): Record<string, number> =>
  Object.fromEntries(Object.entries(obj(v)).map(([k, n]) => [k, int(n)]));

const STATUSES: readonly PaperStatus[] = ['pending_review', 'approved', 'published', 'unpublished', 'rejected'];
export const paperStatusOf = (v: unknown): PaperStatus =>
  STATUSES.includes(v as PaperStatus) ? (v as PaperStatus) : 'failed';

const issue = (v: unknown): ValidationIssue => {
  const j = obj(v);
  return { code: str(j['code']), message: str(j['message']), index: typeof j['index'] === 'number' ? int(j['index']) : null };
};

/** Summary rows carry issue counts; full papers carry the lists. */
const issueCount = (v: unknown): number => (Array.isArray(v) ? v.length : int(v));

export function parseSummary(v: unknown): PaperSummary {
  const j = obj(v);
  const val = obj(j['validation']);
  const origin = obj(j['origin']);
  const version = int(j['version']);
  return {
    id: str(j['id']),
    title: str(j['title']),
    examName: str(j['examName']) || str(j['examId']),
    stage: str(j['stage']),
    language: str(j['language'], 'en'),
    status: paperStatusOf(j['status']),
    totalQuestions: int(j['totalQuestions']),
    totalMarks: numOrNull(j['totalMarks']),
    durationMinutes: int(j['durationMinutes']),
    version: version === 0 ? 1 : version,
    validationPassed: bool(val['passed']),
    errorCount: issueCount(val['errors']),
    warningCount: issueCount(val['warnings']),
    aiQuestions: int(origin['aiQuestions']),
    trigger: strOrNull(origin['trigger']),
    autoPublished: bool(j['autoPublished']),
    createdAt: strOrNull(j['createdAt']),
    reviewComment: strOrNull(j['reviewComment']),
  };
}

function parseQuestion(v: unknown): PaperQuestion {
  const j = obj(v);
  const visual = j['visual'];
  return {
    bankId: str(j['bankId']),
    question: str(j['question']),
    options: arr(j['options']).map((o) => String(o ?? '')),
    correctIndex: int(j['correctIndex']),
    explanation: str(j['explanation']),
    section: str(j['section']),
    subjectName: str(j['subjectName']),
    topicName: str(j['topicName']) || str(j['topicId']),
    difficulty: str(j['difficulty']),
    marks: numOrNull(j['marks']) ?? 0,
    negative: numOrNull(j['negative']) ?? 0,
    aiGenerated: bool(j['aiGenerated']),
    visual: visual && typeof visual === 'object' && !Array.isArray(visual) ? (visual as Json) : null,
  };
}

export function parseDetail(v: unknown): PaperDetail {
  const j = obj(v);
  const val = obj(j['validation']);
  return {
    ...parseSummary(j),
    questions: arr(j['questions']).map(parseQuestion),
    errors: arr(val['errors']).map(issue),
    warnings: arr(val['warnings']).map(issue),
    supersedes: strOrNull(j['supersedes']),
    acknowledgedWarnings: arr(j['acknowledgedWarnings']).map((c) => String(c)),
  };
}

export function parseJob(v: unknown): PaperJob {
  const j = obj(v);
  const e = obj(j['error']);
  return {
    id: str(j['id']),
    scope: str(j['scope']),
    patternId: strOrNull(j['patternId']),
    language: str(j['language'], 'en'),
    status: str(j['status'], 'queued'),
    requested: int(j['requested']),
    produced: arr(j['produced']).length,
    trigger: str(j['trigger'], 'manual'),
    failedPapers: int(j['failedPapers']),
    aiQuestions: int(j['aiQuestions']),
    attempts: int(j['attempts']),
    errorCode: strOrNull(e['code']),
    errorMessage: strOrNull(e['message']),
    createdAt: strOrNull(j['createdAt']),
    startedAt: strOrNull(j['startedAt']),
    finishedAt: strOrNull(j['finishedAt']),
    retryOf: strOrNull(j['retryOf']),
    log: arr(j['log']).map((x) => ({ at: strOrNull(obj(x)['at']), msg: String(obj(x)['msg'] ?? '') })),
  };
}

function parseConfig(v: unknown): ScopeConfig {
  const j = obj(v);
  return {
    replenishEnabled: bool(j['replenishEnabled']),
    targetInventory: int(j['targetInventory']),
    minInventory: int(j['minInventory']),
    batchSize: int(j['batchSize']),
    allowAiTopUp: bool(j['allowAiTopUp'], true),
    autoPublish: bool(j['autoPublish']),
  };
}

function parseScope(v: unknown): PaperScope {
  const j = obj(v);
  return {
    scope: str(j['scope']),
    examName: str(j['examName']),
    patternId: str(j['patternId']),
    stage: str(j['stage']),
    language: str(j['language'], 'en'),
    patternAvailable: bool(j['patternAvailable']),
    unavailableReason: strOrNull(j['unavailableReason']),
    config: parseConfig(j['config']),
    inventory: counts(j['inventory']),
    activeJobStatus: strOrNull(obj(j['activeJob'])['status']),
  };
}

export function parseConfigOverview(v: unknown): PaperConfigOverview {
  const j = obj(v);
  const g = obj(j['global']);
  return {
    global: {
      autoPublishDisabled: bool(g['autoPublishDisabled']),
      monthlyAiQuestionBudget: int(g['monthlyAiQuestionBudget']),
      maxJobAttempts: int(g['maxJobAttempts']),
    },
    aiQuestionsThisMonth: int(j['aiQuestionsThisMonth']),
    scopes: arr(j['scopes']).map(parseScope),
  };
}

export function parseStats(v: unknown): PaperStats {
  const j = obj(v);
  return {
    papers: counts(j['papers']),
    jobs: counts(j['jobs']),
    aiQuestionsThisMonth: int(j['aiQuestionsThisMonth']),
    aiBudget: int(j['aiBudget']),
    topPapers: arr(j['topPapers']).map((x) => {
      const u = obj(x);
      return {
        paperId: str(u['paperId']),
        title: str(u['title']),
        attempts: int(u['attempts']),
        completed: int(u['completed']),
        averagePercent: numOrNull(u['averagePercent']),
      };
    }),
  };
}

export const parseItems = <T>(v: unknown, f: (x: unknown) => T): T[] => arr(obj(v)['items']).map(f);
