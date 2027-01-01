import { copyText } from './clipboard';

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
const originalExecCommand = document.execCommand;

function setClipboard(value) {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value });
}

afterEach(() => {
  if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard);
  else delete navigator.clipboard;
  if (originalExecCommand === undefined) delete document.execCommand;
  else document.execCommand = originalExecCommand;
  jest.restoreAllMocks();
});

test('uses the async Clipboard API when it is available', async () => {
  const writeText = jest.fn().mockResolvedValue(undefined);
  setClipboard({ writeText });

  await expect(copyText('Hello')).resolves.toBe(true);
  expect(writeText).toHaveBeenCalledWith('Hello');
});

test('falls back to execCommand when the Clipboard API rejects', async () => {
  setClipboard({ writeText: jest.fn().mockRejectedValue(new Error('NotAllowedError')) });
  document.execCommand = jest.fn().mockReturnValue(true);

  await expect(copyText('Fallback text')).resolves.toBe(true);
  expect(document.execCommand).toHaveBeenCalledWith('copy');
  expect(document.querySelector('textarea')).toBeNull();
});

test('returns false when the fallback itself reports failure', async () => {
  delete navigator.clipboard;
  document.execCommand = jest.fn().mockReturnValue(false);

  await expect(copyText('Nope')).resolves.toBe(false);
  expect(document.querySelector('textarea')).toBeNull();
});

test('returns false when execCommand throws', async () => {
  delete navigator.clipboard;
  document.execCommand = jest.fn().mockImplementation(() => {
    throw new Error('Not supported');
  });

  await expect(copyText('Nope')).resolves.toBe(false);
});

test('returns false when neither mechanism exists', async () => {
  delete navigator.clipboard;
  delete document.execCommand;

  await expect(copyText('Text')).resolves.toBe(false);
});

test('rejects non-string input without touching the clipboard', async () => {
  const writeText = jest.fn();
  setClipboard({ writeText });

  await expect(copyText(null)).resolves.toBe(false);
  await expect(copyText(42)).resolves.toBe(false);
  expect(writeText).not.toHaveBeenCalled();
});

test('passes the text to a temporary textarea during the fallback', async () => {
  delete navigator.clipboard;
  let captured;
  document.execCommand = jest.fn(() => {
    captured = document.querySelector('textarea').value;
    return true;
  });

  await copyText('Selected text');

  expect(captured).toBe('Selected text');
  expect(document.querySelector('textarea')).toBeNull();
});
