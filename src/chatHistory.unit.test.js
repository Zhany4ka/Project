import { MESSAGES_STORAGE_KEY, readMessages, saveMessages } from './chatHistory';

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

describe('readMessages', () => {
  const valid = { id: 'abc', sender: 'Alice', text: 'Hello' };

  it('reads a saved history', () => {
    localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify([valid]));
    expect(readMessages()).toEqual([valid]);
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

  it('drops entries without a string sender and text', () => {
    localStorage.setItem(
      MESSAGES_STORAGE_KEY,
      JSON.stringify([
        valid,
        null,
        'text',
        { sender: 'Alice' },
        { sender: 42, text: 'Hello' },
        { sender: 'Bob', text: null },
      ]),
    );
    expect(readMessages()).toEqual([valid]);
  });

  it('keeps a legacy message without an id and gives it a stable fallback id', () => {
    const legacy = { sender: 'Alice', text: 'Old message' };
    localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify([legacy]));

    const first = readMessages();
    expect(first).toEqual([{ ...legacy, id: 'legacy-0' }]);
    expect(readMessages()).toEqual(first);
  });

  it('removes the transient isTargeted flag', () => {
    localStorage.setItem(
      MESSAGES_STORAGE_KEY,
      JSON.stringify([{ ...valid, isTargeted: true }]),
    );
    expect(readMessages()).toEqual([valid]);
  });

  it('recovers from a storage read failure', () => {
    const storage = {
      getItem: () => { throw new Error('denied'); },
    };
    expect(readMessages(storage)).toEqual([]);
  });
});
