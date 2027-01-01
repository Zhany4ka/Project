export const USERNAME_MIN_LENGTH = 2;
export const USERNAME_MAX_LENGTH = 32;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

// Letters and digits from any script, plus a few common account-name separators.
const USERNAME_PATTERN = /^[\p{L}\p{N}_.-]+$/u;

/**
 * Trims a raw username field without assuming that the value is a string.
 */
export function normalizeUsername(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Returns { valid, error } where error is a stable machine-readable code.
 */
export function validateUsername(value) {
  const username = normalizeUsername(value);
  if (!username) return { valid: false, error: 'username-required' };
  if (username.length < USERNAME_MIN_LENGTH) return { valid: false, error: 'username-too-short' };
  if (username.length > USERNAME_MAX_LENGTH) return { valid: false, error: 'username-too-long' };
  if (!USERNAME_PATTERN.test(username)) return { valid: false, error: 'username-invalid' };
  return { valid: true, error: null };
}

/**
 * Validates a new password and optionally rejects a password identical to the
 * account name it protects.
 */
export function validatePassword(password, username = '') {
  if (typeof password !== 'string' || password.trim().length === 0) {
    return { valid: false, error: 'password-required' };
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { valid: false, error: 'password-too-short' };
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return { valid: false, error: 'password-too-long' };
  }
  const normalizedUsername = normalizeUsername(username).toLowerCase();
  if (normalizedUsername && password.trim().toLowerCase() === normalizedUsername) {
    return { valid: false, error: 'password-same-as-username' };
  }
  return { valid: true, error: null };
}
