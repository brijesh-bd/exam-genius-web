import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { ActivityApi, RecentActivity } from '../../core/api/activity.service';
import { EN, HI, I18nKey } from '../../core/i18n/i18n';
import { RecentActivityList, activityTitle, splitLink, statusText, timeAgo } from './recent-activity';

const fill = (dict: Record<string, string>) => (key: I18nKey, p: Record<string, string | number> = {}) =>
  dict[key].replace(/\{(\w+)\}/g, (_, k: string) => String(p[k] ?? ''));
const en = fill(EN);
const hi = fill(HI);

const practice: RecentActivity = {
  key: 'practice:rrb_ntpc:n1', type: 'practice', examId: 'rrb_ntpc', examName: 'RRB NTPC', subjectName: 'Maths',
  title: 'Percentage basics', titleHi: 'प्रतिशत मूल बातें',
  status: { state: 'in_progress', kind: 'stopped', answered: 6, total: 10 },
  at: new Date(Date.now() - 2 * 3600_000).toISOString(),
  link: '/practice/rrb_ntpc/n1?scope=node&subject=maths&resume=s1',
};
const note: RecentActivity = {
  ...practice, key: 'notes:rrb_ntpc:percentage', type: 'notes', title: 'Percentage', titleHi: null,
  status: { state: 'done', kind: 'read' }, link: '/notes/view/abc',
};

describe('recent activity helpers', () => {
  it('builds status texts in both languages', () => {
    expect(statusText(practice, en)).toBe('Stopped at 6/10');
    expect(statusText(practice, hi)).toBe('6/10 पर रुका');
    expect(statusText(note, hi)).toBe('पढ़ लिया');
    expect(statusText({ ...note, status: { state: 'done', kind: 'scored', score: 18, maxScore: 25 } }, hi)).toBe('स्कोर 18/25');
  });
  it('names items in the UI language; a full mock by exam', () => {
    expect(activityTitle(practice, en, 'hi')).toBe('प्रतिशत मूल बातें');
    expect(activityTitle(practice, en, 'en')).toBe('Percentage basics');
    expect(activityTitle({ ...note, type: 'mock', title: null }, en, 'en')).toBe('RRB NTPC Full Mock Test');
  });
  it('splits links and formats relative time', () => {
    expect(splitLink(practice.link)).toEqual({ path: '/practice/rrb_ntpc/n1', queryParams: { scope: 'node', subject: 'maths', resume: 's1' } });
    expect(splitLink('/notes/view/abc')).toEqual({ path: '/notes/view/abc', queryParams: {} });
    const now = Date.now();
    expect(timeAgo(new Date(now - 2 * 3600_000).toISOString(), 'en', now)).toBe('2 hours ago');
    expect(timeAgo(new Date(now - 2 * 3600_000).toISOString(), 'hi', now)).toBe('2 घंटे पहले');
  });
});

describe('RecentActivityList', () => {
  function render(items: Observable<RecentActivity[]>): HTMLElement {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ActivityApi, useValue: { recent: () => items } }] });
    const f = TestBed.createComponent(RecentActivityList);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  }

  it('renders nothing for a new student, on error or while loading', () => {
    expect(render(of([])).textContent?.trim()).toBe('');
    expect(document.querySelector('app-recent-activity section')).toBeNull();
    TestBed.resetTestingModule();
    expect(render(throwError(() => new Error('down'))).querySelector('section')).toBeNull();
    TestBed.resetTestingModule();
    expect(render(new Observable<RecentActivity[]>()).querySelector('section')).toBeNull();
  });

  it('shows each item with its line, status, button and direct link', () => {
    const el = render(of([practice, note]));
    const rows = el.querySelectorAll('a.row');
    expect(rows.length).toBe(2);
    expect(rows[0].getAttribute('href')).toBe('/practice/rrb_ntpc/n1?scope=node&subject=maths&resume=s1');
    expect(rows[0].textContent).toContain('Percentage basics');
    expect(rows[0].textContent).toContain('RRB NTPC · Maths · 2 hours ago');
    expect(rows[0].textContent).toContain('Stopped at 6/10');
    expect(rows[0].querySelector('.cta')?.textContent).toContain('Continue');
    expect(rows[1].getAttribute('href')).toBe('/notes/view/abc');
    expect(rows[1].querySelector('.cta')?.textContent).toContain('Review again');
  });
});
