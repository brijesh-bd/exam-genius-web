import { LibraryFilter } from './library.models';

/** Query parameters for GET /library/sets (same names as the Flutter app). */
export function libraryQuery(category: string, f: LibraryFilter, page: number, now = Date.now()): Record<string, string> {
  const q: Record<string, string> = { category, sort: f.sort, page: String(page) };
  if (f.examId) q['examId'] = f.examId;
  if (f.subjectId) q['subjectId'] = f.subjectId;
  if (f.topicId) q['topicId'] = f.topicId;
  if (f.difficulty) q['difficulty'] = f.difficulty;
  if (f.language) q['language'] = f.language;
  if (f.days) {
    // Last N days, today included, from local midnight.
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (f.days - 1));
    q['from'] = d.toISOString();
  }
  if (f.q?.trim()) q['q'] = f.q.trim();
  return q;
}
