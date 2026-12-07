import { Routes } from '@angular/router';
import { authGuard, examSelectedGuard, guestGuard } from './core/auth/auth.guards';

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
        path: 'exam',
        title: 'Choose your exam · ExamGenius AI',
        loadComponent: () => import('./features/exam/exam-select').then((m) => m.ExamSelect),
      },
      {
        // Everything else needs a target exam (first-time users go to /exam).
        path: '',
        canActivate: [examSelectedGuard],
        children: [
          {
            path: '',
            pathMatch: 'full',
            title: 'Home · ExamGenius AI',
            loadComponent: () => import('./features/home/home').then((m) => m.Home),
          },
          {
            path: 'subjects/:subjectId',
            title: 'Topics · ExamGenius AI',
            loadComponent: () => import('./features/subject/subject-topics').then((m) => m.SubjectTopics),
          },
          { path: 'practice', title: 'Practice · ExamGenius AI', ...comingSoon('page.practice', 'pencil') },
          { path: 'practice/:topicId', title: 'Practice · ExamGenius AI', ...comingSoon('page.practice', 'pencil') },
          { path: 'notes', title: 'Notes · ExamGenius AI', ...comingSoon('page.notes', 'fileText') },
          { path: 'notes/:topicId', title: 'Notes · ExamGenius AI', ...comingSoon('page.notes', 'fileText') },
          { path: 'mock-tests', title: 'Mock Tests · ExamGenius AI', ...comingSoon('page.mock', 'clipboard') },
          {
            path: 'profile',
            title: 'Profile · ExamGenius AI',
            loadComponent: () => import('./features/profile/profile').then((m) => m.Profile),
          },
        ],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
