export const MESSAGES_STORAGE_KEY = 'all_messages';

export function newMessageId() {
  const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    const words = cryptoApi.getRandomValues(new Uint32Array(4));
    return Array.from(words, word => word.toString(16).padStart(8, '0')).join('');
  }
  // Very old browsers without crypto.getRandomValues: ids only have to be
  // unique within this local history, they are not security tokens.
  const random = Math.random().toString(16).slice(2, 10).padEnd(8, '0');
  return `m-${Date.now().toString(16)}-${random}`;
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

function normalizeAttachmentUrl(file) {
  if (typeof file !== 'string') return null;
  const value = file.trim();
  if (!value) return null;
  // Attachments are data URLs; blob URLs are accepted for histories written
  // by older versions. Anything else (javascript:, http:, ...) is discarded.
  return /^(data|blob):/i.test(value) ? value : null;
}

function readReplySnapshot(replyTo) {
  if (!replyTo || typeof replyTo !== 'object' || Array.isArray(replyTo)) return null;
  if (typeof replyTo.sender !== 'string' || typeof replyTo.text !== 'string') return null;
  return {
    id: typeof replyTo.id === 'string' && replyTo.id ? replyTo.id : null,
    sender: replyTo.sender,
    text: replyTo.text,
  };
}

/**
 * Builds a new message in the same shape readMessages produces. Text and
 * sender are trimmed, attachments are reduced to strings and the reply is
 * stored as an immutable snapshot that is safe to persist.
 */
export function createMessage({
  sender,
  text,
  timestamp,
  file = null,
  fileName = null,
  replyTo = null,
  reported = false,
  id,
} = {}) {
  const normalizedTimestamp = typeof timestamp === 'string' && timestamp
    ? timestamp
    : new Date().toISOString();
  return {
    id: typeof id === 'string' && id ? id : newMessageId(),
    sender: typeof sender === 'string' ? sender.trim() : '',
    text: typeof text === 'string' ? text.trim() : '',
    timestamp: normalizedTimestamp,
    reported: reported === true,
    file: typeof file === 'string' && file ? file : null,
    fileName: typeof fileName === 'string' && fileName ? fileName : null,
    replyTo: readReplySnapshot(replyTo),
  };
}

function fallbackId(index, usedIds) {
  let id = `legacy-${index}`;
  let suffix = 0;
  while (usedIds.has(id)) {
    suffix += 1;
    id = `legacy-${index}-${suffix}`;
  }
  return id;
}

/**
 * Reads and normalises the stored history. Entries that are not objects with a
 * string sender and text are dropped; every remaining message gets a unique
 * id and a known shape, so the UI never renders data of an unexpected type.
 */
export function readMessages(storage = defaultStorage()) {
  let savedMessages;
  try {
    savedMessages = JSON.parse(storage.getItem(MESSAGES_STORAGE_KEY));
  } catch {
    return [];
  }

  if (!Array.isArray(savedMessages)) return [];

  const usedIds = new Set();
  const messages = [];
  const pendingReplies = [];

  savedMessages.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return;
    if (typeof entry.sender !== 'string' || typeof entry.text !== 'string') return;

    const candidateId = typeof entry.id === 'string' ? entry.id.trim() : '';
    const id = candidateId && !usedIds.has(candidateId)
      ? candidateId
      : fallbackId(index, usedIds);
    usedIds.add(id);

    messages.push({
      id,
      sender: entry.sender,
      text: entry.text,
      timestamp: typeof entry.timestamp === 'string' ? entry.timestamp : null,
      reported: entry.reported === true,
      file: normalizeAttachmentUrl(entry.file),
      fileName: typeof entry.fileName === 'string' && entry.fileName ? entry.fileName : null,
      replyTo: null,
    });

    if (entry.replyTo !== undefined && entry.replyTo !== null) {
      pendingReplies.push({ messageIndex: messages.length - 1, raw: entry.replyTo });
    }
  });

  // Older versions stored only a snapshot of the replied-to message. Resolve
  // its id by sender and timestamp so the "go to original" action still works.
  pendingReplies.forEach(({ messageIndex, raw }) => {
    const snapshot = readReplySnapshot(raw);
    if (!snapshot) return;

    let id = snapshot.id;
    if (!id) {
      const rawTimestamp = typeof raw.timestamp === 'string' ? raw.timestamp : null;
      const original = messages.find(candidate =>
        candidate.id !== messages[messageIndex].id
        && candidate.sender === raw.sender
        && candidate.timestamp === rawTimestamp);
      id = original ? original.id : null;
    }

    messages[messageIndex] = {
      ...messages[messageIndex],
      replyTo: { id, sender: snapshot.sender, text: snapshot.text },
    };
  });

  return messages;
}
