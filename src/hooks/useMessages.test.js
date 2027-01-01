import { act, renderHook } from '@testing-library/react';
import { MESSAGES_STORAGE_KEY } from '../chatHistory';
import { MAX_MESSAGE_LENGTH } from '../messageRules';
import { useMessages } from './useMessages';

function storedMessages() {
  return JSON.parse(localStorage.getItem(MESSAGES_STORAGE_KEY));
}

function seed(messages) {
  localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(messages));
}

const existing = {
  id: 'm1',
  sender: 'Alice',
  text: 'Hello',
  timestamp: '2025-01-01T12:00:00.000Z',
  reported: false,
  file: null,
  fileName: null,
  replyTo: null,
};

beforeEach(() => {
  localStorage.clear();
});

test('loads the stored history on mount', () => {
  seed([existing]);
  const { result } = renderHook(() => useMessages());
  expect(result.current.messages).toEqual([existing]);
});

test('starts with an empty list when the history is corrupt', () => {
  localStorage.setItem(MESSAGES_STORAGE_KEY, '{');
  const { result } = renderHook(() => useMessages());
  expect(result.current.messages).toEqual([]);
});

test('sendMessage trims and stores a complete message', () => {
  const { result } = renderHook(() => useMessages());

  let response;
  act(() => {
    response = result.current.sendMessage({
      sender: ' Alice ',
      text: '  Hello  ',
      replyTo: { id: 'orig', sender: 'Bob', text: 'Earlier', extra: 'ignored' },
    });
  });

  expect(response.ok).toBe(true);
  expect(response.error).toBeNull();
  expect(response.message).toMatchObject({
    sender: 'Alice',
    text: 'Hello',
    reported: false,
    file: null,
    replyTo: { id: 'orig', sender: 'Bob', text: 'Earlier' },
  });
  expect(response.message.id).toMatch(/^[0-9a-f]{32}$/);
  expect(Date.parse(response.message.timestamp)).not.toBeNaN();
  expect(result.current.messages).toEqual([response.message]);
  expect(storedMessages()).toEqual([response.message]);
});

test('sendMessage appends to the existing history without mutating it', () => {
  seed([existing]);
  const { result } = renderHook(() => useMessages());

  act(() => {
    result.current.sendMessage({ sender: 'Alice', text: 'Second' });
  });

  expect(result.current.messages).toHaveLength(2);
  expect(result.current.messages[0]).toEqual(existing);
  expect(result.current.messages[1].text).toBe('Second');
  expect(storedMessages()).toHaveLength(2);
});

test('sendMessage rejects blank text without writing to storage', () => {
  const { result } = renderHook(() => useMessages());

  let response;
  act(() => {
    response = result.current.sendMessage({ sender: 'Alice', text: '   ' });
  });

  expect(response).toEqual({ ok: false, error: 'message-required' });
  expect(result.current.messages).toEqual([]);
  expect(localStorage.getItem(MESSAGES_STORAGE_KEY)).toBeNull();
});

test('sendMessage reports a storage failure and leaves state unchanged', () => {
  seed([existing]);
  const { result } = renderHook(() => useMessages());
  const setItemSpy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError');
  });

  try {
    let response;
    act(() => {
      response = result.current.sendMessage({ sender: 'Alice', text: 'New' });
    });
    expect(response).toEqual({ ok: false, error: 'storage-unavailable' });
    expect(result.current.messages).toEqual([existing]);
  } finally {
    setItemSpy.mockRestore();
  }
});

test('editMessage replaces the text of the message with the given id', () => {
  seed([existing, { ...existing, id: 'm2', text: 'Other' }]);
  const { result } = renderHook(() => useMessages());

  let response;
  act(() => {
    response = result.current.editMessage('m2', 'Edited', 'Alice');
  });

  expect(response).toEqual({ ok: true, error: null });
  expect(result.current.messages.find(message => message.id === 'm1').text).toBe('Hello');
  expect(result.current.messages.find(message => message.id === 'm2').text).toBe('Edited');
  expect(storedMessages().find(message => message.id === 'm2').text).toBe('Edited');
});

test('editMessage reports an unknown id', () => {
  seed([existing]);
  const { result } = renderHook(() => useMessages());

  let response;
  act(() => {
    response = result.current.editMessage('missing', 'Edited', 'Alice');
  });

  expect(response).toEqual({ ok: false, error: 'message-not-found' });
  expect(storedMessages()).toEqual([existing]);
});

test('editMessage trims the new text before storing it', () => {
  seed([existing]);
  const { result } = renderHook(() => useMessages());

  act(() => {
    result.current.editMessage('m1', '  Updated text  ', 'Alice');
  });

  expect(result.current.messages[0].text).toBe('Updated text');
  expect(storedMessages()[0].text).toBe('Updated text');
});

test('editMessage rejects blank text and keeps the original message', () => {
  seed([existing]);
  const { result } = renderHook(() => useMessages());

  let response;
  act(() => {
    response = result.current.editMessage('m1', '   ', 'Alice');
  });

  expect(response).toEqual({ ok: false, error: 'message-required' });
  expect(result.current.messages[0].text).toBe('Hello');
  expect(storedMessages()).toEqual([existing]);
});

test('editMessage rejects text longer than the limit', () => {
  seed([existing]);
  const { result } = renderHook(() => useMessages());

  let response;
  act(() => {
    response = result.current.editMessage('m1', 'a'.repeat(MAX_MESSAGE_LENGTH + 1), 'Alice');
  });

  expect(response).toEqual({ ok: false, error: 'message-too-long' });
  expect(result.current.messages[0].text).toBe('Hello');
  expect(storedMessages()).toEqual([existing]);
});

test('editMessage keeps the reply previews of the edited message in sync', () => {
  seed([
    existing,
    {
      ...existing,
      id: 'm2',
      sender: 'Bob',
      text: 'Reply',
      replyTo: { id: 'm1', sender: 'Alice', text: 'Hello' },
    },
    {
      ...existing,
      id: 'm3',
      sender: 'Bob',
      text: 'Reply to another message',
      replyTo: { id: 'other', sender: 'Alice', text: 'Other text' },
    },
    {
      ...existing,
      id: 'm4',
      sender: 'Bob',
      text: 'Unresolved reply',
      replyTo: { id: null, sender: 'Alice', text: 'Hello' },
    },
  ]);
  const { result } = renderHook(() => useMessages());

  act(() => {
    result.current.editMessage('m1', 'Updated text', 'Alice');
  });

  const [, reply, otherReply, unresolvedReply] = result.current.messages;
  expect(reply.replyTo).toEqual({ id: 'm1', sender: 'Alice', text: 'Updated text' });
  expect(otherReply.replyTo.text).toBe('Other text');
  expect(unresolvedReply.replyTo.text).toBe('Hello');
  expect(storedMessages()[1].replyTo.text).toBe('Updated text');
  expect(storedMessages()[2].replyTo.text).toBe('Other text');
});

test('editMessage keeps state when storage rejects the write', () => {
  seed([existing]);
  const { result } = renderHook(() => useMessages());
  const setItemSpy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError');
  });

  try {
    let response;
    act(() => {
      response = result.current.editMessage('m1', 'Edited', 'Alice');
    });
    expect(response).toEqual({ ok: false, error: 'storage-unavailable' });
    expect(result.current.messages[0].text).toBe('Hello');
  } finally {
    setItemSpy.mockRestore();
  }
});

test('deleteMessage removes only the message with the given id', () => {
  seed([existing, { ...existing, id: 'm2', text: 'Other' }]);
  const { result } = renderHook(() => useMessages());

  let response;
  act(() => {
    response = result.current.deleteMessage('m1', 'Alice');
  });

  expect(response).toEqual({ ok: true, error: null });
  expect(result.current.messages).toHaveLength(1);
  expect(result.current.messages[0].id).toBe('m2');
  expect(storedMessages()).toHaveLength(1);
});

test('deleteMessage reports an unknown id', () => {
  seed([existing]);
  const { result } = renderHook(() => useMessages());

  let response;
  act(() => {
    response = result.current.deleteMessage('missing', 'Alice');
  });

  expect(response).toEqual({ ok: false, error: 'message-not-found' });
  expect(storedMessages()).toEqual([existing]);
});

test('deleteMessage keeps state when storage rejects the write', () => {
  seed([existing]);
  const { result } = renderHook(() => useMessages());
  const setItemSpy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError');
  });

  try {
    let response;
    act(() => {
      response = result.current.deleteMessage('m1', 'Alice');
    });
    expect(response).toEqual({ ok: false, error: 'storage-unavailable' });
    expect(result.current.messages).toEqual([existing]);
  } finally {
    setItemSpy.mockRestore();
  }
});

test('editMessage refuses to change a message written by another user', () => {
  seed([existing]);
  const { result } = renderHook(() => useMessages());

  let response;
  act(() => {
    response = result.current.editMessage('m1', 'Hijacked', 'Bob');
  });

  expect(response).toEqual({ ok: false, error: 'not-allowed' });
  expect(result.current.messages[0].text).toBe('Hello');
  expect(storedMessages()).toEqual([existing]);
});

test('editMessage rejects a missing actor', () => {
  seed([existing]);
  const { result } = renderHook(() => useMessages());

  let response;
  act(() => {
    response = result.current.editMessage('m1', 'Edited');
  });

  expect(response).toEqual({ ok: false, error: 'not-allowed' });
  expect(storedMessages()).toEqual([existing]);
});

test('deleteMessage refuses to remove a message written by another user', () => {
  seed([existing, { ...existing, id: 'm2', sender: 'Bob', text: 'Bob message' }]);
  const { result } = renderHook(() => useMessages());

  let response;
  act(() => {
    response = result.current.deleteMessage('m2', 'Alice');
  });

  expect(response).toEqual({ ok: false, error: 'not-allowed' });
  expect(result.current.messages).toHaveLength(2);
  expect(storedMessages()).toHaveLength(2);
});

test('deleteMessage lets the author remove their own message', () => {
  seed([existing, { ...existing, id: 'm2', sender: 'Bob', text: 'Bob message' }]);
  const { result } = renderHook(() => useMessages());

  act(() => {
    result.current.deleteMessage('m2', 'Bob');
  });

  expect(result.current.messages).toEqual([existing]);
  expect(storedMessages()).toEqual([existing]);
});

describe('cross-tab synchronisation', () => {
  function emitStorage(key) {
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key }));
    });
  }

  it('reloads the history when another tab updates the message key', () => {
    const { result } = renderHook(() => useMessages());
    expect(result.current.messages).toEqual([]);

    const incoming = { ...existing, id: 'from-other-tab', text: 'Hello from another tab' };
    localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify([incoming]));
    emitStorage(MESSAGES_STORAGE_KEY);

    expect(result.current.messages).toEqual([incoming]);
  });

  it('ignores storage events for unrelated keys', () => {
    seed([existing]);
    const { result } = renderHook(() => useMessages());

    localStorage.setItem('someOtherKey', 'value');
    emitStorage('someOtherKey');

    expect(result.current.messages).toEqual([existing]);
  });

  it('clears the history when another tab calls localStorage.clear()', () => {
    seed([existing]);
    const { result } = renderHook(() => useMessages());

    localStorage.clear();
    emitStorage(null);

    expect(result.current.messages).toEqual([]);
  });

  it('recovers from malformed data written by another tab', () => {
    seed([existing]);
    const { result } = renderHook(() => useMessages());

    localStorage.setItem(MESSAGES_STORAGE_KEY, '{');
    emitStorage(MESSAGES_STORAGE_KEY);

    expect(result.current.messages).toEqual([]);
  });

  it('removes its storage listener on unmount', () => {
    const removeSpy = jest.spyOn(window, 'removeEventListener');
    const { unmount } = renderHook(() => useMessages());

    unmount();

    expect(removeSpy).toHaveBeenCalledWith('storage', expect.any(Function));
    removeSpy.mockRestore();
  });
});

describe('deleteMessagesByAuthor', () => {
  const bobMessage = { ...existing, id: 'm2', sender: 'Bob', text: 'From Bob' };
  const secondAliceMessage = { ...existing, id: 'm3', sender: 'Alice', text: 'Second from Alice' };

  it('removes only the messages of the given author', () => {
    seed([existing, bobMessage, secondAliceMessage]);
    const { result } = renderHook(() => useMessages());

    let response;
    act(() => {
      response = result.current.deleteMessagesByAuthor('Alice');
    });

    expect(response).toEqual({ ok: true, error: null, deleted: 2 });
    expect(result.current.messages).toEqual([bobMessage]);
    expect(storedMessages()).toEqual([bobMessage]);
  });

  it('does nothing when the author has no messages', () => {
    seed([bobMessage]);
    const { result } = renderHook(() => useMessages());
    const setItemSpy = jest.spyOn(Storage.prototype, 'setItem');

    try {
      let response;
      act(() => {
        response = result.current.deleteMessagesByAuthor('Alice');
      });

      expect(response).toEqual({ ok: true, error: null, deleted: 0 });
      expect(setItemSpy).not.toHaveBeenCalled();
      expect(result.current.messages).toEqual([bobMessage]);
    } finally {
      setItemSpy.mockRestore();
    }
  });

  it('keeps the history when storage rejects the write', () => {
    seed([existing, bobMessage]);
    const { result } = renderHook(() => useMessages());
    const setItemSpy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    try {
      let response;
      act(() => {
        response = result.current.deleteMessagesByAuthor('Alice');
      });

      expect(response).toEqual({ ok: false, error: 'storage-unavailable' });
      expect(result.current.messages).toEqual([existing, bobMessage]);
    } finally {
      setItemSpy.mockRestore();
    }
  });

  it('does not treat a different case as the same author', () => {
    seed([existing]);
    const { result } = renderHook(() => useMessages());

    let response;
    act(() => {
      response = result.current.deleteMessagesByAuthor('alice');
    });

    expect(response).toEqual({ ok: true, error: null, deleted: 0 });
    expect(storedMessages()).toEqual([existing]);
  });
});
