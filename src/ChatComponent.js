import { Message } from './Message';
import { newMessageId, readMessages, saveMessages } from './chatHistory';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import './App.css';

const weatherUnavailable = 'Не удалось загрузить данные о погоде.';
const storageErrorMessage = 'Не удалось сохранить данные: локальное хранилище браузера недоступно или переполнено.';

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
  const [messages, setMessages] = useState(readMessages);
  const [targetId, setTargetId] = useState(null);
  const targetTimer = useRef(null);

  useEffect(() => () => clearTimeout(targetTimer.current), []);
  const [showDevTools, setShowDevTools] = useState(false);
  const [isSendingAllowed, setSendingAllowed] = useState(
    localStorage.getItem("isSendingAllowed") !== "false" 
);
  const [isFileSendingAllowed, setFileSendingAllowed] = useState(
    localStorage.getItem("isFileSendingAllowed") !== "false"
);
  const [file, setFile] = useState(null);
  const removeFile = () => {
    setFile(null);
  };

  const fileInputRef = useRef(null);

  const [weatherData, setWeatherData] = useState(null);
  const [loading, setLoading] = useState(Boolean(weatherKey));
  const weatherRequest = useRef(null);
  const [replyingToMessage, setReplyingToMessage] = useState(null);
  const [isModalOpen, setModalOpen] = useState(false);
  const [modalContent, setModalContent] = useState({
  title: '',
  body: '',
  input: false,
  onConfirm: null
});
  const [customModalTitle, setCustomModalTitle] = useState("");
  const [customModalBody, setCustomModalBody] = useState("");
  const [customModalInput, setCustomModalInput] = useState(false);
  const [modalInputValue, setModalInputValue] = useState("");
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

  const handleSend = () => {
      if ((isSendingAllowed || currentUser === "Admin") && sender.trim() && text.trim() && (isFileSendingAllowed || !file)) {
          const newMessage = {
            id: newMessageId(),
            sender: sender.trim(),
            text: text.trim() ,
            timestamp: new Date().toISOString(), 
            reported: false ,
            file: file ? URL.createObjectURL(file) : null,
            fileName: file ? file.name : null ,
            replyTo: replyingToMessage ? {
              id: replyingToMessage.id,
              sender: replyingToMessage.sender,
              text: replyingToMessage.text,
            } : null,
          };
          const updatedMessages = [...messages, newMessage];
          if (!saveMessages(updatedMessages)) {
            openModal({
              title: 'Ошибка',
              body: storageErrorMessage
            });
            return;
          }
          setReplyingToMessage(null);
          setMessages(updatedMessages);
          setText("");
      } else if (!isSendingAllowed && currentUser !== "Admin") {
        openModal({
            title: 'Ошибка',
            body: 'Отправка сообщений временно ограничена.'
          });
      } else {
        openModal({
            title: 'Ошибка',
            body: 'Введите сообщение'
          });
      }
  };

  const handleEdit = (index, newText) => {
      const updatedMessages = messages.map((message, i) => i === index
        ? { ...message, text: newText }
        : message);
      if (!saveMessages(updatedMessages)) {
        openModal({
          title: 'Ошибка',
          body: storageErrorMessage
        });
        return;
      }
      setMessages(updatedMessages);
  };

  const handleDelete = (index) => {
      const updatedMessages = [...messages];
      updatedMessages.splice(index, 1);
      if (!saveMessages(updatedMessages)) {
        openModal({
          title: 'Ошибка',
          body: storageErrorMessage
        });
        return;
      }
      setMessages(updatedMessages);
  };
  const toggleDevTools = () => {
    setShowDevTools(!showDevTools);
};
  const openModal = (content) => {
    setModalContent(content);
    setModalOpen(true);
  };
  
  const closeModal = () => {
    setModalOpen(false);
    setModalContent({
      title: '',
      body: '',
      input: false,
      onConfirm: null
    });
    setModalInputValue('');
  };

  function goToOriginalMessage(targetMessage) {
    if (!messages.some(message => message.id === targetMessage.id)) return;

    clearTimeout(targetTimer.current);
    setTargetId(targetMessage.id);
    targetTimer.current = setTimeout(() => setTargetId(null), 3000);
  }
const fetchWeatherByCity = (cityName) => {
  const city = cityName.trim();
  if (city) requestWeather({ q: city });
};
const openCityModal = () => {
  openModal({
      title: 'Введите город',
      body: 'Введите название города:',
      input: true,
      onConfirm: (cityName) => fetchWeatherByCity(cityName)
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
            {isModalOpen && (
        <div className="modal">
          <div className="modal-content">
            <div className="modal-header">
              <span className="modal-title">{modalContent.title}</span>
              <button onClick={closeModal}>✖</button>
            </div>
            <div className="modal-body">
              {modalContent.body}
              {modalContent.input && (
                <input 
                  type="text" 
                  className="modal-input" 
                  value={modalInputValue} 
                  onChange={(e) => setModalInputValue(e.target.value)}
                />
              )}
            </div>
            <div className="modal-footer">
              <button onClick={() => {
                  modalContent.onConfirm && modalContent.onConfirm(modalInputValue);
                  closeModal();
              }}>Ок</button>
              <button onClick={closeModal}>Отмена</button>
            </div>
          </div>
        </div>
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
                onChange={() => {
                  const newState = !isSendingAllowed;
                  setSendingAllowed(newState);
                  localStorage.setItem("isSendingAllowed", newState.toString());
              }} 
            />
            Разрешить отправку сообщений
            </label>
            <br/><br/>
            <label>
            <input 
                type="checkbox" 
                checked={isFileSendingAllowed} 
                onChange={() => {
                    const newState = !isFileSendingAllowed;
                    setFileSendingAllowed(newState);
                    localStorage.setItem("isFileSendingAllowed", newState.toString());
                }} 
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
                    {messages.map((message, index) => (
                        <Message
                            key={message.id}
                            isTargeted={message.id === targetId}
                            message={message}
                            onEdit={(newText) => handleEdit(index, newText)}
                            onDelete={() => handleDelete(index)}
                            sender={sender}
                            setReplyingToMessage={setReplyingToMessage}
                            goToOriginalMessage={goToOriginalMessage}
                            openModal={openModal}
                        />
                    ))}
                </div>
                {
            replyingToMessage && (
                <div className="replying-to">
                    Отвечаете на: {replyingToMessage.text}
                    <button onClick={() => setReplyingToMessage(null)}>✖</button>
                </div>
            )
        }
                <div id="inputContainer">
                {file && (
          <span className="attached-file">
            {file.name}
            <button className="remove-file-btn" onClick={removeFile}>✖</button>
          </span>
        )}
                <button className="uploadFileButton" onClick={() => fileInputRef.current.click()}>
    📎
                </button>
                <input type="file" style={{display: 'none'}} ref={fileInputRef} onChange={(e) => setFile(e.target.files[0])} />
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
