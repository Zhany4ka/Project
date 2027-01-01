import { Message } from './Message';
import Modal from './components/Modal';
import { chatErrorMessage } from './messageRules';
import { prepareAttachment } from './fileAttachments';
import { useChatSettings } from './hooks/useChatSettings';
import { useMessages } from './hooks/useMessages';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import './App.css';

const weatherUnavailable = 'Не удалось загрузить данные о погоде.';

async function loadWeather(query, weatherKey, signal) {
  const params = new URLSearchParams({
    ...query, units: 'metric', lang: 'ru', appid: weatherKey
  });
  const response = await fetch('https://api.openweathermap.org/data/2.5/weather?' + params, { signal });
  if (!response.ok) {
    throw new Error('Не удалось загрузить данные о погоде.');
  }

  const data = await response.json();
  if (!data?.main || !data?.wind || !data?.weather?.[0]) {
    throw new Error('Ответ сервиса погоды неполный.');
  }
  return data;
}

function ChatComponent({ currentUser, onLogout }) {
  const weatherKey = process.env.REACT_APP_OPENWEATHER_API_KEY;
  const [sender, setSender] = useState("");
  const [text, setText] = useState("");
  const handleLogout = () => {
    onLogout();
    setAuthenticated(false);
    setSender("");
};
  // eslint-disable-next-line no-unused-vars
  const [authenticated, setAuthenticated] = useState(false);
;
  const { messages, sendMessage, editMessage, deleteMessage } = useMessages();
  const [targetId, setTargetId] = useState(null);
  const targetTimer = useRef(null);

  useEffect(() => () => clearTimeout(targetTimer.current), []);
  const [showDevTools, setShowDevTools] = useState(false);
  const {
    isSendingAllowed,
    isFileSendingAllowed,
    setSendingAllowed,
    setFileSendingAllowed,
  } = useChatSettings();
  const [file, setFile] = useState(null);
  const fileInputRef = useRef(null);
  const clearFileSelection = () => {
    setFile(null);
    // Reset the native input as well: otherwise picking the same file again
    // does not fire a change event and the attachment silently stays absent.
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const [weatherData, setWeatherData] = useState(null);
  const [loading, setLoading] = useState(Boolean(weatherKey));
  const weatherRequest = useRef(null);
  // Store only the id: the message itself is derived from the live history,
  // so edits and deletions of the original are reflected in the reply banner
  // and in the snapshot saved when the reply is sent.
  const [replyingToId, setReplyingToId] = useState(null);
  const replyingToMessage = replyingToId
    ? messages.find(message => message.id === replyingToId) || null
    : null;
  const [modal, setModal] = useState(null);
  const [customModalTitle, setCustomModalTitle] = useState("");
  const [customModalBody, setCustomModalBody] = useState("");
  const [customModalInput, setCustomModalInput] = useState(false);
  useEffect(() => {
    setSender(currentUser);
  }, [currentUser]);

  const requestWeather = useCallback(async (query) => {
    weatherRequest.current?.abort();
    const controller = new AbortController();
    weatherRequest.current = controller;
    setLoading(true);
    setWeatherData(null);

    try {
      const data = await loadWeather(query, weatherKey, controller.signal);
      if (!controller.signal.aborted) setWeatherData(data);
    } catch {
      // Keep the city selector available after a failed request.
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [weatherKey]);

  useEffect(() => {
    let mounted = true;
    if (weatherKey && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        if (mounted && !weatherRequest.current) {
          requestWeather({ lat: coords.latitude, lon: coords.longitude });
        }
      }, () => {
        if (mounted && !weatherRequest.current) setLoading(false);
      }, { timeout: 10000 });
    } else {
      setLoading(false);
    }
    return () => {
      mounted = false;
      weatherRequest.current?.abort();
      weatherRequest.current = null;
    };
  }, [requestWeather, weatherKey]);

  const handleSend = async () => {
    const canSend = isSendingAllowed || currentUser === 'Admin';
    const fileAllowed = isFileSendingAllowed || !file;

    if (!canSend) {
      openModal({ title: 'Ошибка', body: chatErrorMessage('sending-disabled') });
      return;
    }
    if (!text.trim()) {
      openModal({ title: 'Ошибка', body: chatErrorMessage('message-required') });
      return;
    }
    if (!fileAllowed) {
      openModal({ title: 'Ошибка', body: chatErrorMessage('attachment-disabled') });
      return;
    }

    let attachment = { file: null, fileName: null };
    if (file) {
      const prepared = await prepareAttachment(file);
      if (!prepared.ok) {
        openModal({ title: 'Ошибка', body: chatErrorMessage(prepared.error) });
        return;
      }
      attachment = { file: prepared.file, fileName: prepared.fileName };
    }

    const result = sendMessage({
      sender,
      text,
      file: attachment.file,
      fileName: attachment.fileName,
      replyTo: replyingToMessage
        ? { id: replyingToMessage.id, sender: replyingToMessage.sender, text: replyingToMessage.text }
        : null,
    });
    if (!result.ok) {
      openModal({ title: 'Ошибка', body: chatErrorMessage(result.error) });
      return;
    }
    setReplyingToId(null);
    setText('');
    clearFileSelection();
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
  const toggleDevTools = () => {
    setShowDevTools(!showDevTools);
};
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
//Убирает необходимость нажимать на кнопку для отправки сообщений (Достаточно нажать Enter)
const handleKeyPress = (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
      handleSend();
      event.preventDefault(); 
  }
};
  return (
        <div id="chatContainer">
            <div id="header">Чат</div>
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
            {weatherKey && <div className="weather-widget">
              <button className="weather-change-btn" onClick={openCityModal}>Выбрать город</button>
    {
        loading ? (
            <div>Загрузка данных о погоде...</div>
        ) : weatherData ? (
          <div>
          <div className="weather-header">
              <h3>Погода в {weatherData.name}</h3>
          </div>     
          <div className="weather-info">     
              <img 
                  src={`https://openweathermap.org/img/wn/${weatherData.weather[0].icon}.png`}
                  alt={weatherData.weather[0].description} 
                  className="weather-icon" 
              />
              <span className="weather-temperature">🌡 {Math.round(weatherData.main.temp)}°C</span>
              <span className="weather-humidity">Влажность: {weatherData.main.humidity}%</span>
              <span className="weather-wind">Ветер: {weatherData.wind.speed} м/с</span>
              <span className="weather-pressure">Давление: {weatherData.main.pressure} гПа</span>
              {weatherData.main.temp <= 0 && <button className="weather-warning cold">❄️</button>}
              {weatherData.main.temp >= 30 && <button className="weather-warning hot">🔥</button>}
          </div>
      </div>     
        ) : (
            <div>{weatherUnavailable}</div>
        )
    }
</div>}
            {showDevTools && (
            <div className="devToolsPanel">
              <h3>Настройки разработчика</h3>
              <label>
            <input 
                type="checkbox" 
                checked={isSendingAllowed} 
                onChange={() => setSendingAllowed(!isSendingAllowed)} 
            />
            Разрешить отправку сообщений
            </label>
            <br/><br/>
            <label>
            <input 
                type="checkbox" 
                checked={isFileSendingAllowed} 
                onChange={() => setFileSendingAllowed(!isFileSendingAllowed)} 
            />
            Разрешить отправку файлов
            </label>
            <br/><br/>
            <h4>Создать кастомное модальное окно:</h4>
    <input 
      type="text" 
      placeholder="Заголовок"
      value={customModalTitle}
      onChange={(e) => setCustomModalTitle(e.target.value)}
    />
    <input 
      type="text" 
      placeholder="Содержание"
      value={customModalBody}
      onChange={(e) => setCustomModalBody(e.target.value)}
    />
    <label>
      <input 
        type="checkbox" 
        checked={customModalInput}
        onChange={() => setCustomModalInput(!customModalInput)}
      />
      Включить ввод в модальном окне
    </label>
    <button onClick={() => {
      openModal({
        title: customModalTitle,
        body: customModalBody,
        input: customModalInput,
        onConfirm: null
      });
    }}>Открыть модальное окно</button>
            </div>
            )}   
            <>
            <>
        <button className="logout-button" onClick={handleLogout}>Выход</button>
    </>
                <div id="messages">
                    {messages.map((message) => (
                        <Message
                            key={message.id}
                            isTargeted={message.id === targetId}
                            message={message}
                            onRequestEdit={openEditModal}
                            onRequestDelete={openDeleteModal}
                            sender={sender}
                            setReplyingToMessage={(message) => setReplyingToId(message ? message.id : null)}
                            goToOriginalMessage={goToOriginalMessage}
                        />
                    ))}
                </div>
                {
            replyingToMessage && (
                <div className="replying-to">
                    Отвечаете на: {replyingToMessage.text}
                    <button onClick={() => setReplyingToId(null)}>✖</button>
                </div>
            )
        }
                <div id="inputContainer">
                {file && (
          <span className="attached-file">
            {file.name}
                    <button
                      type="button"
                      className="remove-file-btn"
                      onClick={clearFileSelection}
                      aria-label="Убрать вложение"
                    >
                      ✖
                    </button>
          </span>
        )}
                <button className="uploadFileButton" onClick={() => fileInputRef.current.click()}>
    📎
                </button>
                    <input type="file" style={{display: 'none'}} ref={fileInputRef} onChange={(e) => setFile(e.target.files[0] || null)} />
                    <input
                        type="text"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder="Введите сообщение..."
                    />
                    <button onClick={handleSend}>➤</button>
                </div>
                {currentUser === "Admin" && (
                <button className="devToolsButton" onClick={toggleDevTools}>D</button>
            )}
            </>
    </div>
);
}
export default ChatComponent;
