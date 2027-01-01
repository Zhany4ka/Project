import { Message } from './Message';
import Modal from './components/Modal';
import MessageComposer from './components/MessageComposer';
import WeatherWidget from './components/WeatherWidget';
import DevToolsPanel from './components/DevToolsPanel';
import { chatErrorMessage } from './messageRules';
import { prepareAttachment } from './fileAttachments';
import { copyText } from './clipboard';
import { filterMessages } from './messageSearch';
import { historyFileName, serializeHistory } from './exportHistory';
import { downloadTextFile } from './download';
import { draftKey } from './draftStorage';
import { useChatSettings } from './hooks/useChatSettings';
import { useMessages } from './hooks/useMessages';
import { useWeather } from './hooks/useWeather';
import React, { useState, useEffect, useRef } from 'react';
import './App.css';

function ChatComponent({ currentUser, onLogout }) {
  const {
    messages,
    sendMessage,
    editMessage,
    deleteMessage,
    deleteMessagesByAuthor,
  } = useMessages();
  const [targetId, setTargetId] = useState(null);
  const targetTimer = useRef(null);
  const messagesRef = useRef(null);
  const previousMessageCount = useRef(messages.length);
  const statusTimer = useRef(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const hasSearch = searchQuery.trim().length > 0;
  const visibleMessages = filterMessages(messages, searchQuery);
  const ownMessageCount = messages.filter(message => message.sender === currentUser).length;

  useEffect(() => () => {
    clearTimeout(targetTimer.current);
    clearTimeout(statusTimer.current);
  }, []);
  useEffect(() => {
    // Follow the conversation when it grows, but do not jump on the initial
    // render or when a message is deleted.
    if (messages.length > previousMessageCount.current && messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
    previousMessageCount.current = messages.length;
  }, [messages.length]);
  const [showDevTools, setShowDevTools] = useState(false);
  const {
    isSendingAllowed,
    isFileSendingAllowed,
    setSendingAllowed,
    setFileSendingAllowed,
  } = useChatSettings();
  const {
    enabled: weatherEnabled,
    weather: weatherData,
    loading,
    requestWeather,
  } = useWeather();
  // Store only the id: the message itself is derived from the live history,
  // so edits and deletions of the original are reflected in the reply banner
  // and in the snapshot saved when the reply is sent.
  const [replyingToId, setReplyingToId] = useState(null);
  const replyingToMessage = replyingToId
    ? messages.find(message => message.id === replyingToId) || null
    : null;
  const [modal, setModal] = useState(null);

  const handleSend = async ({ text, file }) => {
    const canSend = isSendingAllowed || currentUser === 'Admin';
    const fileAllowed = isFileSendingAllowed || !file;

    if (!canSend) {
      openModal({ title: 'Ошибка', body: chatErrorMessage('sending-disabled') });
      return { ok: false };
    }
    if (typeof text !== 'string' || !text.trim()) {
      openModal({ title: 'Ошибка', body: chatErrorMessage('message-required') });
      return { ok: false };
    }
    if (!fileAllowed) {
      openModal({ title: 'Ошибка', body: chatErrorMessage('attachment-disabled') });
      return { ok: false };
    }

    let attachment = { file: null, fileName: null };
    if (file) {
      const prepared = await prepareAttachment(file);
      if (!prepared.ok) {
        openModal({ title: 'Ошибка', body: chatErrorMessage(prepared.error) });
        return { ok: false };
      }
      attachment = { file: prepared.file, fileName: prepared.fileName };
    }

    const result = sendMessage({
      sender: currentUser,
      text,
      file: attachment.file,
      fileName: attachment.fileName,
      replyTo: replyingToMessage
        ? { id: replyingToMessage.id, sender: replyingToMessage.sender, text: replyingToMessage.text }
        : null,
    });
    if (!result.ok) {
      openModal({ title: 'Ошибка', body: chatErrorMessage(result.error) });
      return { ok: false };
    }
    setReplyingToId(null);
    return { ok: true };
  };

  const openEditModal = (message) => {
    openModal({
      title: 'Редактировать сообщение',
      body: 'Введите новый текст сообщения:',
      input: true,
      initialValue: message.text,
      inputLabel: 'Новый текст сообщения',
      onConfirm: (newText) => {
        const result = editMessage(message.id, newText, currentUser);
        return result.ok ? undefined : chatErrorMessage(result.error);
      },
    });
  };

  const openDeleteModal = (message) => {
    openModal({
      title: 'Удалить сообщение?',
      body: 'Сообщение будет удалено из локальной истории без возможности восстановления.',
      confirmLabel: 'Удалить',
      danger: true,
      onConfirm: () => {
        const result = deleteMessage(message.id, currentUser);
        return result.ok ? undefined : chatErrorMessage(result.error);
      },
    });
  };

  const showStatus = (text) => {
    if (statusTimer.current) clearTimeout(statusTimer.current);
    setStatusMessage(text);
    statusTimer.current = setTimeout(() => setStatusMessage(''), 2000);
  };

  const handleCopy = async (message) => {
    const copied = await copyText(message.text);
    if (copied) {
      showStatus('Текст сообщения скопирован.');
    } else {
      setStatusMessage('');
      openModal({
        title: 'Не удалось скопировать',
        body: 'Браузер не разрешил доступ к буферу обмена. Выделите текст сообщения и скопируйте его вручную.',
      });
    }
  };

  const handleExport = () => {
    const exportedAt = new Date();
    const downloaded = downloadTextFile(
      historyFileName(exportedAt),
      serializeHistory(messages, exportedAt),
      'application/json',
    );

    if (downloaded) {
      showStatus('История экспортирована в файл.');
    } else {
      setStatusMessage('');
      openModal({
        title: 'Не удалось экспортировать',
        body: 'Браузер не поддерживает скачивание файлов. Попробуйте другой браузер.',
      });
    }
  };

  const openClearOwnModal = () => {
    if (ownMessageCount === 0) return;
    openModal({
      title: 'Очистить мои сообщения?',
      body: `Будут удалены все ваши сообщения (${ownMessageCount}) из локальной истории. Действие нельзя отменить.`,
      confirmLabel: 'Очистить',
      danger: true,
      onConfirm: () => {
        const result = deleteMessagesByAuthor(currentUser);
        return result.ok ? undefined : chatErrorMessage(result.error);
      },
    });
  };

  const toggleDevTools = () => setShowDevTools((open) => !open);

  const openModal = (content) => {
    setModal({ input: false, onConfirm: null, ...content });
  };

  const closeModal = () => {
    setModal(null);
  };

  function goToOriginalMessage(targetMessage) {
    if (!messages.some(message => message.id === targetMessage.id)) return;

    clearTimeout(targetTimer.current);
    setTargetId(targetMessage.id);
    targetTimer.current = setTimeout(() => setTargetId(null), 3000);
  }
const openCityModal = () => {
  openModal({
      title: 'Введите город',
      body: 'Введите название города:',
      input: true,
      inputLabel: 'Название города',
      onConfirm: (cityName) => {
        const city = typeof cityName === 'string' ? cityName.trim() : '';
        if (!city) return 'Введите название города.';
        requestWeather({ q: city });
        return undefined;
      }
  });
};
  return (
        <div id="chatContainer">
            <header id="header">
                <h1 className="chat-title">Чат</h1>
                <span className="current-user">Вы вошли как {currentUser}</span>
            </header>
            <div className="chat-toolbar">
                <input
                    type="search"
                    className="message-search"
                    placeholder="Поиск по сообщениям"
                    aria-label="Поиск по сообщениям"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                />
                {hasSearch && (
                    <span className="search-summary" aria-live="polite">
                        Найдено: {visibleMessages.length}
                    </span>
                )}
                {hasSearch && (
                    <button
                        type="button"
                        className="search-clear"
                        onClick={() => setSearchQuery('')}
                        aria-label="Очистить поиск"
                    >
                        ✖
                    </button>
                )}
                <button
                    type="button"
                    className="export-button"
                    onClick={handleExport}
                    disabled={messages.length === 0}
                    title="Скачать историю в формате JSON"
                >
                    Экспорт
                </button>
                <button
                    type="button"
                    className="clear-own-button"
                    onClick={openClearOwnModal}
                    disabled={ownMessageCount === 0}
                    aria-label="Очистить мои сообщения"
                    title="Удалить все ваши сообщения из локальной истории"
                >
                    Очистить мои
                </button>
            </div>
            {modal && (
        <Modal
          title={modal.title}
          body={modal.body}
          input={Boolean(modal.input)}
          initialValue={modal.initialValue || ''}
          inputLabel={modal.inputLabel}
          confirmLabel={modal.confirmLabel}
          cancelLabel={modal.cancelLabel}
          danger={Boolean(modal.danger)}
          onConfirm={modal.onConfirm}
          onClose={closeModal}
        />
      )}
            {weatherEnabled && (
              <WeatherWidget weather={weatherData} loading={loading} onChooseCity={openCityModal} />
            )}
            {statusMessage && (
              <span className="visually-hidden" role="status">{statusMessage}</span>
            )}
            {showDevTools && (
              <DevToolsPanel
                isSendingAllowed={isSendingAllowed}
                isFileSendingAllowed={isFileSendingAllowed}
                onToggleSending={() => setSendingAllowed(!isSendingAllowed)}
                onToggleFiles={() => setFileSendingAllowed(!isFileSendingAllowed)}
                onOpenModal={openModal}
              />
            )}<>
            <>
        <button type="button" className="logout-button" onClick={onLogout}>Выход</button>
    </>
                <div id="messages" role="log" aria-label="Сообщения" ref={messagesRef}>
                    {messages.length === 0 ? (
                        <p className="empty-history">Сообщений пока нет. Напишите первое сообщение.</p>
                    ) : visibleMessages.length === 0 ? (
                        <p className="empty-history">Ничего не найдено. Измените поисковый запрос.</p>
                    ) : (
                        visibleMessages.map((message) => (
                            <Message
                                key={message.id}
                                isTargeted={message.id === targetId}
                                message={message}
                                onRequestEdit={openEditModal}
                                onRequestDelete={openDeleteModal}
                                onRequestCopy={handleCopy}
                                sender={currentUser}
                                setReplyingToMessage={(message) => setReplyingToId(message ? message.id : null)}
                                goToOriginalMessage={goToOriginalMessage}
                            />
                        ))
                    )}
                </div>
                {
            replyingToMessage && (
                <div className="replying-to" role="status">
                    <span className="replying-to-text">Отвечаете на: {replyingToMessage.text}</span>
                    <button
                        type="button"
                        onClick={() => setReplyingToId(null)}
                        aria-label="Отменить ответ"
                    >
                        ✖
                    </button>
                </div>
            )
        }
                <MessageComposer
                    onSend={handleSend}
                    canAttach={isFileSendingAllowed}
                    draftKey={draftKey(currentUser)}
                />
                {currentUser === 'Admin' && (
                <button
                    type="button"
                    className="devToolsButton"
                    onClick={toggleDevTools}
                    aria-label="Настройки разработчика"
                    aria-expanded={showDevTools}
                    aria-controls={showDevTools ? 'devToolsPanel' : undefined}
                >
                    D
                </button>
            )}
            </>
    </div>
);
}
export default ChatComponent;
