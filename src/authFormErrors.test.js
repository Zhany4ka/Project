import { fireEvent, render, screen, waitFor } from '@testing-library/react';

jest.mock('./auth/authService', () => ({
  loginUser: jest.fn(),
  registerUser: jest.fn(),
  countLegacyCredentials: jest.fn(() => 0),
}));

import AuthComponent from './AuthComponent';
import { loginUser, registerUser, countLegacyCredentials } from './auth/authService';

const FALLBACK = 'Не удалось выполнить действие. Попробуйте ещё раз.';

function fillAndSubmit({ username = 'Alice', password = 'sample-password', register = false } = {}) {
  if (register) {
    fireEvent.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
    fireEvent.change(screen.getByPlaceholderText('Повторите пароль'), { target: { value: password } });
  }
  fireEvent.change(screen.getByPlaceholderText('Имя пользователя'), { target: { value: username } });
  fireEvent.change(screen.getByPlaceholderText('Пароль'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: register ? 'Зарегистрироваться' : 'Войти' }));
}

beforeEach(() => {
  jest.clearAllMocks();
  countLegacyCredentials.mockReturnValue(0);
});

test('shows the fallback message when the auth service rejects', async () => {
  loginUser.mockRejectedValue(new Error('unexpected'));
  const onLogin = jest.fn();
  render(<AuthComponent onLogin={onLogin} onRegister={jest.fn()} />);

  fillAndSubmit();

  expect(await screen.findByRole('alert')).toHaveTextContent(FALLBACK);
  expect(onLogin).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Войти' })).toBeEnabled();
  expect(screen.getByPlaceholderText('Пароль')).toBeEnabled();
});

test('shows the fallback message for an unknown error code', async () => {
  loginUser.mockResolvedValue({ ok: false, error: 'some-new-code' });
  const onLogin = jest.fn();
  render(<AuthComponent onLogin={onLogin} onRegister={jest.fn()} />);

  fillAndSubmit();

  expect(await screen.findByRole('alert')).toHaveTextContent(FALLBACK);
  expect(screen.getByRole('alert')).not.toHaveTextContent('some-new-code');
  expect(onLogin).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Войти' })).toBeEnabled();
});

test('shows the fallback message when registration rejects', async () => {
  registerUser.mockRejectedValue(new Error('unexpected'));
  const onRegister = jest.fn();
  render(<AuthComponent onLogin={jest.fn()} onRegister={onRegister} />);

  fillAndSubmit({ register: true });

  expect(await screen.findByRole('alert')).toHaveTextContent(FALLBACK);
  expect(onRegister).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Зарегистрироваться' })).toBeEnabled();
});

test('does not call the callback when the service refuses the credentials', async () => {
  loginUser.mockResolvedValue({ ok: false, error: 'invalid-credentials' });
  const onLogin = jest.fn();
  render(<AuthComponent onLogin={onLogin} onRegister={jest.fn()} />);

  fillAndSubmit();

  expect(await screen.findByRole('alert')).toHaveTextContent('Неправильный логин или пароль.');
  expect(onLogin).not.toHaveBeenCalled();
});

test('passes the canonical username returned by the service', async () => {
  loginUser.mockResolvedValue({ ok: true, error: null, username: 'Alice', migrated: false });
  const onLogin = jest.fn();
  render(<AuthComponent onLogin={onLogin} onRegister={jest.fn()} />);

  fillAndSubmit({ username: '  Alice  ' });

  await waitFor(() => expect(onLogin).toHaveBeenCalledWith('Alice'));
  expect(loginUser).toHaveBeenCalledWith('  Alice  ', 'sample-password');
});
