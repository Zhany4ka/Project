import {
  countLegacyCredentials,
  credentialKey,
  loginUser,
  registerUser,
} from './authService';
import {
  PBKDF2_ITERATIONS,
  createPasswordRecord,
  isPasswordRecord,
  parsePasswordRecord,
  verifyPassword,
} from './passwordHash';

const PASSWORD = 'sample-password';

beforeEach(() => {
  localStorage.clear();
});

describe('registerUser', () => {
  it('stores a PBKDF2 record instead of the password', async () => {
    const result = await registerUser('Alice', PASSWORD);
    expect(result).toEqual({ ok: true, error: null, username: 'Alice' });

    const stored = localStorage.getItem('user_Alice');
    expect(isPasswordRecord(stored)).toBe(true);
    expect(stored).not.toContain(PASSWORD);
    await expect(verifyPassword(PASSWORD, stored)).resolves.toBe(true);
  });

  it('trims the username before storing it', async () => {
    await registerUser('  Alice  ', PASSWORD);
    expect(localStorage.getItem('user_Alice')).not.toBeNull();
    expect(localStorage.getItem('user_  Alice  ')).toBeNull();
  });

  it('accepts user names outside the Latin alphabet', async () => {
    const result = await registerUser('Алиса', PASSWORD);
    expect(result.ok).toBe(true);
    expect(isPasswordRecord(localStorage.getItem('user_Алиса'))).toBe(true);
  });

  it.each([
    ['', PASSWORD, 'username-required'],
    ['A', PASSWORD, 'username-too-short'],
    ['a'.repeat(33), PASSWORD, 'username-too-long'],
    ['bad name', PASSWORD, 'username-invalid'],
    ['Alice', '', 'password-required'],
    ['Alice', 'short', 'password-too-short'],
    ['Alice', 'a'.repeat(129), 'password-too-long'],
    ['AliceExample', 'AliceExample', 'password-same-as-username'],
  ])('rejects invalid input (%s / %s)', async (username, password, error) => {
    const result = await registerUser(username, password);
    expect(result).toEqual({ ok: false, error });
    expect(localStorage.length).toBe(0);
  });

  it('rejects a user name that is already registered', async () => {
    await registerUser('Alice', PASSWORD);
    const before = localStorage.getItem('user_Alice');

    const result = await registerUser(' Alice ', 'another-password');
    expect(result).toEqual({ ok: false, error: 'username-taken' });
    expect(localStorage.getItem('user_Alice')).toBe(before);
  });

  it('treats a legacy plain-text account as an existing user name', async () => {
    localStorage.setItem('user_Alice', 'old-password');
    const result = await registerUser('Alice', 'another-password');
    expect(result).toEqual({ ok: false, error: 'username-taken' });
    expect(localStorage.getItem('user_Alice')).toBe('old-password');
  });

  it('reports unavailable storage without throwing', async () => {
    const storage = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    await expect(registerUser('Alice', PASSWORD, storage)).resolves.toEqual({
      ok: false, error: 'storage-unavailable',
    });
  });

  it('reports unavailable storage when reading fails', async () => {
    const storage = { getItem: () => { throw new Error('denied'); }, setItem: jest.fn() };
    await expect(registerUser('Alice', PASSWORD, storage)).resolves.toEqual({
      ok: false, error: 'storage-unavailable',
    });
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('does not overwrite an account created while hashing was in progress', async () => {
    const values = new Map();
    let reads = 0;
    const storage = {
      getItem: key => {
        reads += 1;
        if (reads === 1) return null;
        return values.has(key) ? values.get(key) : 'other-record';
      },
      setItem: (key, value) => values.set(key, value),
    };
    const result = await registerUser('Alice', PASSWORD, storage);
    expect(result).toEqual({ ok: false, error: 'username-taken' });
    expect(values.size).toBe(0);
  });

  it('never stores a plain-text password when Web Crypto is unavailable', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined });
    try {
      const result = await registerUser('Alice', PASSWORD);
      expect(result).toEqual({ ok: false, error: 'crypto-unavailable' });
      expect(localStorage.getItem('user_Alice')).toBeNull();
    } finally {
      Object.defineProperty(globalThis, 'crypto', descriptor);
    }
  });
});

describe('loginUser', () => {
  it('accepts the registered password', async () => {
    await registerUser('Alice', PASSWORD);
    await expect(loginUser('Alice', PASSWORD)).resolves.toEqual({
      ok: true, error: null, username: 'Alice', migrated: false,
    });
  });

  it('trims the username on login', async () => {
    await registerUser('Alice', PASSWORD);
    const result = await loginUser('  Alice  ', PASSWORD);
    expect(result.ok).toBe(true);
    expect(result.username).toBe('Alice');
  });

  it('rejects a wrong password and keeps the record intact', async () => {
    await registerUser('Alice', PASSWORD);
    const before = localStorage.getItem('user_Alice');
    await expect(loginUser('Alice', 'wrong-password')).resolves.toEqual({
      ok: false, error: 'invalid-credentials',
    });
    expect(localStorage.getItem('user_Alice')).toBe(before);
  });

  it('gives the same error for an unknown user', async () => {
    await expect(loginUser('Nobody', PASSWORD)).resolves.toEqual({
      ok: false, error: 'invalid-credentials',
    });
  });

  it.each([
    ['', PASSWORD, 'username-required'],
    ['   ', PASSWORD, 'username-required'],
    ['Alice', '', 'password-required'],
    ['Alice', null, 'password-required'],
  ])('reports missing fields (%p / %p)', async (username, password, error) => {
    await expect(loginUser(username, password)).resolves.toEqual({ ok: false, error });
  });

  it('reports unavailable storage without throwing', async () => {
    const storage = { getItem: () => { throw new Error('denied'); }, setItem: jest.fn() };
    await expect(loginUser('Alice', PASSWORD, storage)).resolves.toEqual({
      ok: false, error: 'storage-unavailable',
    });
  });

  it('verifies records that use a custom iteration count', async () => {
    const record = await createPasswordRecord(PASSWORD, 1500);
    localStorage.setItem('user_Alice', record);
    await expect(loginUser('Alice', PASSWORD)).resolves.toMatchObject({ ok: true });
  });

  it('upgrades a valid record that uses fewer iterations than the current policy', async () => {
    const oldRecord = await createPasswordRecord(PASSWORD, 1500);
    localStorage.setItem('user_Alice', oldRecord);

    const result = await loginUser('Alice', PASSWORD);
    expect(result).toEqual({ ok: true, error: null, username: 'Alice', migrated: false });

    const newRecord = localStorage.getItem('user_Alice');
    expect(newRecord).not.toBe(oldRecord);
    expect(parsePasswordRecord(newRecord).iterations).toBe(PBKDF2_ITERATIONS);
    await expect(verifyPassword(PASSWORD, newRecord)).resolves.toBe(true);
  });

  it('still logs in with the old record when the upgrade cannot be saved', async () => {
    const oldRecord = await createPasswordRecord(PASSWORD, 1500);
    const storage = {
      getItem: key => (key === credentialKey('Alice') ? oldRecord : null),
      setItem: () => { throw new Error('quota'); },
    };

    await expect(loginUser('Alice', PASSWORD, storage)).resolves.toEqual({
      ok: true, error: null, username: 'Alice', migrated: false,
    });
  });

  it('does not rewrite a record that already uses the current iteration count', async () => {
    const record = await createPasswordRecord(PASSWORD);
    localStorage.setItem('user_Alice', record);

    await expect(loginUser('Alice', PASSWORD)).resolves.toMatchObject({ ok: true });
    expect(localStorage.getItem('user_Alice')).toBe(record);
  });

  it('rejects a corrupted PBKDF2 record', async () => {
    localStorage.setItem('user_Alice', 'pbkdf2-sha256$not-a-number$c2FsdA==$aGFzaA==');
    await expect(loginUser('Alice', PASSWORD)).resolves.toEqual({
      ok: false, error: 'invalid-credentials',
    });
  });
});

describe('legacy plain-text credentials', () => {
  it('migrates a correct legacy password to a salted record on login', async () => {
    localStorage.setItem('user_Example', PASSWORD);

    const first = await loginUser('Example', PASSWORD);
    expect(first).toEqual({ ok: true, error: null, username: 'Example', migrated: true });

    const stored = localStorage.getItem('user_Example');
    expect(isPasswordRecord(stored)).toBe(true);
    expect(stored).not.toContain(PASSWORD);
    await expect(verifyPassword(PASSWORD, stored)).resolves.toBe(true);

    const second = await loginUser('Example', PASSWORD);
    expect(second).toEqual({ ok: true, error: null, username: 'Example', migrated: false });
  });

  it('does not touch the legacy value when the password is wrong', async () => {
    localStorage.setItem('user_Example', PASSWORD);
    await expect(loginUser('Example', 'wrong-password')).resolves.toEqual({
      ok: false, error: 'invalid-credentials',
    });
    expect(localStorage.getItem('user_Example')).toBe(PASSWORD);
  });

  it('does not store plain text when hashing is unavailable during migration', async () => {
    localStorage.setItem('user_Example', PASSWORD);
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined });
    try {
      await expect(loginUser('Example', PASSWORD)).resolves.toEqual({
        ok: false, error: 'crypto-unavailable',
      });
      expect(localStorage.getItem('user_Example')).toBe(PASSWORD);
    } finally {
      Object.defineProperty(globalThis, 'crypto', descriptor);
    }
  });

  it('reports a storage failure during migration', async () => {
    const storage = {
      getItem: key => (key === credentialKey('Example') ? PASSWORD : null),
      setItem: () => { throw new Error('quota'); },
    };
    await expect(loginUser('Example', PASSWORD, storage)).resolves.toEqual({
      ok: false, error: 'storage-unavailable',
    });
  });
});

describe('countLegacyCredentials', () => {
  it('returns zero for an empty storage', () => {
    expect(countLegacyCredentials()).toBe(0);
  });

  it('counts only plain-text user credentials', async () => {
    localStorage.setItem('user_Alice', 'legacy-password');
    localStorage.setItem('user_Bob', await createPasswordRecord(PASSWORD, 1000));
    localStorage.setItem('user_Carol', 'another-legacy-password');
    localStorage.setItem('isAuthenticated', 'true');
    localStorage.setItem('all_messages', '[]');
    localStorage.setItem('theme', 'plain-text-value');

    expect(countLegacyCredentials()).toBe(2);
  });

  it('ignores empty legacy values that cannot be used to log in', () => {
    localStorage.setItem('user_Alice', '');
    expect(countLegacyCredentials()).toBe(0);
  });

  it('drops to zero after the legacy accounts are migrated', async () => {
    localStorage.setItem('user_Alice', 'legacy-password');
    expect(countLegacyCredentials()).toBe(1);

    await loginUser('Alice', 'legacy-password');

    expect(countLegacyCredentials()).toBe(0);
  });

  it('returns zero when storage cannot be enumerated', () => {
    const storage = {
      get length() { throw new Error('denied'); },
    };
    expect(countLegacyCredentials(storage)).toBe(0);
  });
});
