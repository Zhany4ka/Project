export const EXPORT_FORMAT_VERSION = 1;
export const EXPORT_APP_NAME = 'zhany4ka-chat';

function toIsoString(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

function exportReply(replyTo) {
  if (!replyTo || typeof replyTo !== 'object') return null;
  if (typeof replyTo.sender !== 'string' || typeof replyTo.text !== 'string') return null;
  return {
    id: typeof replyTo.id === 'string' && replyTo.id ? replyTo.id : null,
    sender: replyTo.sender,
    text: replyTo.text,
  };
}

/**
 * Builds a portable, privacy-conscious snapshot of the history. Embedded
 * attachment data (base64 data URLs) is deliberately left out and only the
 * original file name is recorded, so exports stay small and do not duplicate
 * file contents.
 */
export function buildHistoryExport(messages, exportedAt = new Date()) {
  const list = Array.isArray(messages) ? messages : [];
  return {
    app: EXPORT_APP_NAME,
    formatVersion: EXPORT_FORMAT_VERSION,
    exportedAt: toIsoString(exportedAt),
    messageCount: list.length,
    messages: list
      .filter(message => message && typeof message === 'object')
      .map(message => ({
        id: typeof message.id === 'string' ? message.id : null,
        sender: typeof message.sender === 'string' ? message.sender : '',
        text: typeof message.text === 'string' ? message.text : '',
        timestamp: typeof message.timestamp === 'string' ? message.timestamp : null,
        replyTo: exportReply(message.replyTo),
        attachmentFileName: message.file
          ? (typeof message.fileName === 'string' && message.fileName ? message.fileName : 'attachment')
          : null,
      })),
  };
}

export function serializeHistory(messages, exportedAt = new Date()) {
  return JSON.stringify(buildHistoryExport(messages, exportedAt), null, 2);
}

/**
 * Returns a file name with an ISO date, for example chat-history-2025-01-02.json.
 */
export function historyFileName(exportedAt = new Date()) {
  const iso = toIsoString(exportedAt);
  return `chat-history-${iso.slice(0, 10)}.json`;
}
