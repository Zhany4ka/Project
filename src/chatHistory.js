export function newMessageId() {
  const words = window.crypto.getRandomValues(new Uint32Array(4));
  return Array.from(words, word => word.toString(16).padStart(8, '0')).join('');
}

export function readMessages() {
  let savedMessages;
  try {
    savedMessages = JSON.parse(localStorage.getItem('all_messages'));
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
