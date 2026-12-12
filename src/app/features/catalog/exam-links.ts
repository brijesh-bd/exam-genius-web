import { Signal, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ActivatedRouteSnapshot, CanActivateFn, Params, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { Link } from './exam-home-logic';

/** Query params that say where the student is on the exam page (not the ones of a set / test). */
const PLACE = ['tab', 'subject', 'stage', 'open', 'read'] as const;
export type Place = Partial<Record<(typeof PLACE)[number], string | null>>;

export function placeOf(params: Params): Place {
  return Object.fromEntries(PLACE.filter((k) => typeof params[k] === 'string').map((k) => [k, params[k] as string]));
}

/** The exam page's place, for the pages shown in its right panel. Call in an injection context. */
export function injectPlace(): Signal<Place> {
  return toSignal(inject(ActivatedRoute).queryParams.pipe(map(placeOf)), { requireSync: true });
}

export const examBase = (categoryId: string, examId: string): string[] => ['/exams', categoryId, examId];

/** A practice / test link (see actionFor) as a child of the exam page: it opens in the right panel. */
export function panelLink(base: readonly string[], place: Place, link: Link): { commands: string[]; queryParams: Params } {
  const child = link.commands[0] === '/practice' ? ['practice', link.commands[2]] : ['test', 'start'];
  return { commands: [...base, ...child], queryParams: { ...place, ...link.queryParams } };
}

/**
 * Guard for /practice/:examId/:topicId and /mock-tests/start (links from Home,
 * notes, results…): the set or chapter test opens inside its exam page. Full
 * length tests, and exams missing from the catalog, keep the page of their own.
 */
export function intoExamPage(kind: 'practice' | 'test'): CanActivateFn {
  return (route: ActivatedRouteSnapshot) => {
    const q = route.queryParams;
    const examId = kind === 'practice' ? route.paramMap.get('examId') : route.queryParamMap.get('exam');
    if (!examId || (kind === 'test' && q['kind'] === 'full')) return true;
    const router = inject(Router);
    return inject(CatalogService)
      .categories()
      .pipe(
        map((cats) => {
          const cat = cats.find((c) => c.exams.some((e) => e.id === examId));
          if (!cat) return true;
          const topicId = route.paramMap.get('topicId');
          const child = kind === 'practice' ? ['practice', topicId] : ['test', 'start'];
          const place: Place = kind === 'practice' ? { tab: 'practice', read: topicId } : { tab: 'mock', subject: route.queryParamMap.get('subjects')?.split(',')[0] };
          return router.createUrlTree([...examBase(cat.id, examId), ...child], { queryParams: { ...place, ...q } });
        }),
        catchError(() => of(true)),
      );
  };
}
