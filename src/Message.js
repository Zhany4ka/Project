import React, { useEffect, useRef, useState } from 'react';
import { formatFullTimestamp, formatTimestamp, parseTimestamp } from './formatTimestamp';

const MENU_ESTIMATED_WIDTH = 170;
const MENU_ESTIMATED_HEIGHT = 150;
const MENU_VIEWPORT_MARGIN = 8;

/**
 * Keeps a context menu inside the viewport. Coordinates are relative to the
 * viewport because the menu uses position: fixed.
 */
export function clampMenuPosition(x, y) {
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 0;
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 0;
  const maxX = Math.max(MENU_VIEWPORT_MARGIN, viewportWidth - MENU_ESTIMATED_WIDTH - MENU_VIEWPORT_MARGIN);
  const maxY = Math.max(MENU_VIEWPORT_MARGIN, viewportHeight - MENU_ESTIMATED_HEIGHT - MENU_VIEWPORT_MARGIN);
  return {
    x: Math.min(Math.max(x, MENU_VIEWPORT_MARGIN), maxX),
    y: Math.min(Math.max(y, MENU_VIEWPORT_MARGIN), maxY),
  };
}

export function Message({
  message,
  isTargeted = Boolean(message.isTargeted),
  onRequestEdit,
  onRequestDelete,
  onRequestCopy,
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
  const attachmentName = message.fileName || 'Вложение';

  useEffect(() => {
    if (isTargeted && messageRef.current) {
      const reducedMotion = typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      messageRef.current.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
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

  useEffect(() => {
    if (!showContextMenu) return undefined;
    // The menu is fixed to the viewport, so scrolling or resizing would leave
    // it floating next to the wrong message. Close it instead.
    const close = () => setShowContextMenu(false);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [showContextMenu]);

  const handleRightClick = (event) => {
    event.preventDefault();
    focusFirstItemRef.current = false;
    setContextMenuPosition(clampMenuPosition(event.clientX, event.clientY));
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
    setContextMenuPosition(clampMenuPosition(rect.left, rect.bottom));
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
    <div
      className={`message ${isOwn ? 'outgoing' : 'incoming'} ${isTargeted ? 'flashing-message' : ''}`}
      ref={messageRef}
      onContextMenu={handleRightClick}
    >
      <span className="sender">{message.sender}:</span>
      {message.replyTo && (
        <button
          type="button"
          className="replied-message"
          onClick={() => goToOriginalMessage(message.replyTo)}
          aria-label={`Перейти к исходному сообщению от ${message.replyTo.sender}`}
        >
          <span className="replied-sender">{message.replyTo.sender}: </span>
          {message.replyTo.text}
        </button>
      )}
      <span>{message.text}</span>
      {message.file && (
        <a
          className="message-attachment"
          href={message.file}
          download={message.fileName || 'attachment'}
          rel="noopener noreferrer"
          aria-label={`Скачать вложение: ${attachmentName}`}
        >
          <span aria-hidden="true">📎</span> {attachmentName}
        </a>
      )}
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
            onRequestCopy(message);
            setShowContextMenu(false);
          }}>
            Копировать
          </button>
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
