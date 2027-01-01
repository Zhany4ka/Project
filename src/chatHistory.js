export const MESSAGES_STORAGE_KEY = 'all_messages';

export function newMessageId() {
  const words = window.crypto.getRandomValues(new Uint32Array(4));
  return Array.from(words, word => word.toString(16).padStart(8, '0')).join('');
}

function defaultStorage() {
  return typeof globalThis !== 'undefined' ? globalThis.localStorage : undefined;
}

/**
 * Persists the whole message history. Returns false instead of throwing when
 * the browser refuses the write (for example, when the quota is exceeded),
 * so callers can keep their in-memory state unchanged and tell the user.
 */
export function saveMessages(messages, storage = defaultStorage()) {
  if (!Array.isArray(messages)) return false;
  try {
    storage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(messages));
    return true;
  } catch {
    return false;
  }
}

export function readMessages(storage = defaultStorage()) {
  let savedMessages;
  try {
    savedMessages = JSON.parse(storage.getItem(MESSAGES_STORAGE_KEY));
  } catch {
    return [];
  }

  if (!Array.isArray(savedMessages)) return [];
  const messages = savedMessages
    .filter(message => message && typeof message.sender === 'string' && typeof message.text === 'string')
    .map((message, index) => {
      const normalized = { ...message, id: message.id ?? 'legacy-' + index };
      delete normalized.isTargeted;
      return normalized;
    });

  return messages.map(message => {
    if (!message.replyTo || message.replyTo.id) return message;

    const { sender, timestamp, text } = message.replyTo;
    const original = messages.find(candidate => candidate.sender === sender && candidate.timestamp === timestamp);
    return { ...message, replyTo: { id: original?.id, sender, text } };
  });
}
