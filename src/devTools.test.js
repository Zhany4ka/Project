import { act, fireEvent, render, screen } from '@testing-library/react';
import ChatComponent from './ChatComponent';
import { MESSAGES_STORAGE_KEY } from './chatHistory';

beforeEach(() => {
  localStorage.clear();
});

function openDevTools() {
  fireEvent.click(screen.getByRole('button', { name: 'Настройки разработчика' }));
  return screen.getByRole('region', { name: 'Настройки разработчика' });
}

async function flushAsyncUpdates() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

test('shows the developer button and panel only for the Admin account', () => {
  const first = render(<ChatComponent currentUser="Alice" />);
  expect(screen.queryByRole('button', { name: 'Настройки разработчика' })).not.toBeInTheDocument();
  first.unmount();

  render(<ChatComponent currentUser="Admin" />);
  const button = screen.getByRole('button', { name: 'Настройки разработчика' });
  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('region', { name: 'Настройки разработчика' })).not.toBeInTheDocument();

  fireEvent.click(button);
  expect(button).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('region', { name: 'Настройки разработчика' })).toBeInTheDocument();

  fireEvent.click(button);
  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('region', { name: 'Настройки разработчика' })).not.toBeInTheDocument();
});

test('disabling message sending persists and blocks other accounts', async () => {
  const first = render(<ChatComponent currentUser="Admin" />);
  openDevTools();
  const sendingSwitch = screen.getByLabelText('Разрешить отправку сообщений');
  fireEvent.click(sendingSwitch);

  expect(sendingSwitch).not.toBeChecked();
  expect(localStorage.getItem('isSendingAllowed')).toBe('false');
  first.unmount();

  render(<ChatComponent currentUser="Alice" />);
  fireEvent.change(screen.getByPlaceholderText('Введите сообщение...'), {
    target: { value: 'Should not be sent' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));
  await flushAsyncUpdates();

  expect(screen.getByText('Отправка сообщений временно ограничена.')).toBeInTheDocument();
  expect(localStorage.getItem(MESSAGES_STORAGE_KEY)).toBeNull();
});

test('the Admin account can still send while sending is disabled', async () => {
  render(<ChatComponent currentUser="Admin" />);
  openDevTools();
  fireEvent.click(screen.getByLabelText('Разрешить отправку сообщений'));
  fireEvent.click(screen.getByRole('button', { name: 'Настройки разработчика' }));

  fireEvent.change(screen.getByPlaceholderText('Введите сообщение...'), {
    target: { value: 'Admin message' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));
  await flushAsyncUpdates();

  expect(JSON.parse(localStorage.getItem(MESSAGES_STORAGE_KEY))[0].text).toBe('Admin message');
});

test('disabling file attachments persists and disables the attach button', () => {
  render(<ChatComponent currentUser="Admin" />);
  openDevTools();
  const filesSwitch = screen.getByLabelText('Разрешить отправку файлов');
  expect(screen.getByRole('button', { name: 'Прикрепить файл' })).toBeEnabled();

  fireEvent.click(filesSwitch);
  expect(localStorage.getItem('isFileSendingAllowed')).toBe('false');
  expect(screen.getByRole('button', { name: 'Прикрепить файл' })).toBeDisabled();

  fireEvent.click(filesSwitch);
  expect(localStorage.getItem('isFileSendingAllowed')).toBe('true');
  expect(screen.getByRole('button', { name: 'Прикрепить файл' })).toBeEnabled();
});

test('opens the custom modal tool with the entered content and closes it with Ок', () => {
  render(<ChatComponent currentUser="Admin" />);
  openDevTools();

  fireEvent.change(screen.getByPlaceholderText('Заголовок'), { target: { value: 'Объявление' } });
  fireEvent.change(screen.getByPlaceholderText('Содержание'), { target: { value: 'Текст объявления' } });
  fireEvent.click(screen.getByLabelText('Включить ввод в модальном окне'));
  fireEvent.click(screen.getByRole('button', { name: 'Открыть модальное окно' }));

  const dialog = screen.getByRole('dialog', { name: 'Объявление' });
  expect(dialog).toHaveTextContent('Текст объявления');
  expect(screen.getByLabelText('Введите значение')).toHaveValue('');

  fireEvent.click(screen.getByRole('button', { name: 'Ок' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
