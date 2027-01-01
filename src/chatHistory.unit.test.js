import {
  MESSAGES_STORAGE_KEY,
  createMessage,
  newMessageId,
  readMessages,
  saveMessages,
} from './chatHistory';

const DEFAULTS = {
  timestamp: null,
  reported: false,
  file: null,
  fileName: null,
  replyTo: null,
};

function normalized(message) {
  return { ...DEFAULTS, ...message };
}

beforeEach(() => {
  localStorage.clear();
});

describe('saveMessages', () => {
  it('serialises the message array under the history key', () => {
    const messages = [{ id: '1', sender: 'Alice', text: 'Hi' }];
    expect(saveMessages(messages)).toBe(true);
    expect(JSON.parse(localStorage.getItem(MESSAGES_STORAGE_KEY))).toEqual(messages);
  });

  it('returns false when storage rejects the write', () => {
    const storage = {
      setItem: () => { throw new Error('QuotaExceededError'); },
    };
    expect(saveMessages([{ id: '1', sender: 'Alice', text: 'Hi' }], storage)).toBe(false);
  });

  it('rejects non-array input without touching storage', () => {
    const setItem = jest.fn();
    expect(saveMessages(null, { setItem })).toBe(false);
    expect(saveMessages('messages', { setItem })).toBe(false);
    expect(saveMessages({}, { setItem })).toBe(false);
    expect(setItem).not.toHaveBeenCalled();
  });
});

describe('createMessage', () => {
  it('creates a normalised message with a generated id and trimmed fields', () => {
    const { id, ...message } = createMessage({
      sender: '  Alice  ',
      text: '  Hello  ',
      timestamp: '2025-01-01T00:00:00.000Z',
    });

    expect(id).toMatch(/^[0-9a-f]{32}$/);
    expect(message).toEqual({
      sender: 'Alice',
      text: 'Hello',
      timestamp: '2025-01-01T00:00:00.000Z',
      reported: false,
      file: null,
      fileName: null,
      replyTo: null,
    });
  });

  it('uses an explicit id and stores a reply as a trimmed snapshot', () => {
    const message = createMessage({
      id: 'm1',
      sender: 'Bob',
      text: 'Reply',
      replyTo: { id: 'orig', sender: 'Alice', text: 'First', extra: 'ignored' },
    });

    expect(message.id).toBe('m1');
    expect(message.replyTo).toEqual({ id: 'orig', sender: 'Alice', text: 'First' });
  });

  it('drops a malformed reply snapshot', () => {
    expect(createMessage({ sender: 'Bob', text: 'Reply', replyTo: 'nope' }).replyTo).toBeNull();
    expect(createMessage({ sender: 'Bob', text: 'Reply', replyTo: { sender: 'Alice' } }).replyTo).toBeNull();
  });

  it('keeps only string attachments and file names', () => {
    const message = createMessage({
      sender: 'Bob',
      text: 'File',
      file: 'data:text/plain;base64,aGVsbG8=',
      fileName: 'hello.txt',
    });
    expect(message.file).toBe('data:text/plain;base64,aGVsbG8=');
    expect(message.fileName).toBe('hello.txt');

    const malformed = createMessage({ sender: 'Bob', text: 'File', file: 42, fileName: {} });
    expect(malformed.file).toBeNull();
    expect(malformed.fileName).toBeNull();
  });

  it.each(['javascript:alert(1)', 'http://example.test/file.txt', 'file:///etc/passwd', '  '])(
    'drops an unsafe attachment URL when building a message: %p',
    file => {
      const message = createMessage({ sender: 'Bob', text: 'File', file, fileName: 'x.txt' });
      expect(message.file).toBeNull();
    },
  );

  it('keeps data: and blob: attachment URLs', () => {
    const data = 'data:text/plain;base64,aGVsbG8=';
    const blob = 'blob:https://example.test/id';
    expect(createMessage({ sender: 'Bob', text: 'A', file: data }).file).toBe(data);
    expect(createMessage({ sender: 'Bob', text: 'B', file: blob }).file).toBe(blob);
  });

  it('falls back to the current time when the timestamp is invalid', () => {
    const before = Date.now();
    const message = createMessage({ sender: 'Bob', text: 'Hi', timestamp: 12345 });
    expect(Date.parse(message.timestamp)).toBeGreaterThanOrEqual(before - 1000);
    expect(Date.parse(message.timestamp)).toBeLessThanOrEqual(Date.now() + 1000);
  });
});

describe('newMessageId', () => {
  it('builds a 128-bit hex id from crypto.getRandomValues', () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: { getRandomValues: words => words.fill(37) },
    });
    try {
      expect(newMessageId()).toBe('00000025000000250000002500000025');
    } finally {
      if (descriptor) Object.defineProperty(globalThis, 'crypto', descriptor);
      else delete globalThis.crypto;
    }
  });

  it('falls back to a timestamp-based id when getRandomValues is unavailable', () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined });
    try {
      const first = newMessageId();
      const second = newMessageId();
      expect(first).toMatch(/^m-[0-9a-f]+-[0-9a-f]{8}$/);
      expect(second).toMatch(/^m-[0-9a-f]+-[0-9a-f]{8}$/);
      expect(first).not.toBe(second);
    } finally {
      if (descriptor) Object.defineProperty(globalThis, 'crypto', descriptor);
      else delete globalThis.crypto;
    }
  });
});

describe('readMessages validation', () => {
  const valid = { id: 'abc', sender: 'Alice', text: 'Hello' };

  it('reads a saved history in a known shape', () => {
    localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify([valid]));
    expect(readMessages()).toEqual([normalized(valid)]);
  });

  it('returns an empty list for missing or unparseable data', () => {
    expect(readMessages()).toEqual([]);
    localStorage.setItem(MESSAGES_STORAGE_KEY, '{');
    expect(readMessages()).toEqual([]);
  });

  it('returns an empty list when the stored value is not an array', () => {
    localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify({ messages: [valid] }));
    expect(readMessages()).toEqual([]);
    localStorage.setItem(MESSAGES_STORAGE_KEY, 'null');
    expect(readMessages()).toEqual([]);
  });

  it('drops entries that are not objects with a string sender and text', () => {
    localStorage.setItem(
      MESSAGES_STORAGE_KEY,
      JSON.stringify([
        valid,
        null,
        'text',
        ['array'],
        { sender: 'Alice' },
        { sender: 42, text: 'Hello' },
        { sender: 'Bob', text: null },
      ]),
    );
    expect(readMessages()).toEqual([normalized(valid)]);
  });

  it('keeps a legacy message without an id and gives it a stable fallback id', () => {
    const legacy = { sender: 'Alice', text: 'Old message' };
    localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify([legacy]));

    const first = readMessages();
    expect(first).toEqual([normalized({ ...legacy, id: 'legacy-0' })]);
    expect(readMessages()).toEqual(first);
  });

  it('removes transient and unknown fields', () => {
    localStorage.setItem(
      MESSAGES_STORAGE_KEY,
      JSON.stringify([{ ...valid, isTargeted: true, injected: '<b>x</b>' }]),
    );
    const [message] = readMessages();
    expect(message).toEqual(normalized(valid));
    expect(message).not.toHaveProperty('isTargeted');
    expect(message).not.toHaveProperty('injected');
  });

  it('ignores a non-string timestamp', () => {
    localStorage.setItem(
      MESSAGES_STORAGE_KEY,
      JSON.stringify([{ ...valid, timestamp: 12345 }]),
    );
    expect(readMessages()[0].timestamp).toBeNull();
  });

  it('recovers from a storage read failure', () => {
    const storage = {
      getItem: () => { throw new Error('denied'); },
    };
    expect(readMessages(storage)).toEqual([]);
  });
});

describe('readMessages ids', () => {
  const base = { sender: 'Alice', text: 'Hello' };

  it('trims ids and falls back when an id is empty or not a string', () => {
    localStorage.setItem(
      MESSAGES_STORAGE_KEY,
      JSON.stringify([
        { ...base, id: '  first  ' },
        { ...base, id: '' },
        { ...base, id: 42 },
      ]),
    );
    expect(readMessages().map(message => message.id)).toEqual(['first', 'legacy-1', 'legacy-2']);
  });

  it('assigns unique ids when stored ids collide', () => {
    localStorage.setItem(
      MESSAGES_STORAGE_KEY,
      JSON.stringify([
        { ...base, id: 'same' },
        { ...base, id: 'same' },
        { ...base, id: 'legacy-1' },
      ]),
    );
    const ids = readMessages().map(message => message.id);
    expect(new Set(ids).size).toBe(3);
    expect(ids[0]).toBe('same');
    expect(ids[1]).toBe('legacy-1');
    expect(ids[2]).toBe('legacy-2');
  });
});

describe('readMessages replies', () => {
  const original = { id: 'orig', sender: 'Alice', text: 'First' };
  const reply = { id: 'rep', sender: 'Bob', text: 'Reply', timestamp: '2025-01-01T12:00:01.000Z' };

  it('keeps a well-formed reply snapshot', () => {
    localStorage.setItem(
      MESSAGES_STORAGE_KEY,
      JSON.stringify([
        original,
        { ...reply, replyTo: { id: 'orig', sender: 'Alice', text: 'First', extra: 'x' } },
      ]),
    );
    const [, storedReply] = readMessages();
    expect(storedReply.replyTo).toEqual({ id: 'orig', sender: 'Alice', text: 'First' });
  });

  it.each(['Alice', 42, [], { sender: 'Alice' }, { sender: 1, text: 'First' }, { id: 'orig', text: 'First' }])(
    'drops a malformed reply snapshot: %p',
    replyTo => {
      localStorage.setItem(
        MESSAGES_STORAGE_KEY,
        JSON.stringify([original, { ...reply, replyTo }]),
      );
      expect(readMessages()[1].replyTo).toBeNull();
    },
  );

  it('resolves a legacy reply without an id by sender and timestamp', () => {
    localStorage.setItem(
      MESSAGES_STORAGE_KEY,
      JSON.stringify([
        { ...original, timestamp: '2025-01-01T12:00:00.000Z' },
        {
          ...reply,
          replyTo: { sender: 'Alice', text: 'First', timestamp: '2025-01-01T12:00:00.000Z' },
        },
      ]),
    );
    const [storedOriginal, storedReply] = readMessages();
    expect(storedReply.replyTo).toEqual({ id: storedOriginal.id, sender: 'Alice', text: 'First' });
  });

  it('stores a null id when the legacy original cannot be found', () => {
    localStorage.setItem(
      MESSAGES_STORAGE_KEY,
      JSON.stringify([
        { ...original, timestamp: '2025-01-01T12:00:00.000Z' },
        { ...reply, replyTo: { sender: 'Alice', text: 'First', timestamp: '2020-01-01T00:00:00.000Z' } },
      ]),
    );
    expect(readMessages()[1].replyTo.id).toBeNull();
  });

  it('does not resolve a legacy reply to itself', () => {
    localStorage.setItem(
      MESSAGES_STORAGE_KEY,
      JSON.stringify([
        {
          sender: 'Bob',
          text: 'Reply',
          timestamp: '2025-01-01T12:00:01.000Z',
          replyTo: { sender: 'Bob', text: 'Reply', timestamp: '2025-01-01T12:00:01.000Z' },
        },
      ]),
    );
    const [message] = readMessages();
    expect(message.replyTo.id).toBeNull();
  });
});

describe('readMessages attachments', () => {
  const base = { id: 'file-1', sender: 'Alice', text: 'See attached' };

  it.each(['data:text/plain;base64,aGVsbG8=', 'blob:https://example.test/id'])(
    'keeps a safe attachment URL: %s',
    file => {
      localStorage.setItem(
        MESSAGES_STORAGE_KEY,
        JSON.stringify([{ ...base, file, fileName: 'hello.txt' }]),
      );
      const [message] = readMessages();
      expect(message.file).toBe(file);
      expect(message.fileName).toBe('hello.txt');
    },
  );

  it.each(['javascript:alert(1)', 'http://example.test/file.txt', 'file:///etc/passwd', '   ', 42, {}])(
    'drops an unsafe or malformed attachment URL: %p',
    file => {
      localStorage.setItem(
        MESSAGES_STORAGE_KEY,
        JSON.stringify([{ ...base, file, fileName: 'hello.txt' }]),
      );
      expect(readMessages()[0].file).toBeNull();
    },
  );

  it('ignores a non-string or empty file name', () => {
    localStorage.setItem(
      MESSAGES_STORAGE_KEY,
      JSON.stringify([{ ...base, file: 'data:text/plain;base64,aGVsbG8=', fileName: '' }]),
    );
    expect(readMessages()[0].fileName).toBeNull();
  });
});
