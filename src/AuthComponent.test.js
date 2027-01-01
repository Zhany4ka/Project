import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AuthComponent from './AuthComponent';
import { isPasswordRecord } from './auth/passwordHash';

jest.setTimeout(15000);

const PASSWORD = 'sample-password';

function fillForm(username, password) {
  fireEvent.change(screen.getByPlaceholderText('Имя пользователя'), { target: { value: username } });
  fireEvent.change(screen.getByPlaceholderText('Пароль'), { target: { value: password } });
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('logs in with a registered password and reports the trimmed user name', async () => {
  localStorage.setItem('user_Alice', 'plain-legacy-password');
  const onLogin = jest.fn();
  const onRegister = jest.fn();
  render(<AuthComponent onLogin={onLogin} onRegister={onRegister} />);

  fillForm('  Alice  ', 'plain-legacy-password');
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }));

  await waitFor(() => expect(onLogin).toHaveBeenCalledWith('Alice'), { timeout: 5000 });
  expect(onRegister).not.toHaveBeenCalled();
  // The legacy value is migrated during login.
  expect(isPasswordRecord(localStorage.getItem('user_Alice'))).toBe(true);
});

test('shows an inline error for a wrong password without using alert()', async () => {
  localStorage.setItem('user_Alice', 'plain-legacy-password');
  const onLogin = jest.fn();
  const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});
  render(<AuthComponent onLogin={onLogin} onRegister={jest.fn()} />);

  fillForm('Alice', 'wrong-password');
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Неправильный логин или пароль.');
  expect(onLogin).not.toHaveBeenCalled();
  expect(alertSpy).not.toHaveBeenCalled();
  expect(localStorage.getItem('user_Alice')).toBe('plain-legacy-password');
});

test('registers a new account with a hashed password', async () => {
  const onLogin = jest.fn();
  const onRegister = jest.fn();
  render(<AuthComponent onLogin={onLogin} onRegister={onRegister} />);

  fillForm('  Bob  ', PASSWORD);
  fireEvent.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

  await waitFor(() => expect(onRegister).toHaveBeenCalledWith('Bob'), { timeout: 5000 });
  expect(onLogin).not.toHaveBeenCalled();
  const stored = localStorage.getItem('user_Bob');
  expect(isPasswordRecord(stored)).toBe(true);
  expect(stored).not.toContain(PASSWORD);
});

test('rejects a short password with a validation message', async () => {
  const onRegister = jest.fn();
  render(<AuthComponent onLogin={jest.fn()} onRegister={onRegister} />);

  fillForm('Bob', 'short');
  fireEvent.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Пароль должен содержать минимум 8 символов.',
  );
  expect(onRegister).not.toHaveBeenCalled();
  expect(localStorage.getItem('user_Bob')).toBeNull();
});

test('rejects an invalid username', async () => {
  const onRegister = jest.fn();
  render(<AuthComponent onLogin={jest.fn()} onRegister={onRegister} />);

  fillForm('bad name', PASSWORD);
  fireEvent.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Имя пользователя может содержать только буквы, цифры, точку, дефис и подчёркивание.',
  );
  expect(onRegister).not.toHaveBeenCalled();
});

test('reports a taken username without calling onRegister', async () => {
  localStorage.setItem('user_Alice', 'plain-legacy-password');
  const onRegister = jest.fn();
  render(<AuthComponent onLogin={jest.fn()} onRegister={onRegister} />);

  fillForm('Alice', PASSWORD);
  fireEvent.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Это имя пользователя уже занято.');
  expect(onRegister).not.toHaveBeenCalled();
});

test('clears a previous error when the next attempt succeeds', async () => {
  const onLogin = jest.fn();
  const onRegister = jest.fn();
  render(<AuthComponent onLogin={onLogin} onRegister={onRegister} />);

  fillForm('Alice', 'wrong-password');
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Неправильный логин или пароль.');

  fillForm('Alice', 'another-password');
  fireEvent.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));
  await waitFor(() => expect(onRegister).toHaveBeenCalledWith('Alice'), { timeout: 5000 });
  // Wait until the form leaves the busy state before starting the next attempt.
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Войти' })).toBeEnabled(),
  );
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();

  fillForm('Alice', 'another-password');
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }));
  await waitFor(() => expect(onLogin).toHaveBeenCalledWith('Alice'), { timeout: 5000 });
});

test('ignores a second click while credentials are being verified', async () => {
  localStorage.setItem('user_Alice', 'plain-legacy-password');
  const onLogin = jest.fn();
  render(<AuthComponent onLogin={onLogin} onRegister={jest.fn()} />);

  fillForm('Alice', 'plain-legacy-password');
  const loginButton = screen.getByRole('button', { name: 'Войти' });
  fireEvent.click(loginButton);
  expect(loginButton).toBeDisabled();
  fireEvent.click(loginButton);

  await waitFor(() => expect(onLogin).toHaveBeenCalledTimes(1), { timeout: 5000 });
});
