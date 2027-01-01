import { act, fireEvent, render, screen, within } from '@testing-library/react';
import ChatComponent from './ChatComponent';
import { MESSAGES_STORAGE_KEY } from './chatHistory';

const original = { sender: 'Example', text: 'First line', timestamp: '2025-01-01T12:00:00.000Z' };
const reply = { sender: 'Example', text: 'Reply', timestamp: '2025-01-01T12:00:01.000Z', replyTo: original };

beforeEach(() => {
  localStorage.clear();
});

test('opens the chat when the saved history cannot be parsed', () => {
  localStorage.setItem('all_messages', '{');
  render(<ChatComponent currentUser="Example" />);
  expect(screen.getByPlaceholderText('Введите сообщение...')).toBeInTheDocument();
});

test('finds the original message after reload and keeps new messages when the highlight ends', async () => {
  localStorage.setItem('all_messages', JSON.stringify([original, reply]));
  jest.useFakeTimers();
  const oldScrollIntoView = HTMLElement.prototype.scrollIntoView;
  const originalCrypto = Object.getOwnPropertyDescriptor(window, 'crypto');
  HTMLElement.prototype.scrollIntoView = jest.fn();
  Object.defineProperty(window, 'crypto', {
    configurable: true,
    value: { getRandomValues: words => words.fill(37) },
  });

  try {
    render(<ChatComponent currentUser="Example" />);
    fireEvent.click(document.querySelector('.replied-message'));
    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.flashing-message')).toHaveTextContent('First line');

    const input = screen.getByPlaceholderText('Введите сообщение...');
    fireEvent.change(input, { target: { value: 'New message' } });
    fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      jest.advanceTimersByTime(3000);
    });
    expect(document.querySelector('.flashing-message')).toBeNull();
    expect(within(document.getElementById('messages')).getByText('New message')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('all_messages'))).toHaveLength(3);
  } finally {
    jest.useRealTimers();
    HTMLElement.prototype.scrollIntoView = oldScrollIntoView;
    if (originalCrypto) Object.defineProperty(window, 'crypto', originalCrypto);
    else delete window.crypto;
  }
});

test('keeps the draft and shows an error when the history cannot be saved', async () => {
  const originalSetItem = Storage.prototype.setItem;
  const setItemSpy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(function setItem(key, value) {
    if (key === MESSAGES_STORAGE_KEY) throw new Error('QuotaExceededError');
    return originalSetItem.call(this, key, value);
  });

  try {
    render(<ChatComponent currentUser="Example" />);
    const input = screen.getByPlaceholderText('Введите сообщение...');
    fireEvent.change(input, { target: { value: 'New message' } });
    fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText(
      'Не удалось сохранить данные: локальное хранилище браузера недоступно или переполнено.',
    )).toBeInTheDocument();
    expect(input).toHaveValue('New message');
    expect(localStorage.getItem(MESSAGES_STORAGE_KEY)).toBeNull();
    expect(within(document.getElementById('messages')).queryByText('New message')).not.toBeInTheDocument();
  } finally {
    setItemSpy.mockRestore();
  }
});
