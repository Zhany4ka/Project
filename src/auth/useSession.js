import { useCallback, useState } from 'react';
import { clearSession, readSession, saveSession } from './session';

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

  return {
    isAuthenticated: session.isAuthenticated,
    currentUser: session.currentUser,
    login,
    logout,
  };
}
