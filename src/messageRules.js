export const MAX_MESSAGE_LENGTH = 2000;
export const MAX_ATTACHMENT_BYTES = 128 * 1024;

export const CHAT_ERROR_MESSAGES = {
  'message-required': 'Введите сообщение.',
  'message-too-long': `Сообщение не должно превышать ${MAX_MESSAGE_LENGTH} символов.`,
  'sending-disabled': 'Отправка сообщений временно ограничена.',
  'attachment-disabled': 'Отправка файлов временно ограничена.',
  'attachment-too-large': `Файл слишком большой: максимальный размер — ${MAX_ATTACHMENT_BYTES / 1024} КБ.`,
  'attachment-read-failed': 'Не удалось прочитать выбранный файл.',
  'storage-unavailable':
    'Не удалось сохранить данные: локальное хранилище браузера недоступно или переполнено.',
  'message-not-found': 'Сообщение уже удалено.',
  'not-allowed': 'Это действие доступно только автору сообщения.',
};

export const CHAT_FALLBACK_MESSAGE = 'Не удалось выполнить действие. Попробуйте ещё раз.';

/**
 * Maps a stable chat error code to text that is safe to show to the user.
 */
export function chatErrorMessage(code) {
  return CHAT_ERROR_MESSAGES[code] || CHAT_FALLBACK_MESSAGE;
}

/**
 * Validates a message draft. Returns the trimmed text on success so callers
 * do not have to trim it again.
 */
export function validateMessageText(text) {
  if (typeof text !== 'string' || text.trim().length === 0) {
    return { valid: false, error: 'message-required' };
  }
  const normalized = text.trim();
  if (normalized.length > MAX_MESSAGE_LENGTH) {
    return { valid: false, error: 'message-too-long' };
  }
  return { valid: true, error: null, text: normalized };
}

/**
 * Checks the only property of a File that matters for local persistence:
 * its size. Files without a numeric size are accepted.
 */
export function validateAttachment(file) {
  if (!file) return { valid: true, error: null };
  if (typeof file.size === 'number' && file.size > MAX_ATTACHMENT_BYTES) {
    return { valid: false, error: 'attachment-too-large' };
  }
  return { valid: true, error: null };
}
