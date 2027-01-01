import { useCallback, useEffect, useState } from 'react';
import {
  MESSAGES_STORAGE_KEY,
  createMessage,
  readMessages,
  saveMessages,
} from '../chatHistory';
import { validateMessageText } from '../messageRules';

/**
 * Owns the message list and all mutations of the local history. Every
 * mutation returns { ok, error } and only updates React state after the new
 * history was persisted successfully.
 */
export function useMessages() {
  const [messages, setMessages] = useState(() => readMessages());

  // Keep several open tabs of the same browser in sync. The storage event is
  // fired in every other tab when this tab writes the history (or clears it).
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key !== null && event.key !== MESSAGES_STORAGE_KEY) return;
      setMessages(readMessages());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const replaceMessages = useCallback((nextMessages) => {
    if (!saveMessages(nextMessages)) return false;
    setMessages(nextMessages);
    return true;
  }, []);

  const sendMessage = useCallback((draft) => {
    const textCheck = validateMessageText(draft && draft.text);
    if (!textCheck.valid) return { ok: false, error: textCheck.error };

    const message = createMessage({ ...draft, text: textCheck.text });
    if (!replaceMessages([...messages, message])) {
      return { ok: false, error: 'storage-unavailable' };
    }
    return { ok: true, error: null, message };
  }, [messages, replaceMessages]);

  const editMessage = useCallback((id, newText, actor) => {
    const target = messages.find(message => message.id === id);
    if (!target) return { ok: false, error: 'message-not-found' };
    if (target.sender !== actor) return { ok: false, error: 'not-allowed' };

    const textCheck = validateMessageText(newText);
    if (!textCheck.valid) return { ok: false, error: textCheck.error };

    const nextMessages = messages.map(message => {
      if (message.id === id) return { ...message, text: textCheck.text };
      // Replies store a snapshot of the original text; keep it in sync so an
      // edited message does not show stale quotes under its replies.
      if (message.replyTo && message.replyTo.id === id) {
        return { ...message, replyTo: { ...message.replyTo, text: textCheck.text } };
      }
      return message;
    });
    if (!replaceMessages(nextMessages)) {
      return { ok: false, error: 'storage-unavailable' };
    }
    return { ok: true, error: null };
  }, [messages, replaceMessages]);

  const deleteMessage = useCallback((id, actor) => {
    const target = messages.find(message => message.id === id);
    if (!target) return { ok: false, error: 'message-not-found' };
    if (target.sender !== actor) return { ok: false, error: 'not-allowed' };

    const nextMessages = messages.filter(message => message.id !== id);
    if (!replaceMessages(nextMessages)) {
      return { ok: false, error: 'storage-unavailable' };
    }
    return { ok: true, error: null };
  }, [messages, replaceMessages]);

  /**
   * Removes every message written by `actor` and keeps messages of other
   * authors. Replies written by others keep their quoted snapshot.
   */
  const deleteMessagesByAuthor = useCallback((actor) => {
    const ownMessages = messages.filter(message => message.sender === actor);
    if (ownMessages.length === 0) {
      return { ok: true, error: null, deleted: 0 };
    }

    const nextMessages = messages.filter(message => message.sender !== actor);
    if (!replaceMessages(nextMessages)) {
      return { ok: false, error: 'storage-unavailable' };
    }
    return { ok: true, error: null, deleted: ownMessages.length };
  }, [messages, replaceMessages]);

  return {
    messages,
    sendMessage,
    editMessage,
    deleteMessage,
    deleteMessagesByAuthor,
  };
}
