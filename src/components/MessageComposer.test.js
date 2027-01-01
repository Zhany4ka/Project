import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import MessageComposer from './MessageComposer';
import { MAX_MESSAGE_LENGTH } from '../messageRules';

beforeEach(() => {
  localStorage.clear();
});

function renderComposer(props = {}) {
  const onSend = jest.fn().mockResolvedValue({ ok: true });
  const result = render(<MessageComposer onSend={onSend} {...props} />);
  return { ...result, onSend };
}

function type(value) {
  fireEvent.change(screen.getByPlaceholderText('Введите сообщение...'), { target: { value } });
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

test('renders a labelled textarea and a disabled send button while empty', () => {
  renderComposer();
  const textarea = screen.getByLabelText('Текст сообщения');
  expect(textarea).toHaveAttribute('placeholder', 'Введите сообщение...');
  expect(textarea).toHaveAttribute('maxlength', String(MAX_MESSAGE_LENGTH));
  expect(screen.getByRole('button', { name: 'Отправить' })).toBeDisabled();
});

test('enables sending only for non-blank text', () => {
  renderComposer();
  const send = screen.getByRole('button', { name: 'Отправить' });

  type('   ');
  expect(send).toBeDisabled();

  type('Hello');
  expect(send).toBeEnabled();
});

test('sends the trimmed-independent draft, clears it and refocuses the textarea after success', async () => {
  const { onSend } = renderComposer();
  type('  Hello  ');
  fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));
  await flush();

  expect(onSend).toHaveBeenCalledWith({ text: '  Hello  ', file: null });
  expect(screen.getByLabelText('Текст сообщения')).toHaveValue('');
  expect(screen.getByLabelText('Текст сообщения')).toHaveFocus();
  expect(screen.getByRole('button', { name: 'Отправить' })).toBeDisabled();
});

test('keeps the draft when sending fails', async () => {
  const onSend = jest.fn().mockResolvedValue({ ok: false, error: 'storage-unavailable' });
  render(<MessageComposer onSend={onSend} />);
  type('Keep me');
  fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));
  await flush();

  expect(screen.getByLabelText('Текст сообщения')).toHaveValue('Keep me');
  expect(screen.getByRole('button', { name: 'Отправить' })).toBeEnabled();
});

test('keeps the draft when the send handler throws', async () => {
  const onSend = jest.fn().mockRejectedValue(new Error('unexpected'));
  render(<MessageComposer onSend={onSend} />);
  type('Keep me too');
  fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));
  await flush();

  expect(screen.getByLabelText('Текст сообщения')).toHaveValue('Keep me too');
  expect(screen.getByRole('button', { name: 'Отправить' })).toBeEnabled();
});

test('sends on Enter but not on Shift+Enter', async () => {
  const { onSend } = renderComposer();
  const textarea = screen.getByLabelText('Текст сообщения');
  type('First');

  const shiftEnter = fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true });
  expect(shiftEnter).toBe(true);
  await flush();
  expect(onSend).not.toHaveBeenCalled();

  fireEvent.keyDown(textarea, { key: 'Enter' });
  await flush();
  expect(onSend).toHaveBeenCalledTimes(1);
  expect(onSend).toHaveBeenCalledWith({ text: 'First', file: null });
});

test('Enter does not send empty text', async () => {
  const { onSend } = renderComposer();
  fireEvent.keyDown(screen.getByLabelText('Текст сообщения'), { key: 'Enter' });
  await flush();
  expect(onSend).not.toHaveBeenCalled();
});

test('Enter during IME composition does not send', async () => {
  const { onSend } = renderComposer();
  type('ni');
  fireEvent.keyDown(screen.getByLabelText('Текст сообщения'), {
    key: 'Enter',
    isComposing: true,
  });
  await flush();
  expect(onSend).not.toHaveBeenCalled();
});

test('does not send twice while a send is in flight', async () => {
  let resolveSend;
  const onSend = jest.fn(() => new Promise(resolve => { resolveSend = resolve; }));
  render(<MessageComposer onSend={onSend} />);
  type('Once');
  const send = screen.getByRole('button', { name: 'Отправить' });

  fireEvent.click(send);
  expect(send).toBeDisabled();
  expect(screen.getByLabelText('Текст сообщения')).toBeDisabled();
  fireEvent.keyDown(screen.getByLabelText('Текст сообщения'), { key: 'Enter' });
  fireEvent.click(send);

  await act(async () => {
    resolveSend({ ok: true });
    await Promise.resolve();
  });

  expect(onSend).toHaveBeenCalledTimes(1);
  expect(send).toBeDisabled();
});

test('attaches a file, shows its name and passes it to onSend', async () => {
  const { onSend } = renderComposer();
  const file = new File(['hello'], 'hello.txt', { type: 'text/plain' });
  const input = document.querySelector('input[type="file"]');
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  fireEvent.change(input);
  expect(screen.getByText('hello.txt')).toBeInTheDocument();

  type('With a file');
  fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));
  await flush();

  expect(onSend).toHaveBeenCalledWith({ text: 'With a file', file });
  expect(screen.queryByText('hello.txt')).not.toBeInTheDocument();
  expect(input.value).toBe('');
});

test('removing the attachment clears the native file input', () => {
  renderComposer();
  const input = document.querySelector('input[type="file"]');
  const file = new File(['hello'], 'hello.txt', { type: 'text/plain' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  fireEvent.change(input);

  fireEvent.click(screen.getByRole('button', { name: 'Убрать вложение' }));

  expect(screen.queryByText('hello.txt')).not.toBeInTheDocument();
  expect(input.value).toBe('');
});

test('disables the attach button when attachments are not allowed', () => {
  renderComposer({ canAttach: false });
  expect(screen.getByRole('button', { name: 'Прикрепить файл' })).toBeDisabled();
});

test('enables the attach button by default', () => {
  renderComposer();
  expect(screen.getByRole('button', { name: 'Прикрепить файл' })).toBeEnabled();
});

test('shows a character counter only when approaching the limit', () => {
  renderComposer();

  type('a'.repeat(MAX_MESSAGE_LENGTH - 200));
  expect(screen.queryByText(/\/ \d+$/)).not.toBeInTheDocument();

  type('a'.repeat(MAX_MESSAGE_LENGTH - 199));
  expect(screen.getByText(`${MAX_MESSAGE_LENGTH - 199} / ${MAX_MESSAGE_LENGTH}`)).toBeInTheDocument();

  type('a'.repeat(MAX_MESSAGE_LENGTH));
  expect(screen.getByText(`${MAX_MESSAGE_LENGTH} / ${MAX_MESSAGE_LENGTH}`)).toBeInTheDocument();
});

describe('draft persistence', () => {
  const key = 'chatDraft:Alice';

  test('restores an unsent draft and saves further typing', () => {
    localStorage.setItem(key, 'Unsent draft');
    renderComposer({ draftKey: key });
    const textarea = screen.getByLabelText('Текст сообщения');
    expect(textarea).toHaveValue('Unsent draft');

    type('Updated draft');
    expect(localStorage.getItem(key)).toBe('Updated draft');
  });

  test('removes the stored draft after a successful send', async () => {
    localStorage.setItem(key, 'To send');
    renderComposer({ draftKey: key });
    fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));
    await flush();

    expect(localStorage.getItem(key)).toBeNull();
    expect(screen.getByLabelText('Текст сообщения')).toHaveValue('');
  });

  test('keeps the stored draft after a failed send', async () => {
    localStorage.setItem(key, 'Keep me');
    const onSend = jest.fn().mockResolvedValue({ ok: false });
    render(<MessageComposer onSend={onSend} draftKey={key} />);
    fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));
    await flush();

    expect(localStorage.getItem(key)).toBe('Keep me');
    expect(screen.getByLabelText('Текст сообщения')).toHaveValue('Keep me');
  });

  test('does not touch storage when no draft key is provided', () => {
    const setItemSpy = jest.spyOn(Storage.prototype, 'setItem');
    try {
      renderComposer();
      type('No persistence');
      expect(setItemSpy).not.toHaveBeenCalled();
    } finally {
      setItemSpy.mockRestore();
    }
  });
});
