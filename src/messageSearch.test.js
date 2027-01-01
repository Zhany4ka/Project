import { filterMessages } from './messageSearch';

const messages = [
  { id: '1', sender: 'Alice', text: 'Hello world', fileName: null },
  { id: '2', sender: 'Bob', text: 'Привет, Алиса', fileName: 'report.pdf' },
  { id: '3', sender: 'Alice', text: 'Another message', fileName: null },
];

test('returns a shallow copy of all messages for an empty query', () => {
  const result = filterMessages(messages, '');
  expect(result).toEqual(messages);
  expect(result).not.toBe(messages);
  expect(filterMessages(messages, '   ')).toEqual(messages);
  expect(filterMessages(messages)).toEqual(messages);
});

test('matches message text case-insensitively', () => {
  expect(filterMessages(messages, 'HELLO').map(message => message.id)).toEqual(['1']);
  expect(filterMessages(messages, 'message').map(message => message.id)).toEqual(['3']);
});

test('matches non-Latin text regardless of case', () => {
  expect(filterMessages(messages, 'привет').map(message => message.id)).toEqual(['2']);
  expect(filterMessages(messages, 'АЛИСА').map(message => message.id)).toEqual(['2']);
});

test('matches the author name', () => {
  expect(filterMessages(messages, 'alice').map(message => message.id)).toEqual(['1', '3']);
  expect(filterMessages(messages, 'bob').map(message => message.id)).toEqual(['2']);
});

test('matches the attachment file name', () => {
  expect(filterMessages(messages, 'report').map(message => message.id)).toEqual(['2']);
});

test('trims the query before matching', () => {
  expect(filterMessages(messages, '  world  ').map(message => message.id)).toEqual(['1']);
});

test('returns an empty list when nothing matches', () => {
  expect(filterMessages(messages, 'no such text')).toEqual([]);
});

test('does not mutate the input array', () => {
  const original = messages.map(message => ({ ...message }));
  filterMessages(messages, 'alice');
  expect(messages).toEqual(original);
});

test('returns an empty list for invalid input', () => {
  expect(filterMessages(null, 'x')).toEqual([]);
  expect(filterMessages('messages', 'x')).toEqual([]);
  expect(filterMessages([null, 'text', { id: '4', sender: 42, text: null }], 'x')).toEqual([]);
});

test('treats a non-string query as empty', () => {
  expect(filterMessages(messages, 42)).toEqual(messages);
  expect(filterMessages(messages, null)).toEqual(messages);
});
