import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { ExamTab, examPageLink, loadLastExam } from './exam-home-logic';

/**
 * Guard for routes that are now a tab of the exam page (/notes, /revision,
 * /practice, /mock-tests) and for "My exam": always redirects, to the right
 * exam's tab (see examPageLink).
 */
export function toExamPage(tab: ExamTab | null): CanActivateFn {
  return (route: ActivatedRouteSnapshot) => {
    const router = inject(Router);
    const urlExam = route.queryParamMap.get('exam') || route.queryParamMap.get('examId');
    const last = loadLastExam();
    const go = (categoryOf: (id: string) => string | null) => router.parseUrl(examPageLink(tab, urlExam, last, categoryOf));
    // Only an exam id from the URL needs the catalog (to find its category).
    if (!urlExam || last?.examId === urlExam) return go(() => null);
    return inject(CatalogService)
      .categories()
      .pipe(
        map((cats) => go((id) => cats.find((c) => c.exams.some((e) => e.id === id))?.id ?? null)),
        catchError(() => of(go(() => null))),
      );
  };
}
