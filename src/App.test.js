import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { createPasswordRecord } from './auth/passwordHash';
import { AUTH_STORAGE_KEY, USER_STORAGE_KEY } from './auth/session';

jest.setTimeout(15000);

const PASSWORD = 'sample-password';

async function seedAccount(username, password = PASSWORD) {
  // A low iteration count keeps the test fast; the default is covered elsewhere.
  localStorage.setItem(`user_${username}`, await createPasswordRecord(password, 1000));
}

function seedSession(username = 'Alice') {
  localStorage.setItem(AUTH_STORAGE_KEY, 'true');
  localStorage.setItem(USER_STORAGE_KEY, username);
}

function visit(pathname) {
  window.history.replaceState({}, '', pathname);
}

async function signIn(username, password = PASSWORD) {
  fireEvent.change(await screen.findByPlaceholderText('Имя пользователя'), { target: { value: username } });
  fireEvent.change(screen.getByPlaceholderText('Пароль'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }));
}

beforeEach(() => {
  localStorage.clear();
  visit('/');
});

test('shows the local login page to a signed-out user', async () => {
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Добро пожаловать!' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/login');
});

test('can load the chat without the optional weather key', async () => {
  localStorage.setItem('user_Example', 'sample-password');
  render(<App />);
  await signIn('Example');

  await waitFor(() => expect(window.location.pathname).toBe('/chat'), { timeout: 5000 });
  expect(await screen.findByPlaceholderText('Введите сообщение...')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Выбрать город' })).not.toBeInTheDocument();

  // Signing in upgrades a password saved by an older version to PBKDF2.
  const stored = localStorage.getItem('user_Example');
  expect(stored).toMatch(/^pbkdf2-sha256\$\d+\$[^$]+\$[^$]+$/);
  expect(stored).not.toContain('sample-password');
});

test('registers a new user and opens the chat', async () => {
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Создать аккаунт' }));
  fireEvent.change(screen.getByPlaceholderText('Имя пользователя'), { target: { value: 'Bob' } });
  fireEvent.change(screen.getByPlaceholderText('Пароль'), { target: { value: PASSWORD } });
  fireEvent.change(screen.getByPlaceholderText('Повторите пароль'), { target: { value: PASSWORD } });
  fireEvent.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

  await waitFor(() => expect(window.location.pathname).toBe('/chat'), { timeout: 5000 });
  expect(await screen.findByPlaceholderText('Введите сообщение...')).toBeInTheDocument();

  const stored = localStorage.getItem('user_Bob');
  expect(stored).toMatch(/^pbkdf2-sha256\$/);
  expect(stored).not.toContain(PASSWORD);
  expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBe('true');
  expect(localStorage.getItem(USER_STORAGE_KEY)).toBe('Bob');
});

test('keeps the user signed in after the app is mounted again', async () => {
  await seedAccount('Alice');
  const first = render(<App />);
  await signIn('Alice', PASSWORD);
  await waitFor(() => expect(window.location.pathname).toBe('/chat'), { timeout: 5000 });
  first.unmount();

  visit('/');
  render(<App />);
  expect(await screen.findByPlaceholderText('Введите сообщение...')).toBeInTheDocument();
  expect(window.location.pathname).toBe('/chat');
});

test('redirects an authenticated user away from the login page', async () => {
  seedSession('Alice');
  visit('/login');
  render(<App />);

  expect(await screen.findByPlaceholderText('Введите сообщение...')).toBeInTheDocument();
  expect(window.location.pathname).toBe('/chat');
});

test('redirects a signed-out user from the chat to the login page', async () => {
  visit('/chat');
  render(<App />);

  expect(await screen.findByRole('heading', { name: 'Добро пожаловать!' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/login');
});

test('treats a stale authentication flag without a user as signed out', async () => {
  localStorage.setItem(AUTH_STORAGE_KEY, 'true');
  visit('/chat');
  render(<App />);

  expect(await screen.findByRole('heading', { name: 'Добро пожаловать!' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/login');
});

test('redirects unknown paths according to the session state', async () => {
  visit('/does-not-exist');
  const first = render(<App />);
  expect(await screen.findByRole('heading', { name: 'Добро пожаловать!' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/login');
  first.unmount();

  seedSession('Alice');
  visit('/does-not-exist');
  render(<App />);
  expect(await screen.findByPlaceholderText('Введите сообщение...')).toBeInTheDocument();
  expect(window.location.pathname).toBe('/chat');
});

test('logout clears the stored session and returns to the login page', async () => {
  seedSession('Alice');
  visit('/chat');
  render(<App />);

  fireEvent.click(await screen.findByRole('button', { name: 'Выход' }));

  expect(await screen.findByRole('heading', { name: 'Добро пожаловать!' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/login');
  expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  expect(localStorage.getItem(USER_STORAGE_KEY)).toBeNull();
});
