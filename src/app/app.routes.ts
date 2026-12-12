import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';
import { adminGuard, permissionGuard } from './features/admin/admin-guard';
import { intoExamPage } from './features/catalog/exam-links';
import { toExamPage } from './features/catalog/exam-redirect';

/** A running set or test asks before it is left. */
const canLeave = (c: { canLeave?: () => boolean | Promise<boolean> } | null) => c?.canLeave?.() ?? true;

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
    // Full-length test: the whole screen, without the app's header and navigation.
    path: 'mock-tests/exam/:sessionId',
    title: 'Mock test · ExamGenius AI',
    canActivate: [authGuard],
    canDeactivate: [canLeave],
    loadComponent: () => import('./features/mock-test/mock-exam').then((m) => m.MockExamPage),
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
        // Pick an exam (where "My exam" goes before any exam was opened).
        path: 'exams',
        title: 'Choose exam · ExamGenius AI',
        loadComponent: () => import('./features/catalog/exam-picker').then((m) => m.ExamPicker),
      },
      // "My exam" and the old tab pages: always redirect to the exam page.
      { path: 'my-exam', canActivate: [toExamPage(null)], children: [] },
      { path: 'practice', pathMatch: 'full', canActivate: [toExamPage('practice')], children: [] },
      { path: 'notes', pathMatch: 'full', canActivate: [toExamPage('notes')], children: [] },
      { path: 'revision', pathMatch: 'full', canActivate: [toExamPage('revision')], children: [] },
      { path: 'mock-tests', pathMatch: 'full', canActivate: [toExamPage('mock')], children: [] },
      {
        path: 'exams/:category',
        title: 'Exams · ExamGenius AI',
        loadComponent: () => import('./features/catalog/category-exams').then((m) => m.CategoryExams),
      },
      {
        path: 'exams/:category/:examId',
        title: 'Syllabus · ExamGenius AI',
        loadComponent: () => import('./features/catalog/exam-syllabus').then((m) => m.ExamSyllabus),
        // Practice sets and chapter tests open in the page's right panel.
        children: [
          {
            path: 'practice/:topicId',
            title: 'Practice · ExamGenius AI',
            data: { embedded: true },
            canDeactivate: [canLeave],
            loadComponent: () => import('./features/practice/practice-page').then((m) => m.PracticePage),
          },
          {
            path: 'test/start',
            title: 'Instructions · ExamGenius AI',
            data: { embedded: true },
            loadComponent: () => import('./features/mock-test/mock-start').then((m) => m.MockStartPage),
          },
          {
            path: 'test/exam/:sessionId',
            title: 'Mock test · ExamGenius AI',
            data: { embedded: true },
            canDeactivate: [canLeave],
            loadComponent: () => import('./features/mock-test/mock-exam').then((m) => m.MockExamPage),
          },
          {
            path: 'test/result/:resultId',
            title: 'Mock test result · ExamGenius AI',
            data: { embedded: true },
            loadComponent: () => import('./features/mock-test/mock-result').then((m) => m.MockResultPage),
          },
        ],
      },
      // Before practice/:examId/:topicId, which would otherwise match these.
      {
        path: 'practice/learn',
        title: 'Learn mode · ExamGenius AI',
        loadComponent: () => import('./features/learn/learn-setup').then((m) => m.LearnSetupPage),
      },
      {
        path: 'practice/learn/:sessionId',
        title: 'Learn mode · ExamGenius AI',
        loadComponent: () => import('./features/learn/learn-session').then((m) => m.LearnSessionPage),
      },
      {
        path: 'library',
        title: 'My Library · ExamGenius AI',
        loadComponent: () => import('./features/library/library-home').then((m) => m.LibraryHomePage),
      },
      {
        path: 'library/practice/:setId',
        title: 'Practice again · ExamGenius AI',
        loadComponent: () => import('./features/library/library-practice').then((m) => m.LibraryPracticePage),
      },
      {
        path: 'library/:category',
        title: 'My Library · ExamGenius AI',
        loadComponent: () => import('./features/library/category-library').then((m) => m.CategoryLibraryPage),
      },
      {
        // Opens in the exam page (its own page only for an exam missing from the catalog).
        path: 'practice/:examId/:topicId',
        canActivate: [intoExamPage('practice')],
        canDeactivate: [canLeave],
        title: 'Practice · ExamGenius AI',
        loadComponent: () => import('./features/practice/practice-page').then((m) => m.PracticePage),
      },
      {
        // Notes with a chosen language / style (linked from the exam page's notes tab).
        path: 'notes/studio',
        title: 'AI Study Notes · ExamGenius AI',
        loadComponent: () => import('./features/notes/notes-studio').then((m) => m.NotesStudioPage),
      },
      {
        path: 'notes/saved',
        title: 'Notes · ExamGenius AI',
        loadComponent: () => import('./features/notes/notes-library').then((m) => m.NotesLibraryPage),
      },
      {
        path: 'notes/view/:id',
        title: 'Notes · ExamGenius AI',
        loadComponent: () => import('./features/notes/note-view').then((m) => m.NoteViewPage),
      },
      {
        path: 'notes/view/:id/revision',
        title: 'Revision · ExamGenius AI',
        data: { tool: 'revision' },
        loadComponent: () => import('./features/notes/note-tools').then((m) => m.NoteToolsPage),
      },
      {
        path: 'notes/:examId/:topicId',
        title: 'Notes · ExamGenius AI',
        loadComponent: () => import('./features/notes/topic-notes').then((m) => m.TopicNotesPage),
      },
      {
        // Search and unit-wise revision (linked from the exam page's revision tab).
        path: 'revision/browse',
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
        // Full-length tests; chapter tests open in the exam page.
        path: 'mock-tests/start',
        canActivate: [intoExamPage('test')],
        title: 'Instructions · ExamGenius AI',
        loadComponent: () => import('./features/mock-test/mock-start').then((m) => m.MockStartPage),
      },
      {
        path: 'mock-tests/result/:resultId',
        title: 'Mock test result · ExamGenius AI',
        loadComponent: () => import('./features/mock-test/mock-result').then((m) => m.MockResultPage),
      },
      {
        path: 'plans',
        title: 'ExamGenius Pro · ExamGenius AI',
        loadComponent: () => import('./features/plans/plans-page').then((m) => m.PlansPage),
      },
      {
        path: 'admin',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/admin/admin-shell').then((m) => m.AdminShell),
        children: [
          { path: '', title: 'Admin · ExamGenius AI', loadComponent: () => import('./features/admin/admin-dashboard').then((m) => m.AdminDashboardPage) },
          { path: 'content', title: 'Content generator · Admin · ExamGenius AI', canActivate: [permissionGuard('content')], loadComponent: () => import('./features/admin/admin-content').then((m) => m.AdminContentPage) },
          { path: 'review', title: 'Review / Publish · Admin · ExamGenius AI', canActivate: [permissionGuard('content')], loadComponent: () => import('./features/admin/admin-review').then((m) => m.AdminReviewPage) },
          { path: 'questions', title: 'Reported questions · Admin · ExamGenius AI', loadComponent: () => import('./features/admin/admin-questions').then((m) => m.AdminQuestionsPage) },
          { path: 'users', title: 'Users · Admin · ExamGenius AI', loadComponent: () => import('./features/admin/admin-users').then((m) => m.AdminUsersPage) },
          {
            path: 'mock-setup',
            loadComponent: () => import('./features/admin/admin-mock-setup').then((m) => m.AdminMockSetupPage),
            children: [
              { path: '', pathMatch: 'full', redirectTo: 'patterns' },
              { path: 'patterns', title: 'Exam patterns · Admin · ExamGenius AI', loadComponent: () => import('./features/admin/admin-patterns').then((m) => m.AdminPatternsPage) },
              { path: 'papers', title: 'Paper bank · Admin · ExamGenius AI', canActivate: [permissionGuard('papers')], loadComponent: () => import('./features/admin/admin-papers').then((m) => m.AdminPapersPage) },
              { path: 'papers/jobs', title: 'Paper jobs · Admin · ExamGenius AI', canActivate: [permissionGuard('papers')], loadComponent: () => import('./features/admin/admin-paper-jobs').then((m) => m.AdminPaperJobsPage) },
              { path: 'papers/automation', title: 'Paper automation · Admin · ExamGenius AI', canActivate: [permissionGuard('papers')], loadComponent: () => import('./features/admin/admin-paper-automation').then((m) => m.AdminPaperAutomationPage) },
              { path: 'papers/:paperId', title: 'Paper preview · Admin · ExamGenius AI', canActivate: [permissionGuard('papers')], loadComponent: () => import('./features/admin/admin-paper').then((m) => m.AdminPaperPage) },
            ],
          },
          // Old admin URLs.
          { path: 'activity', redirectTo: '' },
          { path: 'syllabus', redirectTo: 'content' },
          { path: 'syllabus/:examId/:subjectId', redirectTo: 'content' },
          { path: 'patterns', redirectTo: 'mock-setup/patterns' },
          { path: 'papers', redirectTo: 'mock-setup/papers' },
          { path: 'papers/jobs', redirectTo: 'mock-setup/papers/jobs' },
          { path: 'papers/automation', redirectTo: 'mock-setup/papers/automation' },
          { path: 'papers/:paperId', redirectTo: 'mock-setup/papers/:paperId' },
        ],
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
