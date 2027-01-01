import { act, renderHook } from '@testing-library/react';
import { AUTH_STORAGE_KEY, USER_STORAGE_KEY } from './session';
import { useSession } from './useSession';

beforeEach(() => {
  localStorage.clear();
});

test('starts signed out when storage is empty', () => {
  const { result } = renderHook(() => useSession());
  expect(result.current.isAuthenticated).toBe(false);
  expect(result.current.currentUser).toBe('');
});

test('restores a persisted session as the initial state', () => {
  localStorage.setItem(AUTH_STORAGE_KEY, 'true');
  localStorage.setItem(USER_STORAGE_KEY, 'Alice');

  const { result } = renderHook(() => useSession());
  expect(result.current.isAuthenticated).toBe(true);
  expect(result.current.currentUser).toBe('Alice');
});

test('does not restore a session with a flag but no user', () => {
  localStorage.setItem(AUTH_STORAGE_KEY, 'true');
  const { result } = renderHook(() => useSession());
  expect(result.current.isAuthenticated).toBe(false);
});

test('login persists the canonical user name and updates state', () => {
  const { result } = renderHook(() => useSession());

  act(() => {
    expect(result.current.login('  Bob  ')).toBe(true);
  });

  expect(result.current.isAuthenticated).toBe(true);
  expect(result.current.currentUser).toBe('Bob');
  expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBe('true');
  expect(localStorage.getItem(USER_STORAGE_KEY)).toBe('Bob');
});

test('login rejects an empty user name without changing state', () => {
  const { result } = renderHook(() => useSession());

  act(() => {
    expect(result.current.login('   ')).toBe(false);
  });

  expect(result.current.isAuthenticated).toBe(false);
  expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  expect(localStorage.getItem(USER_STORAGE_KEY)).toBeNull();
});

test('logout clears both state and stored keys', () => {
  localStorage.setItem(AUTH_STORAGE_KEY, 'true');
  localStorage.setItem(USER_STORAGE_KEY, 'Alice');
  const { result } = renderHook(() => useSession());

  act(() => {
    result.current.logout();
  });

  expect(result.current.isAuthenticated).toBe(false);
  expect(result.current.currentUser).toBe('');
  expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  expect(localStorage.getItem(USER_STORAGE_KEY)).toBeNull();
});

test('keeps an in-memory session when storage writes fail', () => {
  const storage = {
    getItem: () => null,
    setItem: () => { throw new Error('quota'); },
    removeItem: () => { throw new Error('denied'); },
  };
  const { result } = renderHook(() => useSession(storage));

  act(() => {
    result.current.login('Alice');
  });
  expect(result.current.isAuthenticated).toBe(true);
  expect(result.current.currentUser).toBe('Alice');

  act(() => {
    result.current.logout();
  });
  expect(result.current.isAuthenticated).toBe(false);
  expect(result.current.currentUser).toBe('');
});
