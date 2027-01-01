import { render } from '@testing-library/react';
import { Message } from './Message';

const handlers = {
  onEdit: jest.fn(),
  onDelete: jest.fn(),
  setReplyingToMessage: jest.fn(),
  openModal: jest.fn(),
  goToOriginalMessage: jest.fn(),
};

function renderMessage(message, props = {}) {
  return render(<Message message={message} sender="Alice" {...handlers} {...props} />);
}

beforeEach(() => {
  jest.clearAllMocks();
});

test('renders the timestamp as a semantic time element', () => {
  const date = new Date(2025, 0, 2, 3, 4, 5);
  const message = { id: 'm1', sender: 'Alice', text: 'Hello', timestamp: date.toISOString() };
  const { container } = renderMessage(message);

  const time = container.querySelector('time.message-timestamp');
  expect(time).not.toBeNull();
  expect(time).toHaveAttribute('dateTime', date.toISOString());
  expect(time).toHaveTextContent('03:04:05');
  expect(time.getAttribute('title')).toBeTruthy();
  expect(time.getAttribute('title')).not.toMatch(/Invalid Date|NaN/);
});

test('renders an em dash without machine-readable time for a legacy message', () => {
  const message = { id: 'm1', sender: 'Alice', text: 'Hello', timestamp: null };
  const { container } = renderMessage(message);

  const time = container.querySelector('time.message-timestamp');
  expect(time).toHaveTextContent('—');
  expect(time).not.toHaveAttribute('dateTime');
  expect(time).not.toHaveAttribute('title');
});

test('renders the sender and message text as plain text', () => {
  const message = {
    id: 'm1', sender: 'Alice', text: '<img src=x onerror=alert(1)>', timestamp: null,
  };
  const { container } = renderMessage(message);

  expect(container.querySelector('.sender')).toHaveTextContent('Alice:');
  expect(container.querySelector('.message')).toHaveTextContent('<img src=x onerror=alert(1)>');
  expect(container.querySelector('.message img')).toBeNull();
});
