import React, { useEffect, useRef, useState } from 'react';
import { MAX_MESSAGE_LENGTH } from '../messageRules';
import { readDraft, saveDraft } from '../draftStorage';

/**
 * Owns the draft of a new message (text and optional File).
 *
 * Props:
 * - onSend({ text, file }): called on submit. It may be async and must
 *   resolve to { ok: boolean }. The draft is cleared only when ok is true;
 *   errors are reported by the parent.
 * - canAttach: whether the file picker is available.
 * - draftKey: optional localStorage key under which the unsent text is kept.
 */
function MessageComposer({ onSend, canAttach = true, draftKey }) {
  const [text, setText] = useState(() => (draftKey ? readDraft(draftKey) : ''));
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const refocusRef = useRef(false);

  const hasText = text.trim().length > 0;
  const canSend = hasText && !busy;
  const showCounter = text.length > MAX_MESSAGE_LENGTH - 200;

  // The textarea is disabled while busy, so it can only be focused after the
  // busy state has been rendered as false.
  useEffect(() => {
    if (busy || !refocusRef.current) return;
    refocusRef.current = false;
    if (textareaRef.current) textareaRef.current.focus();
  }, [busy]);

  useEffect(() => {
    if (!draftKey) return;
    saveDraft(draftKey, text);
  }, [draftKey, text]);

  const clearFile = () => {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const submit = async () => {
    if (!canSend) return;
    setBusy(true);
    try {
      const result = await onSend({ text, file });
      if (result && result.ok) {
        setText('');
        setFile(null);
        refocusRef.current = true;
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    } catch {
      // Sending errors are reported by the parent; keep the draft for retry.
    } finally {
      setBusy(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key !== 'Enter' || event.shiftKey) return;
    // Enter confirms an IME composition (for example while typing Chinese or
    // Japanese); it must not send the half-composed message.
    if (event.nativeEvent && event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  };

  return (
    <div id="inputContainer">
      {file && (
        <span className="attached-file">
          {file.name}
          <button
            type="button"
            className="remove-file-btn"
            onClick={clearFile}
            aria-label="Убрать вложение"
          >
            ✖
          </button>
        </span>
      )}
      <button
        type="button"
        className="uploadFileButton"
        onClick={() => fileInputRef.current && fileInputRef.current.click()}
        disabled={!canAttach}
        aria-label="Прикрепить файл"
      >
        <span aria-hidden="true">📎</span>
      </button>
      <input
        type="file"
        style={{ display: 'none' }}
        ref={fileInputRef}
        onChange={(event) => setFile(event.target.files[0] || null)}
      />
      {showCounter && (
        <span className="character-counter">
          {text.length} / {MAX_MESSAGE_LENGTH}
        </span>
      )}
      <textarea
        ref={textareaRef}
        className="message-input"
        rows={1}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Введите сообщение..."
        aria-label="Текст сообщения"
        maxLength={MAX_MESSAGE_LENGTH}
        disabled={busy}
      />
      <button
        type="button"
        className="send-button"
        onClick={submit}
        disabled={!canSend}
        aria-label="Отправить"
      >
        <span aria-hidden="true">➤</span>
      </button>
    </div>
  );
}

export default MessageComposer;
