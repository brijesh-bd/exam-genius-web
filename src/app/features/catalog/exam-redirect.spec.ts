import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { saveLastExam } from './exam-home-logic';
import { toExamPage } from './exam-redirect';

@Component({ template: '' })
class Blank {}

describe('old tab pages and "My exam" redirect to the exam page', () => {
  let router: Router;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'exams', component: Blank },
          { path: 'exams/:category/:examId', component: Blank },
          { path: 'my-exam', canActivate: [toExamPage(null)], children: [] },
          { path: 'notes', canActivate: [toExamPage('notes')], children: [] },
          { path: 'revision', canActivate: [toExamPage('revision')], children: [] },
          { path: 'practice', canActivate: [toExamPage('practice')], children: [] },
          { path: 'mock-tests', canActivate: [toExamPage('mock')], children: [] },
        ]),
        { provide: CatalogService, useValue: { categories: () => of([{ id: 'banking', exams: [{ id: 'ibps_po' }] }]) } },
      ],
    });
    harness = await RouterTestingHarness.create();
    router = TestBed.inject(Router);
  });

  it('with no exam opened yet: the exam picker', async () => {
    await harness.navigateByUrl('/my-exam');
    expect(router.url).toBe('/exams');
    await harness.navigateByUrl('/mock-tests');
    expect(router.url).toBe('/exams');
  });

  it('after opening an exam: its page and tab', async () => {
    saveLastExam({ category: 'ssc', examId: 'ssc_cgl' });
    await harness.navigateByUrl('/my-exam');
    expect(router.url).toBe('/exams/ssc/ssc_cgl');
    for (const [from, tab] of [['/notes', 'notes'], ['/revision', 'revision'], ['/practice', 'practice'], ['/mock-tests', 'mock']]) {
      await harness.navigateByUrl(from);
      expect(router.url).toBe(`/exams/ssc/ssc_cgl?tab=${tab}`);
    }
  });

  it('an old /mock-tests?exam= link opens that exam\'s mock tab', async () => {
    saveLastExam({ category: 'ssc', examId: 'ssc_cgl' });
    await harness.navigateByUrl('/mock-tests?exam=ibps_po');
    expect(router.url).toBe('/exams/banking/ibps_po?tab=mock');
    await harness.navigateByUrl('/notes?examId=ibps_po');
    expect(router.url).toBe('/exams/banking/ibps_po?tab=notes');
  });
});
