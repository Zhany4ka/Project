import React, { useState } from 'react';
import { countLegacyCredentials, loginUser, registerUser } from './auth/authService';
import { AUTH_FALLBACK_MESSAGE, authErrorMessage } from './auth/messages';
import './App.css';

function AuthComponent({ onLogin, onRegister }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [legacyCount] = useState(() => countLegacyCredentials());

  const isRegister = mode === 'register';

  const switchMode = () => {
    setMode(isRegister ? 'login' : 'register');
    setError('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const submit = async () => {
    if (busy) return;
    setError('');

    if (isRegister && password !== confirmPassword) {
      setError(authErrorMessage('password-mismatch'));
      return;
    }

    setBusy(true);
    try {
      const result = isRegister
        ? await registerUser(username, password)
        : await loginUser(username, password);

      if (!result.ok) {
        setError(authErrorMessage(result.error));
        setBusy(false);
        return;
      }

      // The service trims the user name; pass the canonical value upward.
      if (isRegister) {
        onRegister(result.username);
      } else {
        onLogin(result.username);
      }
    } catch {
      setError(AUTH_FALLBACK_MESSAGE);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    submit();
  };

  return (
    <div id="authContainer">
      <h2>Добро пожаловать!</h2>
      <p className="auth-subtitle">
        {isRegister ? 'Новый локальный аккаунт' : 'Вход в локальный аккаунт'}
      </p>
      {legacyCount > 0 && (
        <p className="auth-message auth-warning" role="note">
          Найдено локальных аккаунтов со старым способом хранения пароля: {legacyCount}.
          {' '}Пароль будет переведён в защищённый формат при следующем входе в аккаунт.
        </p>
      )}
      <form className="auth-form" onSubmit={handleSubmit} aria-busy={busy} noValidate>
      <div className="inputWrapper">
        <span className="inputIcon" aria-hidden="true">👤</span>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Имя пользователя"
          aria-label="Имя пользователя"
          autoComplete="username"
          disabled={busy}
        />
      </div>
      <div className="inputWrapper">
        <span className="inputIcon" aria-hidden="true">🔑</span>
        <input
          id="auth-password"
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Пароль"
          aria-label="Пароль"
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          disabled={busy}
        />
        <button
          type="button"
          className="password-toggle"
          onClick={() => setShowPassword((visible) => !visible)}
          aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
          aria-pressed={showPassword}
          aria-controls="auth-password"
          disabled={busy}
        >
          <span aria-hidden="true">{showPassword ? '🙈' : '👁'}</span>
        </button>
      </div>
      {isRegister && (
        <div className="inputWrapper">
          <span className="inputIcon" aria-hidden="true">🔒</span>
          <input
            id="auth-confirm-password"
            type={showConfirmPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Повторите пароль"
            aria-label="Повторите пароль"
            autoComplete="new-password"
            disabled={busy}
          />
          <button
            type="button"
            className="password-toggle"
            onClick={() => setShowConfirmPassword((visible) => !visible)}
            aria-label={showConfirmPassword ? 'Скрыть подтверждение пароля' : 'Показать подтверждение пароля'}
            aria-pressed={showConfirmPassword}
            aria-controls="auth-confirm-password"
            disabled={busy}
          >
            <span aria-hidden="true">{showConfirmPassword ? '🙈' : '👁'}</span>
          </button>
        </div>
      )}
      {isRegister && (
        <p className="auth-hint">Минимум 8 символов. Пароль хранится только в виде хеша.</p>
      )}
      {error && (
        <p className="auth-message auth-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="auth-primary" disabled={busy}>
        {isRegister ? 'Зарегистрироваться' : 'Войти'}
      </button>
      <button type="button" className="auth-switch" onClick={switchMode} disabled={busy}>
        {isRegister ? 'У меня уже есть аккаунт' : 'Создать аккаунт'}
      </button>
      </form>
      <div className="footer">
        <a href="https://github.com/Zhany4ka/Project" target="_blank" rel="noopener noreferrer" className="githubLink">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-github" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.012 8.012 0 0 0 16 8c0-4.42-3.58-8-8-8z"/>
          </svg>
        </a>
        <p>Код распространяется по лицензии MIT.</p>
      </div>
    </div>
  );
}

export default AuthComponent;
