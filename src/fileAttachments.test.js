import { prepareAttachment, readFileAsDataUrl } from './fileAttachments';
import { MAX_ATTACHMENT_BYTES } from './messageRules';

test('reads a file as a data URL containing its bytes', async () => {
  const file = new File(['hello attachment'], 'hello.txt', { type: 'text/plain' });

  const dataUrl = await readFileAsDataUrl(file);

  expect(dataUrl.startsWith('data:text/plain')).toBe(true);
  const [, encoded] = dataUrl.split(',');
  expect(atob(encoded)).toBe('hello attachment');
});

test('prepareAttachment returns a data URL and a trimmed file name', async () => {
  const file = new File(['hello'], '  hello.txt  ', { type: 'text/plain' });

  const result = await prepareAttachment(file);

  expect(result.ok).toBe(true);
  expect(result.error).toBeNull();
  expect(result.file).toMatch(/^data:text\/plain/);
  expect(result.fileName).toBe('hello.txt');
});

test('prepareAttachment falls back to a generic name for an empty file name', async () => {
  const file = new File(['hello'], '', { type: 'text/plain' });
  const result = await prepareAttachment(file);
  expect(result.ok).toBe(true);
  expect(result.fileName).toBe('attachment');
});

test('prepareAttachment reports a missing file', async () => {
  await expect(prepareAttachment(null)).resolves.toEqual({
    ok: false,
    error: 'attachment-read-failed',
  });
});

test('prepareAttachment reports a reader error', async () => {
  const originalFileReader = globalThis.FileReader;
  class FailingFileReader {
    readAsDataURL() {
      this.onerror();
    }
  }
  globalThis.FileReader = FailingFileReader;
  try {
    await expect(prepareAttachment(new File(['x'], 'x.txt'))).resolves.toEqual({
      ok: false,
      error: 'attachment-read-failed',
    });
  } finally {
    globalThis.FileReader = originalFileReader;
  }
});

test('prepareAttachment rejects an oversized file before trying to read it', async () => {
  const originalFileReader = globalThis.FileReader;
  const readAsDataURL = jest.fn();
  globalThis.FileReader = class {
    readAsDataURL(...args) {
      readAsDataURL(...args);
    }
  };
  try {
    await expect(prepareAttachment({ size: MAX_ATTACHMENT_BYTES + 1, name: 'big.bin' })).resolves.toEqual({
      ok: false,
      error: 'attachment-too-large',
    });
    expect(readAsDataURL).not.toHaveBeenCalled();
  } finally {
    globalThis.FileReader = originalFileReader;
  }
});

test('prepareAttachment accepts a file of exactly the maximum size', async () => {
  const file = new File(['a'.repeat(MAX_ATTACHMENT_BYTES)], 'max.txt', { type: 'text/plain' });
  const result = await prepareAttachment(file);
  expect(result.ok).toBe(true);
  expect(result.fileName).toBe('max.txt');
});

test('prepareAttachment reports an object that cannot be read as a file', async () => {
  await expect(prepareAttachment({ size: 10, name: 'not-a-file.txt' })).resolves.toEqual({
    ok: false,
    error: 'attachment-read-failed',
  });
});

test('prepareAttachment reports an empty reader result', async () => {
  const originalFileReader = globalThis.FileReader;
  class EmptyFileReader {
    readAsDataURL() {
      this.result = null;
      this.onload();
    }
  }
  globalThis.FileReader = EmptyFileReader;
  try {
    await expect(prepareAttachment(new File(['x'], 'x.txt'))).resolves.toEqual({
      ok: false,
      error: 'attachment-read-failed',
    });
  } finally {
    globalThis.FileReader = originalFileReader;
  }
});
