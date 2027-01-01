import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { Message, clampMenuPosition } from './Message';

const handlers = {
  onRequestEdit: jest.fn(),
  onRequestDelete: jest.fn(),
  onRequestCopy: jest.fn(),
  setReplyingToMessage: jest.fn(),
  goToOriginalMessage: jest.fn(),
};

const ownMessage = {
  id: 'm1', sender: 'Alice', text: 'Hello', timestamp: null,
  reported: false, file: null, fileName: null, replyTo: null,
};
const foreignMessage = {
  id: 'm2', sender: 'Bob', text: 'Hi Alice', timestamp: null,
  reported: false, file: null, fileName: null, replyTo: null,
};

function renderMessage(message, props = {}) {
  return render(<Message message={message} sender="Alice" {...handlers} {...props} />);
}

function openOwnMenu() {
  fireEvent.click(screen.getByRole('button', { name: 'Действия с сообщением от Alice' }));
  return screen.getByRole('menu', { name: 'Действия с сообщением' });
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('rendering', () => {
  test('renders the timestamp as a semantic time element', () => {
    const date = new Date(2025, 0, 2, 3, 4, 5);
    const message = { ...ownMessage, timestamp: date.toISOString() };
    const { container } = renderMessage(message);

    const time = container.querySelector('time.message-timestamp');
    expect(time).not.toBeNull();
    expect(time).toHaveAttribute('dateTime', date.toISOString());
    expect(time).toHaveTextContent('03:04:05');
    expect(time.getAttribute('title')).toBeTruthy();
    expect(time.getAttribute('title')).not.toMatch(/Invalid Date|NaN/);
  });

  test('renders an em dash without machine-readable time for a legacy message', () => {
    const { container } = renderMessage(ownMessage);

    const time = container.querySelector('time.message-timestamp');
    expect(time).toHaveTextContent('—');
    expect(time).not.toHaveAttribute('dateTime');
    expect(time).not.toHaveAttribute('title');
  });

  test('renders the sender and message text as plain text', () => {
    const message = {
      ...ownMessage, text: '<img src=x onerror=alert(1)>',
    };
    const { container } = renderMessage(message);

    expect(container.querySelector('.sender')).toHaveTextContent('Alice:');
    expect(container.querySelector('.message')).toHaveTextContent('<img src=x onerror=alert(1)>');
    expect(container.querySelector('.message img')).toBeNull();
  });

  test('renders a reply preview as a button that navigates to the original', () => {
    const replyTo = { id: 'orig', sender: 'Bob', text: 'Earlier message' };
    const message = { ...ownMessage, replyTo };
    renderMessage(message);

    const preview = screen.getByRole('button', {
      name: 'Перейти к исходному сообщению от Bob',
    });
    expect(preview).toHaveTextContent('Bob:');
    expect(preview).toHaveTextContent('Earlier message');

    fireEvent.click(preview);
    expect(handlers.goToOriginalMessage).toHaveBeenCalledWith(replyTo);
  });

  test('marks own messages as outgoing and foreign messages as incoming', () => {
    const { container: own } = renderMessage(ownMessage);
    const { container: foreign } = renderMessage(foreignMessage);

    expect(own.querySelector('.message')).toHaveClass('outgoing');
    expect(own.querySelector('.message')).not.toHaveClass('incoming');
    expect(foreign.querySelector('.message')).toHaveClass('incoming');
    expect(foreign.querySelector('.message')).not.toHaveClass('outgoing');
  });

  test('renders an attachment as a download link without opening a new tab', () => {
    const message = {
      ...ownMessage,
      file: 'data:text/plain;base64,aGVsbG8=',
      fileName: 'hello.txt',
    };
    renderMessage(message);

    const link = screen.getByRole('link', { name: 'Скачать вложение: hello.txt' });
    expect(link).toHaveAttribute('href', message.file);
    expect(link).toHaveAttribute('download', 'hello.txt');
    expect(link).not.toHaveAttribute('target');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveTextContent('hello.txt');
  });

  test('uses a generic download name when the attachment has no file name', () => {
    const message = { ...ownMessage, file: 'data:text/plain;base64,aGVsbG8=', fileName: null };
    renderMessage(message);

    const link = screen.getByRole('link', { name: 'Скачать вложение: Вложение' });
    expect(link).toHaveAttribute('download', 'attachment');
  });

  test('renders no attachment link for a message without a file', () => {
    renderMessage(ownMessage);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});

describe('reply navigation motion', () => {
  const originalMatchMedia = window.matchMedia;
  const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;

  afterEach(() => {
    if (originalMatchMedia === undefined) delete window.matchMedia;
    else window.matchMedia = originalMatchMedia;
    HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
  });

  test('scrolls smoothly by default', () => {
    delete window.matchMedia;
    HTMLElement.prototype.scrollIntoView = jest.fn();

    renderMessage(ownMessage, { isTargeted: true });

    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' });
  });

  test('scrolls instantly when the user prefers reduced motion', () => {
    window.matchMedia = jest.fn().mockReturnValue({ matches: true });
    HTMLElement.prototype.scrollIntoView = jest.fn();

    renderMessage(ownMessage, { isTargeted: true });

    expect(window.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
    expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto' });
  });
});

describe('actions menu', () => {
  test('opens a labelled menu from the actions button and focuses the first item', () => {
    renderMessage(ownMessage);
    const trigger = screen.getByRole('button', { name: 'Действия с сообщением от Alice' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu', { name: 'Действия с сообщением' });
    expect(within(menu).getAllByRole('menuitem').map(item => item.textContent)).toEqual([
      'Редактировать',
      'Удалить',
      'Копировать',
      'Ответить',
    ]);
    expect(within(menu).getByRole('menuitem', { name: 'Редактировать' })).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-controls', menu.id);

    fireEvent.click(trigger);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  test('menu actions call their handlers with the message and close the menu', () => {
    renderMessage(ownMessage);

    openOwnMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Редактировать' }));
    expect(handlers.onRequestEdit).toHaveBeenCalledWith(ownMessage);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    openOwnMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Удалить' }));
    expect(handlers.onRequestDelete).toHaveBeenCalledWith(ownMessage);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    openOwnMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Копировать' }));
    expect(handlers.onRequestCopy).toHaveBeenCalledWith(ownMessage);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    openOwnMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Ответить' }));
    expect(handlers.setReplyingToMessage).toHaveBeenCalledWith(ownMessage);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  test('a foreign message only offers the reply action', () => {
    renderMessage(foreignMessage);
    fireEvent.click(screen.getByRole('button', { name: 'Действия с сообщением от Bob' }));

    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['Копировать', 'Ответить']);
  });

  test('right-click opens the menu and Escape returns focus to the trigger', () => {
    renderMessage(ownMessage);
    fireEvent.contextMenu(document.querySelector('.message'), { clientX: 25, clientY: 35 });
    const menu = screen.getByRole('menu');

    fireEvent.keyDown(menu, { key: 'Escape' });

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Действия с сообщением от Alice' })).toHaveFocus();
  });

  test('arrow keys cycle through menu items and Tab closes the menu', () => {
    renderMessage(ownMessage);
    openOwnMenu();
    const menu = screen.getByRole('menu');
    const items = within(menu).getAllByRole('menuitem');
    expect(items[0]).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(items[1]).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(items[2]).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(items[3]).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(items[0]).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowUp' });
    expect(items[3]).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'Home' });
    expect(items[0]).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'End' });
    expect(items[3]).toHaveFocus();

    fireEvent.keyDown(menu, { key: 'Tab' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  test('closes the menu on an outside click', () => {
    renderMessage(ownMessage);
    openOwnMenu();
    fireEvent.click(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  test('Escape on the trigger closes its open menu', () => {
    renderMessage(ownMessage);
    const trigger = screen.getByRole('button', { name: 'Действия с сообщением от Alice' });
    fireEvent.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    fireEvent.keyDown(trigger, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  test('closes its menu when another message is right-clicked', () => {
    render(
      <div>
        <Message message={ownMessage} sender="Alice" {...handlers} />
        <Message message={foreignMessage} sender="Alice" {...handlers} />
      </div>,
    );
    const messages = document.querySelectorAll('.message');

    fireEvent.contextMenu(messages[0]);
    expect(document.querySelectorAll('.contextMenu')).toHaveLength(1);

    fireEvent.contextMenu(messages[1]);
    expect(document.querySelectorAll('.contextMenu')).toHaveLength(1);
    expect(messages[0].querySelector('.contextMenu')).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Ответить' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Редактировать' })).not.toBeInTheDocument();
  });
});

describe('menu positioning', () => {
  const originalWidth = window.innerWidth;
  const originalHeight = window.innerHeight;

  function setViewport(width, height) {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
  }

  afterEach(() => {
    setViewport(originalWidth, originalHeight);
  });

  test('clampMenuPosition keeps coordinates inside the viewport', () => {
    setViewport(1024, 768);

    expect(clampMenuPosition(100, 120)).toEqual({ x: 100, y: 120 });
    expect(clampMenuPosition(-50, -20)).toEqual({ x: 8, y: 8 });
    expect(clampMenuPosition(5000, 5000)).toEqual({ x: 1024 - 170 - 8, y: 768 - 150 - 8 });
  });

  test('clampMenuPosition never returns values below the margin on tiny viewports', () => {
    setViewport(100, 80);
    expect(clampMenuPosition(50, 50)).toEqual({ x: 8, y: 8 });
  });

  test('a right-click near the bottom-right corner opens the menu fully inside the viewport', () => {
    setViewport(400, 300);
    renderMessage(ownMessage);

    fireEvent.contextMenu(document.querySelector('.message'), { clientX: 390, clientY: 290 });

    const menu = screen.getByRole('menu');
    expect(menu.style.left).toBe(`${400 - 170 - 8}px`);
    expect(menu.style.top).toBe(`${300 - 150 - 8}px`);
  });

  test('the menu closes when the window is resized or the page scrolls', () => {
    renderMessage(ownMessage);
    openOwnMenu();
    fireEvent.resize(window);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    openOwnMenu();
    fireEvent.scroll(window);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
