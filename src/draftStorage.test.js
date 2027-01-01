import { DRAFT_KEY_PREFIX, clearDraft, draftKey, readDraft, saveDraft } from './draftStorage';

beforeEach(() => {
  localStorage.clear();
});

test('draftKey namespaces drafts per user', () => {
  expect(draftKey('Alice')).toBe(`${DRAFT_KEY_PREFIX}Alice`);
  expect(draftKey('Bob')).not.toBe(draftKey('Alice'));
  expect(draftKey(undefined)).toBe(DRAFT_KEY_PREFIX);
});

test('readDraft returns the saved text', () => {
  localStorage.setItem('draft', 'Unsent text');
  expect(readDraft('draft')).toBe('Unsent text');
});

test('readDraft returns an empty string for missing or non-string values', () => {
  expect(readDraft('missing')).toBe('');
  localStorage.setItem('draft', '   ');
  expect(readDraft('draft')).toBe('   ');
});

test('readDraft recovers from a storage failure', () => {
  const storage = { getItem: () => { throw new Error('denied'); } };
  expect(readDraft('draft', storage)).toBe('');
});

test('readDraft ignores a storage value that is not a string', () => {
  const storage = { getItem: () => 42 };
  expect(readDraft('draft', storage)).toBe('');
});

test('saveDraft stores non-empty text and removes the key for empty text', () => {
  expect(saveDraft('draft', 'Hello')).toBe(true);
  expect(localStorage.getItem('draft')).toBe('Hello');

  expect(saveDraft('draft', '')).toBe(true);
  expect(localStorage.getItem('draft')).toBeNull();
});

test('saveDraft removes the key for non-string input', () => {
  localStorage.setItem('draft', 'Previous');
  expect(saveDraft('draft', null)).toBe(true);
  expect(localStorage.getItem('draft')).toBeNull();
});

test('saveDraft returns false when storage rejects the write', () => {
  const storage = {
    setItem: () => { throw new Error('quota'); },
    removeItem: () => { throw new Error('denied'); },
  };
  expect(saveDraft('draft', 'Hello', storage)).toBe(false);
  expect(saveDraft('draft', '', storage)).toBe(false);
});

test('clearDraft removes the key and tolerates storage errors', () => {
  localStorage.setItem('draft', 'Hello');
  clearDraft('draft');
  expect(localStorage.getItem('draft')).toBeNull();

  const storage = { removeItem: () => { throw new Error('denied'); } };
  expect(() => clearDraft('draft', storage)).not.toThrow();
});

test('drafts of different users do not overwrite each other', () => {
  saveDraft(draftKey('Alice'), 'Alice draft');
  saveDraft(draftKey('Bob'), 'Bob draft');
  expect(readDraft(draftKey('Alice'))).toBe('Alice draft');
  expect(readDraft(draftKey('Bob'))).toBe('Bob draft');
});
