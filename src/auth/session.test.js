import {
  AUTH_STORAGE_KEY,
  USER_STORAGE_KEY,
  clearSession,
  readSession,
  saveSession,
} from './session';

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: jest.fn(key => (values.has(key) ? values.get(key) : null)),
    setItem: jest.fn((key, value) => values.set(key, String(value))),
    removeItem: jest.fn(key => values.delete(key)),
  };
}

beforeEach(() => {
  localStorage.clear();
});

describe('readSession', () => {
  it('returns a signed-out session when nothing is stored', () => {
    expect(readSession()).toEqual({ isAuthenticated: false, currentUser: '' });
  });

  it('restores a complete session', () => {
    localStorage.setItem(AUTH_STORAGE_KEY, 'true');
    localStorage.setItem(USER_STORAGE_KEY, 'Alice');
    expect(readSession()).toEqual({ isAuthenticated: true, currentUser: 'Alice' });
  });

  it('treats a stale flag without a user name as signed out', () => {
    localStorage.setItem(AUTH_STORAGE_KEY, 'true');
    expect(readSession()).toEqual({ isAuthenticated: false, currentUser: '' });

    localStorage.setItem(USER_STORAGE_KEY, '');
    expect(readSession()).toEqual({ isAuthenticated: false, currentUser: '' });
  });

  it('treats a user name without a true flag as signed out', () => {
    localStorage.setItem(AUTH_STORAGE_KEY, 'false');
    localStorage.setItem(USER_STORAGE_KEY, 'Alice');
    expect(readSession()).toEqual({ isAuthenticated: false, currentUser: '' });
  });

  it('returns a signed-out session when storage throws', () => {
    const storage = {
      getItem: () => { throw new Error('denied'); },
    };
    expect(readSession(storage)).toEqual({ isAuthenticated: false, currentUser: '' });
  });
});

describe('saveSession', () => {
  it('stores the trimmed user name and the flag', () => {
    const storage = createStorage();
    expect(saveSession('  Alice  ', storage)).toBe(true);
    expect(storage.setItem).toHaveBeenCalledWith(AUTH_STORAGE_KEY, 'true');
    expect(storage.setItem).toHaveBeenCalledWith(USER_STORAGE_KEY, 'Alice');
  });

  it('refuses empty or non-string user names', () => {
    const storage = createStorage();
    expect(saveSession('   ', storage)).toBe(false);
    expect(saveSession(null, storage)).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('returns false when the browser refuses to write', () => {
    const storage = {
      getItem: () => null,
      setItem: () => { throw new Error('quota'); },
      removeItem: jest.fn(),
    };
    expect(saveSession('Alice', storage)).toBe(false);
  });
});

describe('clearSession', () => {
  it('removes both session keys', () => {
    localStorage.setItem(AUTH_STORAGE_KEY, 'true');
    localStorage.setItem(USER_STORAGE_KEY, 'Alice');
    clearSession();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(USER_STORAGE_KEY)).toBeNull();
  });

  it('does not throw when storage is unavailable', () => {
    const storage = {
      removeItem: () => { throw new Error('denied'); },
    };
    expect(() => clearSession(storage)).not.toThrow();
  });
});
