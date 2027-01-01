import React, { useState } from 'react';

/**
 * Local demo controls shown to the Admin account:
 * - switches that enable or disable sending messages/files for other local
 *   accounts on this browser;
 * - a small tool that opens a custom modal with arbitrary content.
 *
 * These controls are a client-side demonstration only and are not a security
 * boundary: anything stored in the browser can be edited by its owner.
 */
function DevToolsPanel({
  isSendingAllowed,
  isFileSendingAllowed,
  onToggleSending,
  onToggleFiles,
  onOpenModal,
}) {
  const [customModalTitle, setCustomModalTitle] = useState('');
  const [customModalBody, setCustomModalBody] = useState('');
  const [customModalInput, setCustomModalInput] = useState(false);

  const openCustomModal = () => {
    onOpenModal({
      title: customModalTitle,
      body: customModalBody,
      input: customModalInput,
      onConfirm: null,
    });
  };

  return (
    <div className="devToolsPanel" id="devToolsPanel" role="region" aria-label="Настройки разработчика">
      <h3>Настройки разработчика</h3>
      <label>
        <input
          type="checkbox"
          checked={isSendingAllowed}
          onChange={onToggleSending}
        />
        Разрешить отправку сообщений
      </label>
      <br /><br />
      <label>
        <input
          type="checkbox"
          checked={isFileSendingAllowed}
          onChange={onToggleFiles}
        />
        Разрешить отправку файлов
      </label>
      <br /><br />
      <h4>Создать кастомное модальное окно:</h4>
      <input
        type="text"
        placeholder="Заголовок"
        aria-label="Заголовок окна"
        value={customModalTitle}
        onChange={event => setCustomModalTitle(event.target.value)}
      />
      <input
        type="text"
        placeholder="Содержание"
        aria-label="Содержание окна"
        value={customModalBody}
        onChange={event => setCustomModalBody(event.target.value)}
      />
      <label>
        <input
          type="checkbox"
          checked={customModalInput}
          onChange={() => setCustomModalInput(value => !value)}
        />
        Включить ввод в модальном окне
      </label>
      <button type="button" onClick={openCustomModal}>Открыть модальное окно</button>
    </div>
  );
}

export default DevToolsPanel;
