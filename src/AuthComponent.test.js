import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AuthComponent from './AuthComponent';
import { createPasswordRecord, isPasswordRecord } from './auth/passwordHash';

jest.setTimeout(15000);

const PASSWORD = 'sample-password';

function fillUsername(username) {
  fireEvent.change(screen.getByPlaceholderText('Имя пользователя'), { target: { value: username } });
}

function fillPasswords(password, confirmation) {
  fireEvent.change(screen.getByPlaceholderText('Пароль'), { target: { value: password } });
  if (confirmation !== undefined) {
    fireEvent.change(screen.getByPlaceholderText('Повторите пароль'), {
      target: { value: confirmation },
    });
  }
}

function goToRegister() {
  fireEvent.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
}

function goToLogin() {
  fireEvent.click(screen.getByRole('button', { name: 'У меня уже есть аккаунт' }));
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

  fillUsername('  Alice  ');
  fillPasswords('plain-legacy-password');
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

  fillUsername('Alice');
  fillPasswords('wrong-password');
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Неправильный логин или пароль.');
  expect(onLogin).not.toHaveBeenCalled();
  expect(alertSpy).not.toHaveBeenCalled();
  expect(localStorage.getItem('user_Alice')).toBe('plain-legacy-password');
});

test('registers a new account with a hashed password after confirmation', async () => {
  const onLogin = jest.fn();
  const onRegister = jest.fn();
  render(<AuthComponent onLogin={onLogin} onRegister={onRegister} />);

  goToRegister();
  fillUsername('  Bob  ');
  fillPasswords(PASSWORD, PASSWORD);
  fireEvent.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

  await waitFor(() => expect(onRegister).toHaveBeenCalledWith('Bob'), { timeout: 5000 });
  expect(onLogin).not.toHaveBeenCalled();
  const stored = localStorage.getItem('user_Bob');
  expect(isPasswordRecord(stored)).toBe(true);
  expect(stored).not.toContain(PASSWORD);
});

test('requires matching password confirmation before registering', async () => {
  const onRegister = jest.fn();
  render(<AuthComponent onLogin={jest.fn()} onRegister={onRegister} />);

  goToRegister();
  fillUsername('Bob');
  fillPasswords(PASSWORD, 'different-password');
  fireEvent.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Пароли не совпадают.');
  expect(onRegister).not.toHaveBeenCalled();
  expect(localStorage.getItem('user_Bob')).toBeNull();
});

test('rejects a short password with a validation message', async () => {
  const onRegister = jest.fn();
  render(<AuthComponent onLogin={jest.fn()} onRegister={onRegister} />);

  goToRegister();
  fillUsername('Bob');
  fillPasswords('short', 'short');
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

  goToRegister();
  fillUsername('bad name');
  fillPasswords(PASSWORD, PASSWORD);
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

  goToRegister();
  fillUsername('Alice');
  fillPasswords(PASSWORD, PASSWORD);
  fireEvent.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Это имя пользователя уже занято.');
  expect(onRegister).not.toHaveBeenCalled();
});

test('hides the confirmation field in login mode and clears it when switching', () => {
  render(<AuthComponent onLogin={jest.fn()} onRegister={jest.fn()} />);

  expect(screen.queryByPlaceholderText('Повторите пароль')).not.toBeInTheDocument();
  expect(screen.getByText('Вход в локальный аккаунт')).toBeInTheDocument();

  goToRegister();
  expect(screen.getByText('Новый локальный аккаунт')).toBeInTheDocument();
  fillPasswords(PASSWORD, 'something-else');
  goToLogin();
  expect(screen.queryByPlaceholderText('Повторите пароль')).not.toBeInTheDocument();

  goToRegister();
  expect(screen.getByPlaceholderText('Повторите пароль')).toHaveValue('');
});

test('clears a previous error when the next attempt succeeds', async () => {
  const onLogin = jest.fn();
  const onRegister = jest.fn();
  render(<AuthComponent onLogin={onLogin} onRegister={onRegister} />);

  fillUsername('Alice');
  fillPasswords('wrong-password');
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Неправильный логин или пароль.');

  goToRegister();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  fillPasswords('another-password', 'another-password');
  fireEvent.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));
  await waitFor(() => expect(onRegister).toHaveBeenCalledWith('Alice'), { timeout: 5000 });
  // Wait until the form leaves the busy state before starting the next attempt.
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Зарегистрироваться' })).toBeEnabled(),
  );
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();

  goToLogin();
  fillPasswords('another-password');
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }));
  await waitFor(() => expect(onLogin).toHaveBeenCalledWith('Alice'), { timeout: 5000 });
});

test('ignores a second click while credentials are being verified', async () => {
  localStorage.setItem('user_Alice', 'plain-legacy-password');
  const onLogin = jest.fn();
  render(<AuthComponent onLogin={onLogin} onRegister={jest.fn()} />);

  fillUsername('Alice');
  fillPasswords('plain-legacy-password');
  const loginButton = screen.getByRole('button', { name: 'Войти' });
  fireEvent.click(loginButton);
  expect(loginButton).toBeDisabled();
  fireEvent.click(loginButton);

  await waitFor(() => expect(onLogin).toHaveBeenCalledTimes(1), { timeout: 5000 });
});

test('submits the form when Enter is pressed and reports the busy state', async () => {
  localStorage.setItem('user_Alice', 'plain-legacy-password');
  const onLogin = jest.fn();
  render(<AuthComponent onLogin={onLogin} onRegister={jest.fn()} />);

  fillUsername('Alice');
  fillPasswords('plain-legacy-password');
  const form = document.querySelector('form');
  expect(form).not.toBeNull();

  fireEvent.submit(form);
  expect(form).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByRole('button', { name: 'Войти' })).toBeDisabled();

  await waitFor(() => expect(onLogin).toHaveBeenCalledWith('Alice'), { timeout: 5000 });
});

test('toggles password visibility without changing the value', () => {
  render(<AuthComponent onLogin={jest.fn()} onRegister={jest.fn()} />);
  fillPasswords(PASSWORD);

  const input = screen.getByLabelText('Пароль');
  expect(input).toHaveAttribute('type', 'password');

  const show = screen.getByRole('button', { name: 'Показать пароль' });
  expect(show).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(show);

  expect(input).toHaveAttribute('type', 'text');
  expect(input).toHaveValue(PASSWORD);
  const hide = screen.getByRole('button', { name: 'Скрыть пароль' });
  expect(hide).toHaveAttribute('aria-pressed', 'true');

  fireEvent.click(hide);
  expect(input).toHaveAttribute('type', 'password');
  expect(input).toHaveValue(PASSWORD);
});

test('tells the user when legacy plain-text accounts exist', () => {
  localStorage.setItem('user_Alice', 'old-password');
  localStorage.setItem('user_Bob', 'another-old-password');
  render(<AuthComponent onLogin={jest.fn()} onRegister={jest.fn()} />);

  const notice = screen.getByRole('note');
  expect(notice).toHaveTextContent(
    'Найдено локальных аккаунтов со старым способом хранения пароля: 2.',
  );
  expect(notice).toHaveTextContent('при следующем входе');
  expect(notice).not.toHaveTextContent('Alice');
  expect(notice).not.toHaveTextContent('Bob');
});

test('does not show the legacy notice for PBKDF2 accounts', async () => {
  localStorage.setItem('user_Alice', await createPasswordRecord(PASSWORD, 1000));
  render(<AuthComponent onLogin={jest.fn()} onRegister={jest.fn()} />);

  expect(screen.queryByRole('note')).not.toBeInTheDocument();
});

test('keeps confirmation visibility independent and resets it when switching modes', () => {
  render(<AuthComponent onLogin={jest.fn()} onRegister={jest.fn()} />);
  goToRegister();
  fillPasswords(PASSWORD, PASSWORD);

  const password = screen.getByLabelText('Пароль');
  const confirmation = screen.getByLabelText('Повторите пароль');
  fireEvent.click(screen.getByRole('button', { name: 'Показать пароль' }));
  expect(password).toHaveAttribute('type', 'text');
  expect(confirmation).toHaveAttribute('type', 'password');

  fireEvent.click(screen.getByRole('button', { name: 'Показать подтверждение пароля' }));
  expect(confirmation).toHaveAttribute('type', 'text');

  goToLogin();
  goToRegister();
  expect(screen.getByLabelText('Пароль')).toHaveAttribute('type', 'password');
  expect(screen.getByLabelText('Повторите пароль')).toHaveAttribute('type', 'password');
});

test('submits the form in registration mode and shows a mismatch error', async () => {
  const onRegister = jest.fn();
  render(<AuthComponent onLogin={jest.fn()} onRegister={onRegister} />);

  goToRegister();
  fillUsername('Bob');
  fillPasswords(PASSWORD, 'different-password');
  fireEvent.submit(document.querySelector('form'));

  expect(await screen.findByRole('alert')).toHaveTextContent('Пароли не совпадают.');
  expect(onRegister).not.toHaveBeenCalled();
});
