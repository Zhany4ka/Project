import {
  CHAT_ERROR_MESSAGES,
  CHAT_FALLBACK_MESSAGE,
  MAX_ATTACHMENT_BYTES,
  MAX_MESSAGE_LENGTH,
  chatErrorMessage,
  validateAttachment,
  validateMessageText,
} from './messageRules';

describe('validateMessageText', () => {
  it('accepts text and returns the trimmed value', () => {
    expect(validateMessageText('  Hello, Alice!  ')).toEqual({
      valid: true,
      error: null,
      text: 'Hello, Alice!',
    });
  });

  it.each(['', '   ', '\n\t ', null, undefined, 42, {}])('rejects missing text: %p', value => {
    expect(validateMessageText(value)).toEqual({ valid: false, error: 'message-required' });
  });

  it('accepts a message of exactly the maximum length', () => {
    const text = 'a'.repeat(MAX_MESSAGE_LENGTH);
    expect(validateMessageText(text)).toEqual({ valid: true, error: null, text });
  });

  it('rejects a message longer than the maximum', () => {
    expect(validateMessageText('a'.repeat(MAX_MESSAGE_LENGTH + 1))).toEqual({
      valid: false,
      error: 'message-too-long',
    });
  });

  it('measures the trimmed length, not the surrounding whitespace', () => {
    const text = ` ${'a'.repeat(MAX_MESSAGE_LENGTH)} `;
    expect(validateMessageText(text).valid).toBe(true);
  });
});

describe('validateAttachment', () => {
  it('accepts no attachment', () => {
    expect(validateAttachment(null)).toEqual({ valid: true, error: null });
    expect(validateAttachment(undefined)).toEqual({ valid: true, error: null });
  });

  it('accepts files up to the limit including the boundary', () => {
    expect(validateAttachment({ size: 0 })).toEqual({ valid: true, error: null });
    expect(validateAttachment({ size: MAX_ATTACHMENT_BYTES })).toEqual({ valid: true, error: null });
  });

  it('rejects a file over the limit', () => {
    expect(validateAttachment({ size: MAX_ATTACHMENT_BYTES + 1 })).toEqual({
      valid: false,
      error: 'attachment-too-large',
    });
  });

  it('accepts a file-like object without a numeric size', () => {
    expect(validateAttachment({ name: 'file.txt' }).valid).toBe(true);
  });
});

describe('chatErrorMessage', () => {
  it('returns a message for every known code', () => {
    Object.entries(CHAT_ERROR_MESSAGES).forEach(([code, message]) => {
      expect(chatErrorMessage(code)).toBe(message);
      expect(message).not.toBe(code);
      expect(message.length).toBeGreaterThan(5);
    });
  });

  it('mentions the size limit for an oversized attachment', () => {
    expect(chatErrorMessage('attachment-too-large')).toContain(`${MAX_ATTACHMENT_BYTES / 1024} КБ`);
  });

  it('mentions the character limit for an overlong message', () => {
    expect(chatErrorMessage('message-too-long')).toContain(String(MAX_MESSAGE_LENGTH));
  });

  it('explains a storage failure without exposing raw error names', () => {
    const message = chatErrorMessage('storage-unavailable');
    expect(message).toMatch(/локальн/i);
    expect(message).not.toMatch(/QuotaExceeded|Error/);
  });

  it('falls back for unknown or missing codes', () => {
    expect(chatErrorMessage('unknown')).toBe(CHAT_FALLBACK_MESSAGE);
    expect(chatErrorMessage(undefined)).toBe(CHAT_FALLBACK_MESSAGE);
  });
});
