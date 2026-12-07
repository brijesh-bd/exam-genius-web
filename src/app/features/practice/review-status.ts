import { QuestionReview } from '../../core/api/api.models';

export type ReviewFilter = 'all' | 'wrong' | 'skipped';
export type ReviewStatus = 'correct' | 'wrong' | 'skipped';

export function reviewStatus(r: Pick<QuestionReview, 'selectedIndex' | 'correctIndex'>): ReviewStatus {
  if (r.selectedIndex == null || r.selectedIndex < 0) return 'skipped';
  return r.selectedIndex === r.correctIndex ? 'correct' : 'wrong';
}

export function filterReviews(reviews: readonly QuestionReview[], f: ReviewFilter): QuestionReview[] {
  return f === 'all' ? [...reviews] : reviews.filter((r) => reviewStatus(r) === f);
}
