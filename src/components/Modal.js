import React, { useEffect, useId, useRef, useState } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Accessible replacement for the hand-written modal markup.
 *
 * Props:
 * - title, body: content of the dialog (rendered as text/React nodes)
 * - input: show a single-line text field and pass its value to onConfirm
 * - initialValue: initial value of that field
 * - inputLabel: accessible name of the field
 * - confirmLabel, cancelLabel: button labels (defaults: "Ок", "Отмена")
 * - danger: style the confirm button as a destructive action
 * - onConfirm(value): called on submit. Return a non-empty string to show it
 *   as a validation error and keep the dialog open; return anything else to
 *   close the dialog.
 * - onClose(): called for Cancel, the close button, Escape and the backdrop.
 */
function Modal({
  title,
  body,
  input = false,
  initialValue = '',
  inputLabel = 'Введите значение',
  confirmLabel = 'Ок',
  cancelLabel = 'Отмена',
  danger = false,
  onConfirm,
  onClose,
}) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState('');
  const titleId = useId();
  const bodyId = useId();
  const inputId = useId();
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const previouslyFocused = useRef(null);

  useEffect(() => {
    previouslyFocused.current = typeof document !== 'undefined' ? document.activeElement : null;
    if (input && inputRef.current) {
      inputRef.current.focus();
    } else if (dialogRef.current) {
      dialogRef.current.focus();
    }
    return () => {
      const element = previouslyFocused.current;
      if (element && typeof element.focus === 'function' && document.contains(element)) {
        element.focus();
      }
    };
  }, [input]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR))
          .filter(element => element.getAttribute('aria-hidden') !== 'true');
        if (focusable.length === 0) {
          event.preventDefault();
          dialogRef.current.focus();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;

        if (!dialogRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        } else if (event.shiftKey && (active === first || active === dialogRef.current)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSubmit = (event) => {
    event.preventDefault();
    setError('');

    if (!onConfirm) {
      onClose();
      return;
    }

    const result = onConfirm(value);
    if (typeof result === 'string' && result) {
      setError(result);
      return;
    }
    onClose();
  };

  const handleBackdrop = (event) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <div className="modal" role="presentation" onMouseDown={handleBackdrop}>
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={body ? bodyId : undefined}
        ref={dialogRef}
        tabIndex={-1}
      >
        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-header">
            <span className="modal-title" id={titleId}>{title}</span>
            <button type="button" className="modal-close" onClick={onClose} aria-label="Закрыть окно">
              ✖
            </button>
          </div>
          <div className="modal-body">
            {body && <div id={bodyId}>{body}</div>}
            {input && (
              <input
                id={inputId}
                type="text"
                className="modal-input"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                aria-label={inputLabel}
                ref={inputRef}
              />
            )}
            {error && (
              <p className="modal-error" role="alert">
                {error}
              </p>
            )}
          </div>
          <div className="modal-footer">
            <button type="submit" className={danger ? 'danger' : undefined}>{confirmLabel}</button>
            <button type="button" onClick={onClose}>{cancelLabel}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Modal;
