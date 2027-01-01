import { AUTH_ERROR_MESSAGES, AUTH_FALLBACK_MESSAGE, authErrorMessage } from './messages';

describe('authErrorMessage', () => {
  it('returns a human-readable Russian message for every known code', () => {
    Object.entries(AUTH_ERROR_MESSAGES).forEach(([code, message]) => {
      expect(authErrorMessage(code)).toBe(message);
      expect(message).not.toBe(code);
      expect(message.length).toBeGreaterThan(5);
    });
  });

  it('uses the same generic message for wrong passwords and unknown accounts', () => {
    expect(authErrorMessage('invalid-credentials')).toBe('Неправильный логин или пароль.');
  });

  it('explains how to fix a missing Web Crypto API', () => {
    expect(authErrorMessage('crypto-unavailable')).toMatch(/HTTPS|localhost/);
  });

  it('falls back for unknown or missing codes', () => {
    expect(authErrorMessage('something-new')).toBe(AUTH_FALLBACK_MESSAGE);
    expect(authErrorMessage(undefined)).toBe(AUTH_FALLBACK_MESSAGE);
    expect(authErrorMessage('')).toBe(AUTH_FALLBACK_MESSAGE);
  });
});
