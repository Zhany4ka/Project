import { useCallback, useEffect, useState } from 'react';

export const SENDING_ALLOWED_KEY = 'isSendingAllowed';
export const FILE_SENDING_ALLOWED_KEY = 'isFileSendingAllowed';

function defaultStorage() {
  return typeof globalThis !== 'undefined' ? globalThis.localStorage : undefined;
}

/**
 * Reads a boolean flag persisted as "true"/"false". Missing values and any
 * value other than "false" mean "allowed", preserving the behaviour of the
 * original single-user demo.
 */
export function readFlag(key, fallback = true, storage = defaultStorage()) {
  try {
    const value = storage.getItem(key);
    return value === null ? fallback : value !== 'false';
  } catch {
    return fallback;
  }
}

function writeFlag(key, value, storage = defaultStorage()) {
  try {
    storage.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Local moderation switches for the demo chat. State is updated even when the
 * browser refuses the write; in that case the choice simply does not survive
 * a reload.
 */
export function useChatSettings(storage) {
  const [isSendingAllowed, setSendingState] = useState(() =>
    readFlag(SENDING_ALLOWED_KEY, true, storage));
  const [isFileSendingAllowed, setFileSendingState] = useState(() =>
    readFlag(FILE_SENDING_ALLOWED_KEY, true, storage));

  // Keep moderation switches in sync when an Admin changes them in another
  // tab of the same browser.
  useEffect(() => {
    const handleStorage = (event) => {
      const relevant = event.key === null
        || event.key === SENDING_ALLOWED_KEY
        || event.key === FILE_SENDING_ALLOWED_KEY;
      if (!relevant) return;
      setSendingState(readFlag(SENDING_ALLOWED_KEY, true, storage));
      setFileSendingState(readFlag(FILE_SENDING_ALLOWED_KEY, true, storage));
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [storage]);

  const setSendingAllowed = useCallback((allowed) => {
    const next = Boolean(allowed);
    setSendingState(next);
    writeFlag(SENDING_ALLOWED_KEY, next, storage);
  }, [storage]);

  const setFileSendingAllowed = useCallback((allowed) => {
    const next = Boolean(allowed);
    setFileSendingState(next);
    writeFlag(FILE_SENDING_ALLOWED_KEY, next, storage);
  }, [storage]);

  return {
    isSendingAllowed,
    isFileSendingAllowed,
    setSendingAllowed,
    setFileSendingAllowed,
  };
}
