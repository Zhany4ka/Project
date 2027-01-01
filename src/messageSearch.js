function normalizeQuery(query) {
  return typeof query === 'string' ? query.trim().toLowerCase() : '';
}

/**
 * Filters messages by a case-insensitive substring of the text, the author's
 * name or the attachment's file name. An empty query returns a shallow copy
 * of the whole list; the input array is never mutated and a non-array input
 * yields an empty list.
 */
export function filterMessages(messages, query) {
  if (!Array.isArray(messages)) return [];
  const needle = normalizeQuery(query);
  if (!needle) return messages.slice();

  return messages.filter(message => {
    if (!message || typeof message !== 'object') return false;
    const haystack = [message.text, message.sender, message.fileName]
      .filter(value => typeof value === 'string')
      .map(value => value.toLowerCase());
    return haystack.some(value => value.includes(needle));
  });
}
