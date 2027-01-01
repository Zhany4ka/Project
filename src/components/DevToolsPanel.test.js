import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import DevToolsPanel from './DevToolsPanel';

function renderPanel(props = {}) {
  const handlers = {
    isSendingAllowed: true,
    isFileSendingAllowed: true,
    onToggleSending: jest.fn(),
    onToggleFiles: jest.fn(),
    onOpenModal: jest.fn(),
  };
  const result = render(<DevToolsPanel {...handlers} {...props} />);
  return { ...result, ...handlers };
}

test('renders a labelled region with both switches', () => {
  renderPanel();
  expect(screen.getByRole('region', { name: 'Настройки разработчика' })).toBeInTheDocument();
  expect(screen.getByLabelText('Разрешить отправку сообщений')).toBeChecked();
  expect(screen.getByLabelText('Разрешить отправку файлов')).toBeChecked();
});

test('reflects disabled switches and reports toggles to the parent', () => {
  const { onToggleSending, onToggleFiles } = renderPanel({
    isSendingAllowed: false,
    isFileSendingAllowed: false,
  });

  fireEvent.click(screen.getByLabelText('Разрешить отправку сообщений'));
  fireEvent.click(screen.getByLabelText('Разрешить отправку файлов'));

  expect(onToggleSending).toHaveBeenCalledTimes(1);
  expect(onToggleFiles).toHaveBeenCalledTimes(1);
});

test('opens a custom modal with the entered title, body and input flag', () => {
  const { onOpenModal } = renderPanel();

  fireEvent.change(screen.getByPlaceholderText('Заголовок'), { target: { value: 'Новости' } });
  fireEvent.change(screen.getByPlaceholderText('Содержание'), { target: { value: 'Текст объявления' } });
  fireEvent.click(screen.getByLabelText('Включить ввод в модальном окне'));
  fireEvent.click(screen.getByRole('button', { name: 'Открыть модальное окно' }));

  expect(onOpenModal).toHaveBeenCalledWith({
    title: 'Новости',
    body: 'Текст объявления',
    input: true,
    onConfirm: null,
  });
});

test('opens a custom modal with empty defaults', () => {
  const { onOpenModal } = renderPanel();
  fireEvent.click(screen.getByRole('button', { name: 'Открыть модальное окно' }));
  expect(onOpenModal).toHaveBeenCalledWith({
    title: '',
    body: '',
    input: false,
    onConfirm: null,
  });
});
