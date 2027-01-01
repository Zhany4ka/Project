import React, { useRef, useEffect, useState } from 'react';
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
  const timestampDate = parseTimestamp(message.timestamp);
  useEffect(() => {
    if (isTargeted) {
      messageRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isTargeted]);
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [contextMenuPosition, setContextMenuPosition] = useState({ x: 0, y: 0 });
  const handleRightClick = (event) => {
    event.preventDefault();
    setShowContextMenu(true);
    setContextMenuPosition({ x: event.clientX, y: event.clientY });
  };
  const closeContextMenu = () => {
    setShowContextMenu(false);
  };
  useEffect(() => {
    window.addEventListener('click', closeContextMenu);
    return () => window.removeEventListener('click', closeContextMenu);
  }, []);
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
      {showContextMenu && (
        <div
          className="contextMenu"
          style={{
            top: `${contextMenuPosition.y}px`,
            left: `${contextMenuPosition.x}px`,
          }}
        >
          {message.sender === sender && (
            <>
              <button type="button" onClick={() => {
                onRequestEdit(message);
                setShowContextMenu(false);
              }}>
                Редактировать
              </button>
              <button type="button" onClick={() => {
                onRequestDelete(message);
                setShowContextMenu(false);
              }}>
                Удалить
              </button>
            </>
          )}
          <button type="button" onClick={() => {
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
