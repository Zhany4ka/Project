import { act, renderHook } from '@testing-library/react';
import {
  FILE_SENDING_ALLOWED_KEY,
  SENDING_ALLOWED_KEY,
  readFlag,
  useChatSettings,
} from './useChatSettings';

beforeEach(() => {
  localStorage.clear();
});

describe('readFlag', () => {
  it('uses the fallback for missing values', () => {
    expect(readFlag(SENDING_ALLOWED_KEY, true)).toBe(true);
    expect(readFlag(SENDING_ALLOWED_KEY, false)).toBe(false);
  });

  it('treats only the string "false" as disabled', () => {
    localStorage.setItem('flag', 'false');
    expect(readFlag('flag', true)).toBe(false);

    ['true', '', '0', 'FALSE', 'no'].forEach(value => {
      localStorage.setItem('flag', value);
      expect(readFlag('flag', false)).toBe(true);
    });
  });

  it('uses the fallback when storage cannot be read', () => {
    const storage = { getItem: () => { throw new Error('denied'); } };
    expect(readFlag('flag', true, storage)).toBe(true);
    expect(readFlag('flag', false, storage)).toBe(false);
  });
});

describe('useChatSettings', () => {
  it('allows sending and files by default', () => {
    const { result } = renderHook(() => useChatSettings());
    expect(result.current.isSendingAllowed).toBe(true);
    expect(result.current.isFileSendingAllowed).toBe(true);
  });

  it('restores persisted switches independently', () => {
    localStorage.setItem(SENDING_ALLOWED_KEY, 'false');
    localStorage.setItem(FILE_SENDING_ALLOWED_KEY, 'true');

    const { result } = renderHook(() => useChatSettings());
    expect(result.current.isSendingAllowed).toBe(false);
    expect(result.current.isFileSendingAllowed).toBe(true);
  });

  it('persists a changed switch and updates state immediately', () => {
    const { result } = renderHook(() => useChatSettings());

    act(() => {
      result.current.setSendingAllowed(false);
    });
    expect(result.current.isSendingAllowed).toBe(false);
    expect(localStorage.getItem(SENDING_ALLOWED_KEY)).toBe('false');

    act(() => {
      result.current.setFileSendingAllowed(false);
    });
    expect(result.current.isFileSendingAllowed).toBe(false);
    expect(localStorage.getItem(FILE_SENDING_ALLOWED_KEY)).toBe('false');

    act(() => {
      result.current.setSendingAllowed(true);
    });
    expect(localStorage.getItem(SENDING_ALLOWED_KEY)).toBe('true');
  });

  it('restores a saved value on the next mount', () => {
    const first = renderHook(() => useChatSettings());
    act(() => {
      first.result.current.setFileSendingAllowed(false);
    });
    first.unmount();

    const second = renderHook(() => useChatSettings());
    expect(second.result.current.isFileSendingAllowed).toBe(false);
  });

  it('keeps the in-memory change when storage rejects the write', () => {
    const storage = {
      getItem: () => null,
      setItem: () => { throw new Error('quota'); },
    };
    const { result } = renderHook(() => useChatSettings(storage));

    act(() => {
      result.current.setSendingAllowed(false);
    });

    expect(result.current.isSendingAllowed).toBe(false);
  });

  it('coerces truthy and falsy values to booleans', () => {
    const { result } = renderHook(() => useChatSettings());

    act(() => {
      result.current.setSendingAllowed(0);
    });
    expect(result.current.isSendingAllowed).toBe(false);
    expect(localStorage.getItem(SENDING_ALLOWED_KEY)).toBe('false');

    act(() => {
      result.current.setSendingAllowed('yes');
    });
    expect(result.current.isSendingAllowed).toBe(true);
    expect(localStorage.getItem(SENDING_ALLOWED_KEY)).toBe('true');
  });
});

describe('cross-tab synchronisation', () => {
  function emitStorage(key) {
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key }));
    });
  }

  it('applies a switch changed by another tab', () => {
    const { result } = renderHook(() => useChatSettings());
    expect(result.current.isSendingAllowed).toBe(true);
    expect(result.current.isFileSendingAllowed).toBe(true);

    localStorage.setItem(SENDING_ALLOWED_KEY, 'false');
    emitStorage(SENDING_ALLOWED_KEY);
    expect(result.current.isSendingAllowed).toBe(false);
    expect(result.current.isFileSendingAllowed).toBe(true);

    localStorage.setItem(FILE_SENDING_ALLOWED_KEY, 'false');
    emitStorage(FILE_SENDING_ALLOWED_KEY);
    expect(result.current.isFileSendingAllowed).toBe(false);
  });

  it('ignores storage events for unrelated keys', () => {
    const { result } = renderHook(() => useChatSettings());
    localStorage.setItem(SENDING_ALLOWED_KEY, 'false');

    emitStorage('someOtherKey');

    expect(result.current.isSendingAllowed).toBe(true);
  });

  it('restores defaults when another tab clears storage', () => {
    localStorage.setItem(SENDING_ALLOWED_KEY, 'false');
    const { result } = renderHook(() => useChatSettings());
    expect(result.current.isSendingAllowed).toBe(false);

    localStorage.clear();
    emitStorage(null);
    expect(result.current.isSendingAllowed).toBe(true);
    expect(result.current.isFileSendingAllowed).toBe(true);
  });

  it('removes its listener on unmount', () => {
    const removeSpy = jest.spyOn(window, 'removeEventListener');
    const { unmount } = renderHook(() => useChatSettings());
    unmount();
    expect(removeSpy).toHaveBeenCalledWith('storage', expect.any(Function));
    removeSpy.mockRestore();
  });
});
