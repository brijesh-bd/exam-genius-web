import { provideHttpClient, withInterceptors, HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { User } from '../api/api.models';
import { authInterceptor } from './auth.interceptor';
import { safeReturnUrl } from './auth.guards';
import { AuthService } from './auth.service';
import { TOKEN_KEY } from './token-storage';

const user: User = {
  id: 'u1', name: 'Asha', mobile: '9876543210', email: null, targetExamId: 'rrb_ntpc',
  role: 'user', permissions: [], isAdmin: false, isSuperAdmin: false,
};

describe('auth', () => {
  let http: HttpTestingController;
  let auth: AuthService;
  let client: HttpClient;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    client = TestBed.inject(HttpClient);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  function signIn(remember: boolean) {
    auth.login(' 9876543210 ', 'pw', remember).subscribe();
    const req = http.expectOne('/api/v1/auth/login');
    expect(req.request.body).toEqual({ identifier: '9876543210', password: 'pw' });
    req.flush({ token: 'T1', user });
  }

  it('login stores the token per "remember me" and sets the user', () => {
    signIn(true);
    expect(localStorage.getItem(TOKEN_KEY)).toBe('T1');
    expect(auth.user()?.name).toBe('Asha');
  });

  it('adds the bearer token to API calls only', () => {
    signIn(false);
    client.get('/api/v1/exams').subscribe();
    expect(http.expectOne('/api/v1/exams').request.headers.get('Authorization')).toBe('Bearer T1');
    client.get('https://example.com/api/v1/x').subscribe();
    expect(http.expectOne('https://example.com/api/v1/x').request.headers.has('Authorization')).toBe(false);
  });

  it('a 401 on an API call clears the session and goes to /login', () => {
    signIn(true);
    client.get('/api/v1/stats').subscribe({ error: () => undefined });
    http.expectOne('/api/v1/stats').flush({ error: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.user()).toBeNull();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], expect.anything());
  });

  it('a 401 from login (bad password) does not trigger the session-expired flow', () => {
    auth.login('9876543210', 'bad', false).subscribe({ error: () => undefined });
    http.expectOne('/api/v1/auth/login').flush({ error: 'Invalid' }, { status: 401, statusText: 'Unauthorized' });
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('logout clears both stores', () => {
    signIn(true);
    sessionStorage.setItem(TOKEN_KEY, 'stale');
    auth.logout();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(auth.getToken()).toBeNull();
  });

  it('restoreSession loads the user, and drops a rejected token', async () => {
    localStorage.setItem(TOKEN_KEY, 'T2');
    const ok = auth.restoreSession();
    http.expectOne('/api/v1/auth/me').flush({ user });
    await ok;
    expect(auth.isAuthenticated()).toBe(true);

    const bad = auth.restoreSession();
    http.expectOne('/api/v1/auth/me').flush({ error: 'x' }, { status: 401, statusText: 'Unauthorized' });
    await bad;
    expect(auth.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('restoreSession keeps the token when the server is unreachable', async () => {
    localStorage.setItem(TOKEN_KEY, 'T3');
    const p = auth.restoreSession();
    http.expectOne('/api/v1/auth/me').error(new ProgressEvent('error'));
    await p;
    expect(auth.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(TOKEN_KEY)).toBe('T3');
  });
});

describe('safeReturnUrl', () => {
  it('only allows same-app paths', () => {
    expect(safeReturnUrl('/practice?x=1')).toBe('/practice?x=1');
    for (const bad of [null, '', 'https://evil.com', '//evil.com', '/\\evil.com', 'javascript:alert(1)']) {
      expect(safeReturnUrl(bad)).toBe('/');
    }
  });
});
