import { TOKEN_KEY, TokenStorage } from './token-storage';

describe('TokenStorage', () => {
  const store = new TokenStorage();
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('remember me -> localStorage only', () => {
    store.set('abc', true);
    expect(localStorage.getItem(TOKEN_KEY)).toBe('abc');
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(store.get()).toBe('abc');
  });

  it('no remember me -> sessionStorage only', () => {
    store.set('abc', false);
    expect(sessionStorage.getItem(TOKEN_KEY)).toBe('abc');
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('switching mode removes the old copy', () => {
    store.set('old', true);
    store.set('new', false);
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(store.get()).toBe('new');
  });

  it('clear removes both', () => {
    localStorage.setItem(TOKEN_KEY, 'a');
    sessionStorage.setItem(TOKEN_KEY, 'b');
    store.clear();
    expect(store.get()).toBeNull();
  });
});
