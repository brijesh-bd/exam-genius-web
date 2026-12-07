import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';

/** Placeholder route ("coming next") for features not built yet. */
const comingSoon = (titleKey: string, icon: string) => ({
  loadComponent: () => import('./features/coming-soon/coming-soon').then((m) => m.ComingSoon),
  data: { titleKey, icon },
});

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Sign in · ExamGenius AI',
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    title: 'Create account · ExamGenius AI',
    loadComponent: () => import('./features/auth/register').then((m) => m.Register),
  },
  {
    // Signed-in area.
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/app-shell').then((m) => m.AppShell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Home · ExamGenius AI',
        loadComponent: () => import('./features/home/home').then((m) => m.Home),
      },
      {
        path: 'exams/:category',
        title: 'Exams · ExamGenius AI',
        loadComponent: () => import('./features/catalog/category-exams').then((m) => m.CategoryExams),
      },
      {
        path: 'exams/:category/:examId',
        title: 'Syllabus · ExamGenius AI',
        loadComponent: () => import('./features/catalog/exam-syllabus').then((m) => m.ExamSyllabus),
      },
      {
        // The Practice tab: category selection.
        path: 'practice',
        title: 'Practice · ExamGenius AI',
        loadComponent: () => import('./features/catalog/practice-categories').then((m) => m.PracticeCategories),
      },
      {
        path: 'practice/:examId/:topicId',
        title: 'Practice · ExamGenius AI',
        loadComponent: () => import('./features/practice/practice-page').then((m) => m.PracticePage),
      },
      { path: 'notes', title: 'Notes · ExamGenius AI', ...comingSoon('page.notes', 'fileText') },
      { path: 'notes/:topicId', title: 'Notes · ExamGenius AI', ...comingSoon('page.notes', 'fileText') },
      {
        path: 'mock-tests',
        title: 'Mock Tests · ExamGenius AI',
        loadComponent: () => import('./features/mock-test/mock-dashboard').then((m) => m.MockDashboardPage),
      },
      {
        path: 'mock-tests/custom',
        title: 'Custom mock test · ExamGenius AI',
        loadComponent: () => import('./features/mock-test/mock-custom').then((m) => m.MockCustomPage),
      },
      {
        path: 'mock-tests/start',
        title: 'Instructions · ExamGenius AI',
        loadComponent: () => import('./features/mock-test/mock-start').then((m) => m.MockStartPage),
      },
      {
        path: 'mock-tests/exam/:sessionId',
        title: 'Mock test · ExamGenius AI',
        canDeactivate: [(c: { canLeave?: () => boolean }) => c.canLeave?.() ?? true],
        loadComponent: () => import('./features/mock-test/mock-exam').then((m) => m.MockExamPage),
      },
      {
        path: 'mock-tests/result/:resultId',
        title: 'Mock test result · ExamGenius AI',
        loadComponent: () => import('./features/mock-test/mock-result').then((m) => m.MockResultPage),
      },
      {
        path: 'profile',
        title: 'Profile · ExamGenius AI',
        loadComponent: () => import('./features/profile/profile').then((m) => m.Profile),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
