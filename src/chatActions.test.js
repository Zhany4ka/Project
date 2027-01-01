import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ChatComponent from './ChatComponent';
import { MESSAGES_STORAGE_KEY } from './chatHistory';
import { MAX_ATTACHMENT_BYTES } from './messageRules';

function message(overrides = {}) {
  return {
    id: 'm1',
    sender: 'Alice',
    text: 'Hello',
    timestamp: '2025-01-01T12:00:00.000Z',
    reported: false,
    file: null,
    fileName: null,
    replyTo: null,
    ...overrides,
  };
}

function seed(messages) {
  localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(messages));
}

function savedMessages() {
  return JSON.parse(localStorage.getItem(MESSAGES_STORAGE_KEY));
}

function openMessageMenu(text) {
  fireEvent.contextMenu(screen.getByText(text).closest('.message'));
}

function openEditDialog(text) {
  openMessageMenu(text);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Редактировать' }));
  return screen.getByRole('dialog', { name: 'Редактировать сообщение' });
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('edits an own message with its current text prefilled and persists the change', () => {
  seed([message(), message({ id: 'm2', sender: 'Bob', text: 'Bob here' })]);
  render(<ChatComponent currentUser="Alice" />);

  const dialog = openEditDialog('Hello');
  const field = within(dialog).getByLabelText('Новый текст сообщения');
  expect(field).toHaveValue('Hello');

  fireEvent.change(field, { target: { value: '  Updated text  ' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Ок' }));

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('Updated text')).toBeInTheDocument();
  expect(savedMessages()[0].text).toBe('Updated text');
});

test('keeps the edit dialog open with an inline error when the new text is blank', () => {
  seed([message()]);
  render(<ChatComponent currentUser="Alice" />);

  const dialog = openEditDialog('Hello');
  const field = within(dialog).getByLabelText('Новый текст сообщения');
  fireEvent.change(field, { target: { value: '   ' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Ок' }));

  const stillOpen = screen.getByRole('dialog', { name: 'Редактировать сообщение' });
  expect(within(stillOpen).getByRole('alert')).toHaveTextContent('Введите сообщение.');
  expect(savedMessages()[0].text).toBe('Hello');

  fireEvent.change(field, { target: { value: 'Fixed text' } });
  fireEvent.click(within(stillOpen).getByRole('button', { name: 'Ок' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('Fixed text')).toBeInTheDocument();
});

test('keeps the edit dialog open and reports a storage failure', () => {
  seed([message()]);
  const setItemSpy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError');
  });

  render(<ChatComponent currentUser="Alice" />);
  const dialog = openEditDialog('Hello');
  fireEvent.change(within(dialog).getByLabelText('Новый текст сообщения'), {
    target: { value: 'Updated' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Ок' }));

  const stillOpen = screen.getByRole('dialog', { name: 'Редактировать сообщение' });
  expect(within(stillOpen).getByRole('alert')).toHaveTextContent(
    'Не удалось сохранить данные: локальное хранилище браузера недоступно или переполнено.',
  );
  setItemSpy.mockRestore();
  expect(screen.queryByText('Updated')).not.toBeInTheDocument();
  expect(screen.getByText('Hello')).toBeInTheDocument();
});

test('offers edit and delete only on own messages', () => {
  seed([message({ id: 'm2', sender: 'Bob', text: 'Bob here' })]);
  render(<ChatComponent currentUser="Alice" />);

  openMessageMenu('Bob here');
  expect(screen.getByRole('menuitem', { name: 'Ответить' })).toBeInTheDocument();
  expect(screen.queryByRole('menuitem', { name: 'Редактировать' })).not.toBeInTheDocument();
  expect(screen.queryByRole('menuitem', { name: 'Удалить' })).not.toBeInTheDocument();
});

test('asks for confirmation before deleting an own message', () => {
  seed([message(), message({ id: 'm2', text: 'Second message' })]);
  render(<ChatComponent currentUser="Alice" />);

  openMessageMenu('Hello');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Удалить' }));

  const dialog = screen.getByRole('dialog', { name: 'Удалить сообщение?' });
  expect(screen.getByText('Hello')).toBeInTheDocument();

  fireEvent.click(within(dialog).getByRole('button', { name: 'Отмена' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('Hello')).toBeInTheDocument();
  expect(savedMessages()).toHaveLength(2);

  openMessageMenu('Hello');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Удалить' }));
  const confirmation = screen.getByRole('dialog', { name: 'Удалить сообщение?' });
  expect(within(confirmation).getByRole('button', { name: 'Удалить' })).toHaveClass('danger');
  fireEvent.click(within(confirmation).getByRole('button', { name: 'Удалить' }));

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByText('Hello')).not.toBeInTheDocument();
  expect(screen.getByText('Second message')).toBeInTheDocument();
  expect(savedMessages().map(item => item.id)).toEqual(['m2']);
});

test('keeps the delete dialog open when the history cannot be written', () => {
  seed([message()]);
  const setItemSpy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError');
  });

  render(<ChatComponent currentUser="Alice" />);
  openMessageMenu('Hello');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Удалить' }));
  const dialog = screen.getByRole('dialog', { name: 'Удалить сообщение?' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Удалить' }));

  const stillOpen = screen.getByRole('dialog', { name: 'Удалить сообщение?' });
  expect(within(stillOpen).getByRole('alert')).toHaveTextContent(
    'Не удалось сохранить данные: локальное хранилище браузера недоступно или переполнено.',
  );
  expect(screen.getByText('Hello')).toBeInTheDocument();
  setItemSpy.mockRestore();
});

test('keeps the reply banner and snapshot in sync when the original is edited', () => {
  seed([message(), message({ id: 'm2', sender: 'Bob', text: 'Bob here' })]);
  render(<ChatComponent currentUser="Alice" />);

  openMessageMenu('Hello');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Ответить' }));
  expect(screen.getByText('Отвечаете на: Hello')).toBeInTheDocument();

  const dialog = openEditDialog('Hello');
  fireEvent.change(within(dialog).getByLabelText('Новый текст сообщения'), {
    target: { value: 'Updated original' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Ок' }));

  expect(screen.getByText('Отвечаете на: Updated original')).toBeInTheDocument();

  fireEvent.change(screen.getByPlaceholderText('Введите сообщение...'), {
    target: { value: 'My reply' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));

  const reply = savedMessages().find(item => item.text === 'My reply');
  expect(reply.replyTo).toEqual({ id: 'm1', sender: 'Alice', text: 'Updated original' });
  expect(screen.queryByText(/Отвечаете на:/)).not.toBeInTheDocument();
});

test('drops the reply target when the original message is deleted', () => {
  seed([message()]);
  render(<ChatComponent currentUser="Alice" />);

  openMessageMenu('Hello');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Ответить' }));
  expect(screen.getByText('Отвечаете на: Hello')).toBeInTheDocument();

  openMessageMenu('Hello');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Удалить' }));
  const dialog = screen.getByRole('dialog', { name: 'Удалить сообщение?' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Удалить' }));
  expect(screen.queryByText(/Отвечаете на:/)).not.toBeInTheDocument();

  fireEvent.change(screen.getByPlaceholderText('Введите сообщение...'), {
    target: { value: 'Message without target' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));

  const saved = savedMessages().find(item => item.text === 'Message without target');
  expect(saved.replyTo).toBeNull();
});

test('stores a new attachment as a data URL that survives a reload', async () => {
  render(<ChatComponent currentUser="Alice" />);
  const input = document.querySelector('input[type="file"]');
  const file = new File(['hello attachment'], 'hello.txt', { type: 'text/plain' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  fireEvent.change(input);
  expect(screen.getByText('hello.txt')).toBeInTheDocument();

  fireEvent.change(screen.getByPlaceholderText('Введите сообщение...'), {
    target: { value: 'Message with file' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));

  await waitFor(() => expect(savedMessages()).not.toBeNull());
  const [saved] = savedMessages();
  expect(saved.text).toBe('Message with file');
  expect(saved.file).toMatch(/^data:text\/plain/);
  expect(saved.file).not.toMatch(/^blob:/);
  expect(saved.fileName).toBe('hello.txt');
  expect(screen.getByRole('link', { name: 'Скачать вложение: hello.txt' })).toHaveAttribute(
    'download', 'hello.txt',
  );
  expect(document.querySelector('.attached-file')).toBeNull();
  expect(input.value).toBe('');
});

test('removing an attachment clears the file picker and sends a text-only message', () => {
  render(<ChatComponent currentUser="Alice" />);
  const input = document.querySelector('input[type="file"]');
  const file = new File(['hello'], 'note.txt', { type: 'text/plain' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  fireEvent.change(input);
  expect(screen.getByText('note.txt')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Убрать вложение' }));

  expect(document.querySelector('.attached-file')).toBeNull();
  expect(input.value).toBe('');

  fireEvent.change(screen.getByPlaceholderText('Введите сообщение...'), {
    target: { value: 'No file now' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));

  const [saved] = savedMessages();
  expect(saved.text).toBe('No file now');
  expect(saved.file).toBeNull();
  expect(saved.fileName).toBeNull();
});

test('shows an empty-state placeholder and a message log in a fresh conversation', () => {
  render(<ChatComponent currentUser="Alice" />);

  const log = screen.getByRole('log', { name: 'Сообщения' });
  expect(log).toHaveTextContent('Сообщений пока нет. Напишите первое сообщение.');
});

test('replaces the empty state with the first message', () => {
  seed([message()]);
  render(<ChatComponent currentUser="Alice" />);

  expect(screen.getByRole('log', { name: 'Сообщения' })).not.toHaveTextContent('Сообщений пока нет');
  expect(screen.queryByText('Сообщений пока нет. Напишите первое сообщение.')).not.toBeInTheDocument();
  expect(screen.getByText('Hello')).toBeInTheDocument();
});

test('scrolls to the newest message when the conversation grows', async () => {
  render(<ChatComponent currentUser="Alice" />);
  const log = screen.getByRole('log', { name: 'Сообщения' });
  Object.defineProperty(log, 'scrollHeight', { configurable: true, value: 500 });
  expect(log.scrollTop).toBe(0);

  fireEvent.change(screen.getByPlaceholderText('Введите сообщение...'), {
    target: { value: 'First message' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));

  await waitFor(() => expect(log.scrollTop).toBe(500));
});

test('does not jump to the bottom when a stored conversation is opened', () => {
  seed([message(), message({ id: 'm2', text: 'Second', timestamp: '2025-01-01T12:00:01.000Z' })]);
  render(<ChatComponent currentUser="Alice" />);
  const log = screen.getByRole('log', { name: 'Сообщения' });
  Object.defineProperty(log, 'scrollHeight', { configurable: true, value: 500 });
  expect(log.scrollTop).toBe(0);
});

test('does not scroll when a message is deleted', () => {
  seed([message(), message({ id: 'm2', text: 'Second', timestamp: '2025-01-01T12:00:01.000Z' })]);
  render(<ChatComponent currentUser="Alice" />);
  const log = screen.getByRole('log', { name: 'Сообщения' });
  Object.defineProperty(log, 'scrollHeight', { configurable: true, value: 500 });

  openMessageMenu('Hello');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Удалить' }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Удалить' }));

  expect(log.scrollTop).toBe(0);
});

test('shows the signed-in user in the chat header', () => {
  seed([message()]);
  render(<ChatComponent currentUser="Alice" />);

  expect(screen.getByRole('heading', { level: 1, name: 'Чат' })).toBeInTheDocument();
  expect(screen.getByText('Вы вошли как Alice')).toBeInTheDocument();
});

test('cancels a pending reply through an accessible banner button', () => {
  seed([message()]);
  render(<ChatComponent currentUser="Alice" />);
  openMessageMenu('Hello');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Ответить' }));

  const banner = screen.getByRole('status');
  expect(banner).toHaveTextContent('Отвечаете на: Hello');

  fireEvent.click(screen.getByRole('button', { name: 'Отменить ответ' }));
  expect(screen.queryByText(/Отвечаете на:/)).not.toBeInTheDocument();

  fireEvent.change(screen.getByPlaceholderText('Введите сообщение...'), {
    target: { value: 'Plain message' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));
  expect(savedMessages()[savedMessages().length - 1].replyTo).toBeNull();
});

test('copies the text of a message and announces success', async () => {
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

  try {
    seed([message(), message({ id: 'm2', sender: 'Bob', text: 'Bob copy text' })]);
    const { unmount } = render(<ChatComponent currentUser="Alice" />);
    openMessageMenu('Bob copy text');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Копировать' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Текст сообщения скопирован.');
    expect(writeText).toHaveBeenCalledWith('Bob copy text');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    unmount();
  } finally {
    if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard);
    else delete navigator.clipboard;
  }
});

test('explains when the browser refuses clipboard access', async () => {
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const originalExecCommand = document.execCommand;
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: jest.fn().mockRejectedValue(new Error('denied')) },
  });
  delete document.execCommand;

  try {
    seed([message()]);
    render(<ChatComponent currentUser="Alice" />);
    openMessageMenu('Hello');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Копировать' }));

    expect(await screen.findByRole('dialog', { name: 'Не удалось скопировать' })).toHaveTextContent(
      'Браузер не разрешил доступ к буферу обмена.',
    );
  } finally {
    if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard);
    else delete navigator.clipboard;
    if (originalExecCommand !== undefined) document.execCommand = originalExecCommand;
  }
});

test('filters messages by text and author and reports the match count', () => {
  seed([
    message(),
    message({ id: 'm2', sender: 'Bob', text: 'Lunch plans', timestamp: '2025-01-01T12:00:01.000Z' }),
  ]);
  render(<ChatComponent currentUser="Alice" />);
  const search = screen.getByRole('searchbox', { name: 'Поиск по сообщениям' });

  fireEvent.change(search, { target: { value: 'lunch' } });
  expect(screen.getByText('Lunch plans')).toBeInTheDocument();
  expect(screen.queryByText('Hello')).not.toBeInTheDocument();
  expect(screen.getByText('Найдено: 1')).toBeInTheDocument();

  fireEvent.change(search, { target: { value: 'alice' } });
  expect(screen.getByText('Hello')).toBeInTheDocument();
  expect(screen.queryByText('Lunch plans')).not.toBeInTheDocument();
  expect(screen.getByText('Найдено: 1')).toBeInTheDocument();

  // Searching is a view filter and never changes the stored history.
  expect(savedMessages()).toHaveLength(2);
});

test('shows a no-results state and lets the user clear the search', () => {
  seed([message()]);
  render(<ChatComponent currentUser="Alice" />);
  const search = screen.getByRole('searchbox', { name: 'Поиск по сообщениям' });

  fireEvent.change(search, { target: { value: 'no such text' } });
  expect(screen.getByText('Ничего не найдено. Измените поисковый запрос.')).toBeInTheDocument();
  expect(screen.queryByText('Hello')).not.toBeInTheDocument();
  expect(screen.getByText('Найдено: 0')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Очистить поиск' }));
  expect(search).toHaveValue('');
  expect(screen.getByText('Hello')).toBeInTheDocument();
  expect(screen.queryByText(/Найдено:/)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Очистить поиск' })).not.toBeInTheDocument();
});

test('keeps the empty-conversation placeholder while a search is typed', () => {
  render(<ChatComponent currentUser="Alice" />);
  fireEvent.change(screen.getByRole('searchbox', { name: 'Поиск по сообщениям' }), {
    target: { value: 'anything' },
  });
  expect(screen.getByText('Сообщений пока нет. Напишите первое сообщение.')).toBeInTheDocument();
  expect(screen.queryByText('Ничего не найдено. Измените поисковый запрос.')).not.toBeInTheDocument();
});

test('rejects an oversized attachment, keeps the draft and sends nothing', async () => {
  render(<ChatComponent currentUser="Alice" />);
  const input = document.querySelector('input[type="file"]');
  Object.defineProperty(input, 'files', {
    value: [{ size: MAX_ATTACHMENT_BYTES + 1, name: 'big.bin', type: 'application/octet-stream' }],
    configurable: true,
  });
  fireEvent.change(input);
  expect(screen.getByText('big.bin')).toBeInTheDocument();

  const field = screen.getByPlaceholderText('Введите сообщение...');
  fireEvent.change(field, { target: { value: 'Message with a huge file' } });
  fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));

  expect(await screen.findByText(
    'Файл слишком большой: максимальный размер — 128 КБ.',
  )).toBeInTheDocument();
  expect(localStorage.getItem(MESSAGES_STORAGE_KEY)).toBeNull();
  expect(field).toHaveValue('Message with a huge file');
});

test('exports the history as a dated JSON download', async () => {
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  const createObjectURL = jest.fn(() => 'blob:export-url');
  const revokeObjectURL = jest.fn();
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = revokeObjectURL;
  let clickedAnchor = null;
  const clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
    clickedAnchor = this;
  });

  try {
    seed([message(), message({ id: 'm2', sender: 'Bob', text: 'Second', timestamp: '2025-01-01T12:00:01.000Z' })]);
    const { unmount } = render(<ChatComponent currentUser="Alice" />);
    fireEvent.click(screen.getByRole('button', { name: 'Экспорт' }));

    expect(clickedAnchor).not.toBeNull();
    expect(clickedAnchor.download).toMatch(/^chat-history-\d{4}-\d{2}-\d{2}\.json$/);
    expect(clickedAnchor.getAttribute('href')).toBe('blob:export-url');
    expect(screen.getByRole('status')).toHaveTextContent('История экспортирована в файл.');

    const blob = createObjectURL.mock.calls[0][0];
    expect(blob.type).toBe('application/json');
    const text = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });
    const parsed = JSON.parse(text);
    expect(parsed.messageCount).toBe(2);
    expect(parsed.messages[0].text).toBe('Hello');
    expect(parsed.messages[1].sender).toBe('Bob');

    unmount();
  } finally {
    clickSpy.mockRestore();
    if (originalCreate === undefined) delete URL.createObjectURL;
    else URL.createObjectURL = originalCreate;
    if (originalRevoke === undefined) delete URL.revokeObjectURL;
    else URL.revokeObjectURL = originalRevoke;
  }
});

test('disables export while the history is empty', () => {
  render(<ChatComponent currentUser="Alice" />);
  expect(screen.getByRole('button', { name: 'Экспорт' })).toBeDisabled();
});

test('explains when the browser cannot download files', () => {
  seed([message()]);
  render(<ChatComponent currentUser="Alice" />);
  fireEvent.click(screen.getByRole('button', { name: 'Экспорт' }));

  expect(screen.getByRole('dialog', { name: 'Не удалось экспортировать' })).toHaveTextContent(
    'Браузер не поддерживает скачивание файлов.',
  );
  expect(JSON.parse(localStorage.getItem(MESSAGES_STORAGE_KEY))).toHaveLength(1);
});

test('clears all own messages after confirmation and keeps other authors', () => {
  seed([
    message(),
    message({ id: 'm2', sender: 'Bob', text: 'Keep me', timestamp: '2025-01-01T12:00:01.000Z' }),
    message({ id: 'm3', text: 'Another own', timestamp: '2025-01-01T12:00:02.000Z' }),
  ]);
  render(<ChatComponent currentUser="Alice" />);

  fireEvent.click(screen.getByRole('button', { name: 'Очистить мои сообщения' }));
  const dialog = screen.getByRole('dialog', { name: 'Очистить мои сообщения?' });
  expect(dialog).toHaveTextContent('Будут удалены все ваши сообщения (2)');

  fireEvent.click(within(dialog).getByRole('button', { name: 'Очистить' }));

  expect(screen.getByText('Keep me')).toBeInTheDocument();
  expect(screen.queryByText('Hello')).not.toBeInTheDocument();
  expect(screen.queryByText('Another own')).not.toBeInTheDocument();
  expect(savedMessages().map(item => item.id)).toEqual(['m2']);
  expect(screen.getByRole('button', { name: 'Очистить мои сообщения' })).toBeDisabled();
});

test('disables clearing when the user has no messages and keeps history on cancel', () => {
  seed([message({ id: 'm2', sender: 'Bob', text: 'Only Bob' })]);
  const first = render(<ChatComponent currentUser="Alice" />);
  expect(screen.getByRole('button', { name: 'Очистить мои сообщения' })).toBeDisabled();
  first.unmount();

  seed([message(), message({ id: 'm2', sender: 'Bob', text: 'Keep me', timestamp: '2025-01-01T12:00:01.000Z' })]);
  render(<ChatComponent currentUser="Alice" />);
  fireEvent.click(screen.getByRole('button', { name: 'Очистить мои сообщения' }));
  const dialog = screen.getByRole('dialog', { name: 'Очистить мои сообщения?' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Отмена' }));

  expect(screen.getByText('Hello')).toBeInTheDocument();
  expect(savedMessages()).toHaveLength(2);
});

test('keeps the history and shows an inline error when clearing cannot be saved', () => {
  seed([message(), message({ id: 'm2', sender: 'Bob', text: 'Keep me', timestamp: '2025-01-01T12:00:01.000Z' })]);
  const setItemSpy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError');
  });

  render(<ChatComponent currentUser="Alice" />);
  fireEvent.click(screen.getByRole('button', { name: 'Очистить мои сообщения' }));
  const dialog = screen.getByRole('dialog', { name: 'Очистить мои сообщения?' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Очистить' }));

  const stillOpen = screen.getByRole('dialog', { name: 'Очистить мои сообщения?' });
  expect(within(stillOpen).getByRole('alert')).toHaveTextContent(
    'Не удалось сохранить данные: локальное хранилище браузера недоступно или переполнено.',
  );
  expect(screen.getByText('Hello')).toBeInTheDocument();
  expect(screen.getByText('Keep me')).toBeInTheDocument();
  setItemSpy.mockRestore();
});
