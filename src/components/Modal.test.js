import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Modal from './Modal';

function renderModal(props = {}) {
  const onClose = jest.fn();
  const onConfirm = jest.fn();
  const result = render(
    <Modal title="Заголовок" body="Текст окна" onClose={onClose} onConfirm={onConfirm} {...props} />,
  );
  return { ...result, onClose, onConfirm };
}

test('renders an accessible dialog labelled by its title', () => {
  renderModal();

  const dialog = screen.getByRole('dialog', { name: 'Заголовок' });
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  expect(screen.getByText('Текст окна')).toBeInTheDocument();
  expect(dialog).toHaveAccessibleDescription('Текст окна');
});

test('closes through the cancel button, the close button and Escape', () => {
  const { onClose } = renderModal();

  fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
  fireEvent.click(screen.getByRole('button', { name: 'Закрыть окно' }));
  fireEvent.keyDown(document, { key: 'Escape' });

  expect(onClose).toHaveBeenCalledTimes(3);
});

test('ignores other keys and clicks inside the dialog', () => {
  const { onClose } = renderModal();

  fireEvent.keyDown(document, { key: 'Enter' });
  fireEvent.mouseDown(screen.getByRole('dialog'));

  expect(onClose).not.toHaveBeenCalled();
});

test('closes when the backdrop is clicked', () => {
  const { onClose } = renderModal();
  fireEvent.mouseDown(document.querySelector('.modal'));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('passes the current value to onConfirm and closes', () => {
  const { onConfirm, onClose } = renderModal({ input: true, initialValue: 'Old value' });

  const field = screen.getByLabelText('Введите значение');
  expect(field).toHaveValue('Old value');
  fireEvent.change(field, { target: { value: 'New value' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ок' }));

  expect(onConfirm).toHaveBeenCalledWith('New value');
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('submits with Enter from the input', () => {
  const { onConfirm, onClose } = renderModal({ input: true, initialValue: 'value' });

  fireEvent.submit(document.querySelector('form'));

  expect(onConfirm).toHaveBeenCalledWith('value');
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('closes informational dialogs without an onConfirm handler', () => {
  const onClose = jest.fn();
  render(<Modal title="Информация" body="Готово" onClose={onClose} />);

  fireEvent.click(screen.getByRole('button', { name: 'Ок' }));

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('keeps the dialog open and shows the returned validation error', () => {
  const onClose = jest.fn();
  const onConfirm = jest.fn()
    .mockReturnValueOnce('Слишком короткое значение')
    .mockReturnValueOnce(undefined);
  render(
    <Modal
      title="Редактирование"
      input
      initialValue="a"
      onConfirm={onConfirm}
      onClose={onClose}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Ок' }));
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent('Слишком короткое значение');

  fireEvent.change(screen.getByLabelText('Введите значение'), { target: { value: 'ab' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ок' }));
  expect(onConfirm).toHaveBeenLastCalledWith('ab');
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('clears a previous validation error when submitting again', () => {
  const onConfirm = jest.fn()
    .mockReturnValueOnce('Ошибка')
    .mockReturnValueOnce(undefined);
  render(<Modal title="Редактирование" input onConfirm={onConfirm} onClose={jest.fn()} />);

  fireEvent.click(screen.getByRole('button', { name: 'Ок' }));
  expect(screen.getByRole('alert')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Ок' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('uses custom button labels and marks destructive confirmation', () => {
  renderModal({ confirmLabel: 'Удалить', cancelLabel: 'Оставить', danger: true });

  const confirm = screen.getByRole('button', { name: 'Удалить' });
  expect(confirm).toHaveClass('danger');
  expect(screen.getByRole('button', { name: 'Оставить' })).toBeInTheDocument();
});

test('focuses the input on mount and restores focus when it closes', () => {
  function Harness() {
    const [open, setOpen] = useState(false);
    return (
      <div>
        <button type="button" onClick={() => setOpen(true)}>Открыть</button>
        {open && (
          <Modal
            title="Ввод"
            input
            onConfirm={() => undefined}
            onClose={() => setOpen(false)}
          />
        )}
      </div>
    );
  }

  render(<Harness />);
  const opener = screen.getByRole('button', { name: 'Открыть' });
  opener.focus();
  fireEvent.click(opener);

  expect(screen.getByLabelText('Введите значение')).toHaveFocus();

  fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Открыть' })).toHaveFocus();
});

test('focuses the dialog itself when there is no input', () => {
  renderModal({ input: false });
  expect(screen.getByRole('dialog')).toHaveFocus();
});

test('wraps keyboard focus from the last control to the first and back', () => {
  renderModal({ input: true });

  const close = screen.getByRole('button', { name: 'Закрыть окно' });
  const cancel = screen.getByRole('button', { name: 'Отмена' });

  cancel.focus();
  fireEvent.keyDown(document, { key: 'Tab' });
  expect(close).toHaveFocus();

  close.focus();
  fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
  expect(cancel).toHaveFocus();
});

test('moves focus back into the dialog when Tab is pressed outside of it', () => {
  renderModal({ input: true });

  const outside = document.createElement('button');
  document.body.appendChild(outside);
  outside.focus();
  try {
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(screen.getByRole('button', { name: 'Закрыть окно' })).toHaveFocus();
  } finally {
    outside.remove();
  }
});
