import { HttpErrorResponse } from '@angular/common/http';
import { ApiErrorBody } from './api.models';

/** A message that is safe and useful to show the user for any failed request. */
export function errorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Cannot reach the server. Check your connection and try again.';
    const body = err.error as ApiErrorBody | null;
    if (body && typeof body.error === 'string' && body.error.trim()) return body.error;
    if (err.status === 429) return 'Too many attempts. Please wait a few minutes and try again.';
    if (err.status >= 500) return 'Something went wrong on our side. Please try again.';
  }
  return 'Something went wrong. Please try again.';
}
