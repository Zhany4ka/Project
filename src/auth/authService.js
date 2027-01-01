import {
  PBKDF2_ITERATIONS,
  constantTimeEqual,
  createPasswordRecord,
  isPasswordRecord,
  parsePasswordRecord,
  verifyPassword,
} from './passwordHash';
import { normalizeUsername, validatePassword, validateUsername } from './validation';

export const CREDENTIAL_KEY_PREFIX = 'user_';

export function credentialKey(username) {
  return `${CREDENTIAL_KEY_PREFIX}${username}`;
}

function defaultStorage() {
  return typeof globalThis !== 'undefined' ? globalThis.localStorage : undefined;
}

function legacySecretMatches(stored, password) {
  try {
    const left = new TextEncoder().encode(stored);
    const right = new TextEncoder().encode(password);
    return constantTimeEqual(left, right);
  } catch {
    return false;
  }
}

/**
 * Registers a new local account. The password is stored only as a salted
 * PBKDF2 record; nothing is written when hashing or storage fails.
 *
 * Resolves to { ok: true, username } or { ok: false, error: <code> }.
 */
export async function registerUser(rawUsername, password, storage = defaultStorage()) {
  const username = normalizeUsername(rawUsername);
  const usernameCheck = validateUsername(username);
  if (!usernameCheck.valid) return { ok: false, error: usernameCheck.error };

  const passwordCheck = validatePassword(password, username);
  if (!passwordCheck.valid) return { ok: false, error: passwordCheck.error };

  const key = credentialKey(username);
  try {
    if (storage.getItem(key) !== null) {
      return { ok: false, error: 'username-taken' };
    }
  } catch {
    return { ok: false, error: 'storage-unavailable' };
  }

  let record;
  try {
    record = await createPasswordRecord(password);
  } catch {
    // Never fall back to storing the password itself.
    return { ok: false, error: 'crypto-unavailable' };
  }

  // Hashing is asynchronous: make sure the name was not taken in the meantime.
  try {
    if (storage.getItem(key) !== null) {
      return { ok: false, error: 'username-taken' };
    }
    storage.setItem(key, record);
  } catch {
    return { ok: false, error: 'storage-unavailable' };
  }

  return { ok: true, error: null, username };
}

/**
 * Verifies credentials for a local account.
 *
 * Accounts created by older versions stored the password in plain text under
 * the same key. Such a value is accepted once, immediately replaced with a
 * PBKDF2 record and reported through `migrated: true`.
 *
 * Resolves to { ok: true, username, migrated } or { ok: false, error: <code> }.
 */
export async function loginUser(rawUsername, password, storage = defaultStorage()) {
  const username = normalizeUsername(rawUsername);
  if (!username) return { ok: false, error: 'username-required' };
  if (typeof password !== 'string' || password.length === 0) {
    return { ok: false, error: 'password-required' };
  }

  const key = credentialKey(username);
  let stored;
  try {
    stored = storage.getItem(key);
  } catch {
    return { ok: false, error: 'storage-unavailable' };
  }

  // An unknown user and a wrong password deliberately share one error code.
  if (typeof stored !== 'string' || stored.length === 0) {
    return { ok: false, error: 'invalid-credentials' };
  }

  if (isPasswordRecord(stored)) {
    let valid;
    try {
      valid = await verifyPassword(password, stored);
    } catch {
      return { ok: false, error: 'crypto-unavailable' };
    }
    if (!valid) {
      return { ok: false, error: 'invalid-credentials' };
    }

    // Records written by an older version may use fewer iterations than the
    // current policy. Re-hash with the current count after a successful
    // verification; a failed upgrade must not lock the user out.
    const parsed = parsePasswordRecord(stored);
    if (parsed && parsed.iterations < PBKDF2_ITERATIONS) {
      try {
        const upgraded = await createPasswordRecord(password);
        storage.setItem(key, upgraded);
      } catch {
        // Keep the still-valid old record.
      }
    }

    return { ok: true, error: null, username, migrated: false };
  }

  // Legacy plain-text credential. Verify it before touching the stored value.
  if (!legacySecretMatches(stored, password)) {
    return { ok: false, error: 'invalid-credentials' };
  }

  let record;
  try {
    record = await createPasswordRecord(password);
  } catch {
    return { ok: false, error: 'crypto-unavailable' };
  }

  try {
    storage.setItem(key, record);
  } catch {
    return { ok: false, error: 'storage-unavailable' };
  }

  return { ok: true, error: null, username, migrated: true };
}

/**
 * Counts local accounts whose stored value is still a plain-text password
 * from an older version. Only the number is returned; the names are never
 * exposed to the interface. Such accounts are migrated on their next login.
 */
export function countLegacyCredentials(storage = defaultStorage()) {
  try {
    let count = 0;
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (typeof key !== 'string' || !key.startsWith(CREDENTIAL_KEY_PREFIX)) continue;
      const value = storage.getItem(key);
      if (typeof value === 'string' && value.length > 0 && !isPasswordRecord(value)) {
        count += 1;
      }
    }
    return count;
  } catch {
    return 0;
  }
}
