import React, { useEffect, useRef, useState } from 'react';
import { formatFullTimestamp, formatTimestamp, parseTimestamp } from './formatTimestamp';

export function Message({
  message,
  isTargeted = Boolean(message.isTargeted),
  onRequestEdit,
  onRequestDelete,
  sender,
  setReplyingToMessage,
  goToOriginalMessage,
}) {
  const messageRef = useRef(null);
  const actionsButtonRef = useRef(null);
  const menuRef = useRef(null);
  const focusFirstItemRef = useRef(false);
  const timestampDate = parseTimestamp(message.timestamp);
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [contextMenuPosition, setContextMenuPosition] = useState({ x: 0, y: 0 });
  const isOwn = message.sender === sender;
  const menuId = `message-menu-${message.id}`;

  useEffect(() => {
    if (isTargeted && messageRef.current) {
      messageRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isTargeted]);

  // Move keyboard focus into the menu when it was opened with the keyboard.
  useEffect(() => {
    if (!showContextMenu || !focusFirstItemRef.current) return;
    focusFirstItemRef.current = false;
    const firstItem = menuRef.current ? menuRef.current.querySelector('button') : null;
    if (firstItem) firstItem.focus();
  }, [showContextMenu]);

  useEffect(() => {
    const closeOnOutsideClick = () => setShowContextMenu(false);
    window.addEventListener('click', closeOnOutsideClick);
    return () => window.removeEventListener('click', closeOnOutsideClick);
  }, []);

  useEffect(() => {
    // Remembering the trigger element lets Escape return focus to the button
    // that opened the menu instead of dropping it on <body>.
    const handleDocumentContextMenu = (event) => {
      if (messageRef.current && messageRef.current.contains(event.target)) return;
      setShowContextMenu(false);
    };
    window.addEventListener('contextmenu', handleDocumentContextMenu);
    return () => window.removeEventListener('contextmenu', handleDocumentContextMenu);
  }, []);

  useEffect(() => {
    if (!showContextMenu) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setShowContextMenu(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [showContextMenu]);

  const handleRightClick = (event) => {
    event.preventDefault();
    focusFirstItemRef.current = false;
    setContextMenuPosition({ x: event.clientX, y: event.clientY });
    setShowContextMenu(true);
  };

  const toggleMenuFromButton = (event) => {
    // The window click listener would otherwise close the menu immediately.
    event.stopPropagation();
    if (showContextMenu) {
      setShowContextMenu(false);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    focusFirstItemRef.current = true;
    setContextMenuPosition({ x: rect.right, y: rect.bottom });
    setShowContextMenu(true);
  };

  const handleTriggerKeyDown = (event) => {
    if (event.key === 'Escape' && showContextMenu) {
      event.stopPropagation();
      setShowContextMenu(false);
    }
  };

  const handleMenuKeyDown = (event) => {
    if (!menuRef.current) return;
    const items = Array.from(menuRef.current.querySelectorAll('button'));
    if (items.length === 0) return;
    const currentIndex = items.indexOf(document.activeElement);

    if (event.key === 'Escape') {
      event.stopPropagation();
      setShowContextMenu(false);
      if (actionsButtonRef.current) actionsButtonRef.current.focus();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(currentIndex + 1) % items.length].focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(currentIndex - 1 + items.length) % items.length].focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      items[0].focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      items[items.length - 1].focus();
    } else if (event.key === 'Tab') {
      setShowContextMenu(false);
    }
  };

  const menuItemClass = 'context-menu-item';

  return (
    <div className={`message outgoing ${isTargeted ? 'flashing-message' : ''}`} ref={messageRef} onContextMenu={handleRightClick}>
      <span className="sender">{message.sender}:</span>
      {message.replyTo && (
        <div className="replied-message" onClick={() => goToOriginalMessage(message.replyTo)}>
          <span className="replied-sender">{message.replyTo.sender}: </span>
          {message.replyTo.text}
        </div>
      )}
      <span>{message.text}</span>
      {message.file && <a href={message.file} target="_blank" rel="noreferrer" download={message.fileName}>📎</a>}
      <time
        className="message-timestamp"
        dateTime={timestampDate ? timestampDate.toISOString() : undefined}
        title={timestampDate ? formatFullTimestamp(timestampDate) : undefined}
      >
        {formatTimestamp(message.timestamp)}
      </time>
      <button
        type="button"
        className="message-actions-button"
        ref={actionsButtonRef}
        onClick={toggleMenuFromButton}
        onKeyDown={handleTriggerKeyDown}
        aria-label={`Действия с сообщением от ${message.sender}`}
        aria-haspopup="menu"
        aria-expanded={showContextMenu}
        aria-controls={showContextMenu ? menuId : undefined}
      >
        <span aria-hidden="true">⋯</span>
      </button>
      {showContextMenu && (
        <div
          className="contextMenu"
          id={menuId}
          role="menu"
          aria-label="Действия с сообщением"
          ref={menuRef}
          onKeyDown={handleMenuKeyDown}
          style={{
            top: `${contextMenuPosition.y}px`,
            left: `${contextMenuPosition.x}px`,
          }}
        >
          {isOwn && (
            <>
              <button type="button" role="menuitem" className={menuItemClass} onClick={() => {
                onRequestEdit(message);
                setShowContextMenu(false);
              }}>
                Редактировать
              </button>
              <button type="button" role="menuitem" className={menuItemClass} onClick={() => {
                onRequestDelete(message);
                setShowContextMenu(false);
              }}>
                Удалить
              </button>
            </>
          )}
          <button type="button" role="menuitem" className={menuItemClass} onClick={() => {
            setReplyingToMessage(message);
            setShowContextMenu(false);
          }}>
            Ответить
          </button>
        </div>
      )}
    </div>
  );
}
