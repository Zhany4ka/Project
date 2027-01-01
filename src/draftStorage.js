export const DRAFT_KEY_PREFIX = 'chatDraft:';

export function draftKey(username) {
  return `${DRAFT_KEY_PREFIX}${typeof username === 'string' ? username : ''}`;
}

function defaultStorage() {
  return typeof globalThis !== 'undefined' ? globalThis.localStorage : undefined;
}

/**
 * Reads an unsent draft. Missing values, non-string values and storage
 * errors all read as an empty draft.
 */
export function readDraft(key, storage = defaultStorage()) {
  try {
    const value = storage.getItem(key);
    return typeof value === 'string' ? value : '';
  } catch {
    return '';
  }
}

/**
 * Stores the draft text, or removes the key when the draft is empty.
 * Returns false when the browser refuses the write.
 */
export function saveDraft(key, text, storage = defaultStorage()) {
  try {
    if (typeof text === 'string' && text.length > 0) {
      storage.setItem(key, text);
    } else {
      storage.removeItem(key);
    }
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(key, storage = defaultStorage()) {
  try {
    storage.removeItem(key);
  } catch {
    // Clearing a draft must never break sending.
  }
}
