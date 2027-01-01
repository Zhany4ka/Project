import { act, fireEvent, render, screen } from '@testing-library/react';
import ChatComponent from './ChatComponent';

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
    fireEvent.click(screen.getByRole('button', { name: '➤' }));

    act(() => {
      jest.advanceTimersByTime(3000);
    });
    expect(document.querySelector('.flashing-message')).toBeNull();
    expect(screen.getByText('New message')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('all_messages'))).toHaveLength(3);
  } finally {
    jest.useRealTimers();
    HTMLElement.prototype.scrollIntoView = oldScrollIntoView;
    if (originalCrypto) Object.defineProperty(window, 'crypto', originalCrypto);
    else delete window.crypto;
  }
});
