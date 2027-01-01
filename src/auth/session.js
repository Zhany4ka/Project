export const AUTH_STORAGE_KEY = 'isAuthenticated';
export const USER_STORAGE_KEY = 'currentUser';

function defaultStorage() {
  return typeof globalThis !== 'undefined' ? globalThis.localStorage : undefined;
}

/**
 * Reads the persisted demo session. A session is valid only when both the
 * flag and a non-empty user name are present: a stale flag without a user
 * used to leave the chat rendered with an empty sender.
 */
export function readSession(storage = defaultStorage()) {
  try {
    const isAuthenticated = storage.getItem(AUTH_STORAGE_KEY) === 'true';
    const currentUser = storage.getItem(USER_STORAGE_KEY) || '';
    if (!isAuthenticated || !currentUser) {
      return { isAuthenticated: false, currentUser: '' };
    }
    return { isAuthenticated: true, currentUser };
  } catch {
    return { isAuthenticated: false, currentUser: '' };
  }
}

/**
 * Persists a signed-in session. Returns false when there is nothing to save
 * or when the browser refuses to write to local storage.
 */
export function saveSession(username, storage = defaultStorage()) {
  const currentUser = typeof username === 'string' ? username.trim() : '';
  if (!currentUser) return false;
  try {
    storage.setItem(AUTH_STORAGE_KEY, 'true');
    storage.setItem(USER_STORAGE_KEY, currentUser);
    return true;
  } catch {
    return false;
  }
}

export function clearSession(storage = defaultStorage()) {
  try {
    storage.removeItem(AUTH_STORAGE_KEY);
    storage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Signing out must not fail because browser storage is unavailable.
  }
}
