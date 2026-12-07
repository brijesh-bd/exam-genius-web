import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { User } from '../core/api/api.models';
import { hasActivity } from '../core/api/dashboard.service';
import { examSelectedGuard } from '../core/auth/auth.guards';
import { AuthService } from '../core/auth/auth.service';
import { LanguageService } from '../core/i18n/language.service';
import { maskMobile } from './profile/profile';
import { filterTopics } from './subject/subject-topics';

describe('maskMobile', () => {
  it('shows only the last 4 digits', () => {
    expect(maskMobile('9876543210')).toBe('••••••3210');
    expect(maskMobile('')).toBe('');
    expect(maskMobile(null)).toBe('');
  });
});

describe('filterTopics', () => {
  const topics = [
    { id: 'quant.percentage', name: 'Percentage' },
    { id: 'quant.ratio', name: 'Ratio & Proportion' },
  ];
  it('matches case-insensitively and returns all for an empty query', () => {
    expect(filterTopics(topics, 'RATIO').map((t) => t.id)).toEqual(['quant.ratio']);
    expect(filterTopics(topics, '  ')).toHaveLength(2);
    expect(filterTopics(topics, 'zzz')).toEqual([]);
  });
});

describe('hasActivity', () => {
  const base = { targetExamId: 'x', questionsGenerated: 0, generations: 0, testsTaken: 0, accuracy: 0, avgScore: 0, recentResults: [], unreadNotifications: 0 };
  it('is false for a new user and true once there is activity', () => {
    expect(hasActivity(base)).toBe(false);
    expect(hasActivity({ ...base, testsTaken: 1 })).toBe(true);
    expect(hasActivity({ ...base, questionsGenerated: 5 })).toBe(true);
  });
});

describe('examSelectedGuard', () => {
  const run = (user: Partial<User> | null) => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), { provide: AuthService, useValue: { user: () => user } }],
    });
    return TestBed.runInInjectionContext(() =>
      examSelectedGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
  };

  it('lets users with a target exam through', () => {
    expect(run({ targetExamId: 'ssc_cgl' })).toBe(true);
  });

  it('sends first-time users to /exam', () => {
    const result = run({ targetExamId: '' });
    expect(result instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/exam');
  });
});

describe('LanguageService.t params', () => {
  it('fills placeholders', () => {
    const i18n = TestBed.inject(LanguageService);
    i18n.set('en');
    expect(i18n.t('home.topicCount', { n: 12 })).toBe('12 topics');
    i18n.set('hi');
    expect(i18n.t('home.topicCount', { n: 12 })).toBe('12 टॉपिक');
  });
});
