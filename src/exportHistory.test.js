import {
  EXPORT_FORMAT_VERSION,
  buildHistoryExport,
  historyFileName,
  serializeHistory,
} from './exportHistory';

const exportedAt = new Date('2025-01-02T03:04:05.000Z');

const messages = [
  {
    id: 'm1',
    sender: 'Alice',
    text: 'Hello',
    timestamp: '2025-01-01T12:00:00.000Z',
    replyTo: null,
    file: 'data:text/plain;base64,c2VjcmV0IGF0dGFjaG1lbnQ=',
    fileName: 'note.txt',
  },
  {
    id: 'm2',
    sender: 'Bob',
    text: 'Reply',
    timestamp: '2025-01-01T12:00:01.000Z',
    replyTo: { id: 'm1', sender: 'Alice', text: 'Hello', extra: 'ignored' },
    file: null,
    fileName: null,
  },
];

test('builds a versioned export with metadata', () => {
  const result = buildHistoryExport(messages, exportedAt);

  expect(result.app).toBe('zhany4ka-chat');
  expect(result.formatVersion).toBe(EXPORT_FORMAT_VERSION);
  expect(result.exportedAt).toBe('2025-01-02T03:04:05.000Z');
  expect(result.messageCount).toBe(2);
});

test('exports message fields and reply snapshots in a clean shape', () => {
  const [first, second] = buildHistoryExport(messages, exportedAt).messages;

  expect(first).toEqual({
    id: 'm1',
    sender: 'Alice',
    text: 'Hello',
    timestamp: '2025-01-01T12:00:00.000Z',
    replyTo: null,
    attachmentFileName: 'note.txt',
  });
  expect(second.replyTo).toEqual({ id: 'm1', sender: 'Alice', text: 'Hello' });
  expect(second.attachmentFileName).toBeNull();
  expect(second).not.toHaveProperty('extra');
});

test('does not embed attachment data in the export', () => {
  const serialized = serializeHistory(messages, exportedAt);
  expect(serialized).not.toContain('data:text/plain');
  expect(serialized).not.toContain('c2VjcmV0');
  expect(serialized).toContain('note.txt');
});

test('uses a generic name for an attachment without a file name', () => {
  const result = buildHistoryExport([
    { id: 'm', sender: 'Alice', text: 'File', file: 'data:text/plain;base64,aGk=' },
  ], exportedAt);
  expect(result.messages[0].attachmentFileName).toBe('attachment');
});

test('drops malformed reply snapshots from the export', () => {
  const result = buildHistoryExport([
    { id: 'm', sender: 'Alice', text: 'Text', replyTo: 'not an object' },
    { id: 'n', sender: 'Alice', text: 'Text', replyTo: { sender: 'Bob' } },
  ], exportedAt);
  expect(result.messages[0].replyTo).toBeNull();
  expect(result.messages[1].replyTo).toBeNull();
});

test('normalises invalid message fields', () => {
  const result = buildHistoryExport([
    null,
    'text',
    { sender: 42, text: null, timestamp: 12345, replyTo: { sender: 'A', text: 'B' } },
  ], exportedAt);
  expect(result.messages).toHaveLength(1);
  expect(result.messages[0]).toEqual({
    id: null,
    sender: '',
    text: '',
    timestamp: null,
    replyTo: { id: null, sender: 'A', text: 'B' },
    attachmentFileName: null,
  });
});

test('returns a well-formed export for non-array input', () => {
  const result = buildHistoryExport(null, exportedAt);
  expect(result.messages).toEqual([]);
  expect(result.messageCount).toBe(0);
});

test('falls back to the current time for an invalid exportedAt', () => {
  const before = Date.now();
  const result = buildHistoryExport([], 'not-a-date');
  expect(Date.parse(result.exportedAt)).toBeGreaterThanOrEqual(before - 1000);
  expect(Date.parse(result.exportedAt)).toBeLessThanOrEqual(Date.now() + 1000);
});

test('serializes valid JSON that round-trips', () => {
  const serialized = serializeHistory(messages, exportedAt);
  const parsed = JSON.parse(serialized);
  expect(parsed).toEqual(buildHistoryExport(messages, exportedAt));
  expect(serialized).toContain('\n');
});

test('historyFileName contains the ISO date', () => {
  expect(historyFileName(exportedAt)).toBe('chat-history-2025-01-02.json');
  expect(historyFileName('2026-12-31T23:59:59.000Z')).toBe('chat-history-2026-12-31.json');
});

test('does not mutate the input messages', () => {
  const snapshot = JSON.parse(JSON.stringify(messages));
  buildHistoryExport(messages, exportedAt);
  serializeHistory(messages, exportedAt);
  expect(messages).toEqual(snapshot);
});
