import { useCallback, useEffect, useState } from 'react';
import {
  AUTH_STORAGE_KEY,
  USER_STORAGE_KEY,
  clearSession,
  readSession,
  saveSession,
} from './session';

/**
 * Owns the demo authentication session and keeps it in sync with local
 * storage. `storage` is an optional injection point for tests.
 */
export function useSession(storage) {
  const [session, setSession] = useState(() => readSession(storage));

  const login = useCallback((username) => {
    const currentUser = typeof username === 'string' ? username.trim() : '';
    if (!currentUser) return false;
    saveSession(currentUser, storage);
    setSession({ isAuthenticated: true, currentUser });
    return true;
  }, [storage]);

  const logout = useCallback(() => {
    clearSession(storage);
    setSession({ isAuthenticated: false, currentUser: '' });
  }, [storage]);

  // Signing in or out in another tab of the same browser changes the shared
  // session keys; apply that change here as well.
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key !== null && event.key !== AUTH_STORAGE_KEY && event.key !== USER_STORAGE_KEY) {
        return;
      }
      setSession(readSession(storage));
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [storage]);

  return {
    isAuthenticated: session.isAuthenticated,
    currentUser: session.currentUser,
    login,
    logout,
  };
}
