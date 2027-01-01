import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  normalizeUsername,
  validatePassword,
  validateUsername,
} from './validation';

describe('normalizeUsername', () => {
  it('trims surrounding whitespace', () => {
    expect(normalizeUsername('  Alice  ')).toBe('Alice');
  });

  it('returns an empty string for non-string input', () => {
    expect(normalizeUsername(null)).toBe('');
    expect(normalizeUsername(undefined)).toBe('');
    expect(normalizeUsername(42)).toBe('');
  });
});

describe('validateUsername', () => {
  it.each(['Alice', '  Bob  ', 'user.name-1_2', 'Алиса', '用户42'])('accepts %p', username => {
    expect(validateUsername(username)).toEqual({ valid: true, error: null });
  });

  it('requires a username', () => {
    expect(validateUsername('')).toEqual({ valid: false, error: 'username-required' });
    expect(validateUsername('   ')).toEqual({ valid: false, error: 'username-required' });
  });

  it('enforces the minimum length after trimming', () => {
    expect(validateUsername('A')).toEqual({ valid: false, error: 'username-too-short' });
    expect(USERNAME_MIN_LENGTH).toBe(2);
    expect(validateUsername('Al')).toEqual({ valid: true, error: null });
  });

  it('enforces the maximum length', () => {
    const name = 'a'.repeat(USERNAME_MAX_LENGTH);
    expect(validateUsername(name)).toEqual({ valid: true, error: null });
    expect(validateUsername(name + 'a')).toEqual({ valid: false, error: 'username-too-long' });
  });

  it.each(['bad name', 'bad/name', 'bad:name', 'bad@name', 'a\tb', '<script>'])(
    'rejects %p',
    username => {
      expect(validateUsername(username)).toEqual({ valid: false, error: 'username-invalid' });
    },
  );
});

describe('validatePassword', () => {
  it('accepts a sufficiently long password', () => {
    expect(validatePassword('sample-password')).toEqual({ valid: true, error: null });
  });

  it('requires a non-blank password', () => {
    expect(validatePassword('')).toEqual({ valid: false, error: 'password-required' });
    expect(validatePassword('        ')).toEqual({ valid: false, error: 'password-required' });
    expect(validatePassword(null)).toEqual({ valid: false, error: 'password-required' });
  });

  it('enforces the minimum and maximum length', () => {
    expect(validatePassword('a'.repeat(PASSWORD_MIN_LENGTH - 1))).toEqual({
      valid: false,
      error: 'password-too-short',
    });
    expect(validatePassword('a'.repeat(PASSWORD_MIN_LENGTH))).toEqual({ valid: true, error: null });
    expect(validatePassword('a'.repeat(PASSWORD_MAX_LENGTH))).toEqual({ valid: true, error: null });
    expect(validatePassword('a'.repeat(PASSWORD_MAX_LENGTH + 1))).toEqual({
      valid: false,
      error: 'password-too-long',
    });
  });

  it('rejects a password equal to the username regardless of case', () => {
    expect(validatePassword('AliceExample', 'AliceExample')).toEqual({
      valid: false,
      error: 'password-same-as-username',
    });
    expect(validatePassword('aliceexample', '  AliceExample  ')).toEqual({
      valid: false,
      error: 'password-same-as-username',
    });
    expect(validatePassword('AliceExample-2', 'AliceExample')).toEqual({ valid: true, error: null });
  });

  it('reports the length problem first when the password is also too short', () => {
    expect(validatePassword('Alice', 'Alice')).toEqual({
      valid: false,
      error: 'password-too-short',
    });
  });
});
