import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';
import { adminGuard, permissionGuard } from './features/admin/admin-guard';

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
        path: 'practice/:examId/:topicId',
        title: 'Practice · ExamGenius AI',
        loadComponent: () => import('./features/practice/practice-page').then((m) => m.PracticePage),
      },
      {
        path: 'notes',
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
          { path: 'users', title: 'Users · Admin · ExamGenius AI', loadComponent: () => import('./features/admin/admin-users').then((m) => m.AdminUsersPage) },
          { path: 'activity', title: 'Activity · Admin · ExamGenius AI', loadComponent: () => import('./features/admin/admin-activity').then((m) => m.AdminActivityPage) },
          { path: 'papers', title: 'Paper bank · Admin · ExamGenius AI', canActivate: [permissionGuard('papers')], loadComponent: () => import('./features/admin/admin-papers').then((m) => m.AdminPapersPage) },
          { path: 'papers/jobs', title: 'Paper jobs · Admin · ExamGenius AI', canActivate: [permissionGuard('papers')], loadComponent: () => import('./features/admin/admin-paper-jobs').then((m) => m.AdminPaperJobsPage) },
          { path: 'papers/automation', title: 'Paper automation · Admin · ExamGenius AI', canActivate: [permissionGuard('papers')], loadComponent: () => import('./features/admin/admin-paper-automation').then((m) => m.AdminPaperAutomationPage) },
          { path: 'papers/:paperId', title: 'Paper preview · Admin · ExamGenius AI', canActivate: [permissionGuard('papers')], loadComponent: () => import('./features/admin/admin-paper').then((m) => m.AdminPaperPage) },
          { path: 'syllabus', title: 'Syllabus audit · Admin · ExamGenius AI', loadComponent: () => import('./features/admin/admin-audit').then((m) => m.AdminAuditPage) },
          { path: 'syllabus/:examId/:subjectId', title: 'Syllabus audit · Admin · ExamGenius AI', loadComponent: () => import('./features/admin/admin-audit-detail').then((m) => m.AdminAuditDetailPage) },
          { path: 'questions', title: 'Reported questions · Admin · ExamGenius AI', loadComponent: () => import('./features/admin/admin-questions').then((m) => m.AdminQuestionsPage) },
          { path: 'patterns', title: 'Exam patterns · Admin · ExamGenius AI', loadComponent: () => import('./features/admin/admin-patterns').then((m) => m.AdminPatternsPage) },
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
