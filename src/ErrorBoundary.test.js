import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ErrorBoundary from './ErrorBoundary';

let shouldThrow = false;

function MaybeBroken() {
  if (shouldThrow) throw new Error('Synthetic test failure');
  return <div>Safe content</div>;
}

const originalNodeEnv = process.env.NODE_ENV;

beforeEach(() => {
  shouldThrow = false;
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  process.env.NODE_ENV = originalNodeEnv;
  jest.restoreAllMocks();
});

test('renders its children when nothing is wrong', () => {
  render(
    <ErrorBoundary>
      <MaybeBroken />
    </ErrorBoundary>,
  );
  expect(screen.getByText('Safe content')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('shows a friendly recoverable fallback when a child throws', () => {
  shouldThrow = true;
  render(
    <ErrorBoundary>
      <MaybeBroken />
    </ErrorBoundary>,
  );

  const alert = screen.getByRole('alert');
  expect(alert).toHaveTextContent('Что-то пошло не так!');
  expect(screen.getByRole('button', { name: 'Попробовать снова' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Перезагрузить страницу' })).toBeInTheDocument();
  expect(screen.getByText('Технические детали (видны только в режиме разработки)')).toBeInTheDocument();
  expect(screen.getByText('Error: Synthetic test failure')).toBeInTheDocument();
  expect(console.error).toHaveBeenCalledWith(
    'Unhandled UI error:', expect.any(Error), expect.anything(),
  );
});

test('recovers when the retry action succeeds', () => {
  shouldThrow = true;
  render(
    <ErrorBoundary>
      <MaybeBroken />
    </ErrorBoundary>,
  );
  expect(screen.getByRole('alert')).toBeInTheDocument();

  shouldThrow = false;
  fireEvent.click(screen.getByRole('button', { name: 'Попробовать снова' }));

  expect(screen.getByText('Safe content')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('shows the fallback again when the error repeats after a retry', () => {
  shouldThrow = true;
  render(
    <ErrorBoundary>
      <MaybeBroken />
    </ErrorBoundary>,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Попробовать снова' }));
  expect(screen.getByRole('alert')).toBeInTheDocument();
});

test('does not render technical details in production', () => {
  process.env.NODE_ENV = 'production';
  shouldThrow = true;
  render(
    <ErrorBoundary>
      <MaybeBroken />
    </ErrorBoundary>,
  );

  expect(screen.getByRole('alert')).toHaveTextContent('Что-то пошло не так!');
  expect(screen.queryByText('Технические детали (видны только в режиме разработки)')).not.toBeInTheDocument();
  expect(screen.queryByText(/Synthetic test failure/)).not.toBeInTheDocument();
  expect(screen.queryByText(/componentStack/)).not.toBeInTheDocument();
});

test('does not log its own diagnostics in production', () => {
  process.env.NODE_ENV = 'production';
  shouldThrow = true;
  render(
    <ErrorBoundary>
      <MaybeBroken />
    </ErrorBoundary>,
  );
  // React itself still reports uncaught render errors; our own log is skipped.
  expect(console.error).not.toHaveBeenCalledWith(
    'Unhandled UI error:', expect.any(Error), expect.anything(),
  );
});
