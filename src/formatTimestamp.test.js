import {
  EMPTY_TIMESTAMP,
  formatFullTimestamp,
  formatTimestamp,
  parseTimestamp,
} from './formatTimestamp';

describe('parseTimestamp', () => {
  it('accepts ISO strings, timestamps and Date objects', () => {
    const date = new Date(2025, 0, 2, 3, 4, 5);
    expect(parseTimestamp(date.toISOString()).getTime()).toBe(date.getTime());
    expect(parseTimestamp(date.getTime()).getTime()).toBe(date.getTime());
    expect(parseTimestamp(date)).toBe(date);
  });

  it.each([null, undefined, '', '   ', 'not-a-date', NaN, {}, [], true, new Date('invalid')])(
    'returns null for %p',
    value => {
      expect(parseTimestamp(value)).toBeNull();
    },
  );
});

describe('formatTimestamp', () => {
  it('formats the local time with zero padding', () => {
    const date = new Date(2025, 0, 2, 3, 4, 5);
    expect(formatTimestamp(date.toISOString())).toBe('03:04:05');
  });

  it('formats the last second of the day', () => {
    const date = new Date(2025, 11, 31, 23, 59, 59);
    expect(formatTimestamp(date.toISOString())).toBe('23:59:59');
  });

  it('returns an em dash for missing or invalid timestamps', () => {
    expect(formatTimestamp(null)).toBe(EMPTY_TIMESTAMP);
    expect(formatTimestamp(undefined)).toBe(EMPTY_TIMESTAMP);
    expect(formatTimestamp('')).toBe(EMPTY_TIMESTAMP);
    expect(formatTimestamp('not-a-date')).toBe(EMPTY_TIMESTAMP);
  });

  it('never renders NaN parts', () => {
    expect(formatTimestamp('garbage')).not.toMatch(/NaN/);
  });
});

describe('formatFullTimestamp', () => {
  it('returns a non-empty local representation for a valid timestamp', () => {
    const date = new Date(2025, 0, 2, 3, 4, 5);
    const result = formatFullTimestamp(date.toISOString());
    expect(result).not.toBe('');
    expect(result).not.toBe(EMPTY_TIMESTAMP);
    expect(result).not.toMatch(/Invalid Date|NaN/);
  });

  it('returns an empty string for invalid input', () => {
    expect(formatFullTimestamp(null)).toBe('');
    expect(formatFullTimestamp('not-a-date')).toBe('');
  });
});
