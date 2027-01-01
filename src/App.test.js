import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';

jest.setTimeout(15000);

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/');
});

test('shows the local login page to a signed-out user', async () => {
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Добро пожаловать!' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/login');
});

test('can load the chat without the optional weather key', async () => {
  localStorage.setItem('user_Example', 'sample-password');
  render(<App />);
  fireEvent.change(await screen.findByPlaceholderText('Имя пользователя'), { target: { value: 'Example' } });
  fireEvent.change(screen.getByPlaceholderText('Пароль'), { target: { value: 'sample-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Войти' }));

  await waitFor(() => expect(window.location.pathname).toBe('/chat'), { timeout: 5000 });
  expect(screen.getByPlaceholderText('Введите сообщение...')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Выбрать город' })).not.toBeInTheDocument();

  // Signing in upgrades a password saved by an older version to PBKDF2.
  const stored = localStorage.getItem('user_Example');
  expect(stored).toMatch(/^pbkdf2-sha256\$\d+\$[^$]+\$[^$]+$/);
  expect(stored).not.toContain('sample-password');
});
