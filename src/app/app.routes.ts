import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Sign in · ExamGenius AI',
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  {
    path: 'forgot-password',
    canActivate: [guestGuard],
    title: 'Forgot password · ExamGenius AI',
    loadComponent: () => import('./features/auth/forgot-password').then((m) => m.ForgotPassword),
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
      {
        path: 'notes',
        title: 'Notes · ExamGenius AI',
        loadComponent: () => import('./features/notes/notes-library').then((m) => m.NotesLibraryPage),
      },
      {
        path: 'notes/view/:id',
        title: 'Notes · ExamGenius AI',
        loadComponent: () => import('./features/notes/note-view').then((m) => m.NoteViewPage),
      },
      {
        path: 'notes/:examId/:topicId',
        title: 'Notes · ExamGenius AI',
        loadComponent: () => import('./features/notes/topic-notes').then((m) => m.TopicNotesPage),
      },
      {
        path: 'revision',
        title: 'Quick Revision · ExamGenius AI',
        loadComponent: () => import('./features/revision/revision-home').then((m) => m.RevisionHomePage),
      },
      {
        path: 'revision/saved',
        title: 'Quick Revision · ExamGenius AI',
        loadComponent: () => import('./features/revision/revision-library').then((m) => m.RevisionLibraryPage),
      },
      {
        path: 'revision/:examId/:itemId',
        title: 'Quick Revision · ExamGenius AI',
        loadComponent: () => import('./features/revision/revision-reader').then((m) => m.RevisionReaderPage),
      },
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
