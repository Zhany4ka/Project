import { downloadTextFile } from './download';

const originalCreate = URL.createObjectURL;
const originalRevoke = URL.revokeObjectURL;

function setObjectUrlSupport(create, revoke) {
  if (create === undefined) delete URL.createObjectURL;
  else URL.createObjectURL = create;
  if (revoke === undefined) delete URL.revokeObjectURL;
  else URL.revokeObjectURL = revoke;
}

afterEach(() => {
  setObjectUrlSupport(originalCreate, originalRevoke);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('downloads a JSON file through a temporary anchor and revokes the URL afterwards', () => {
  const createObjectURL = jest.fn(() => 'blob:test-url');
  const revokeObjectURL = jest.fn();
  setObjectUrlSupport(createObjectURL, revokeObjectURL);
  jest.useFakeTimers();

  let clickedAnchor = null;
  const clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
    clickedAnchor = this;
  });

  expect(downloadTextFile('chat-history.json', '{"a":1}')).toBe(true);

  expect(clickSpy).toHaveBeenCalledTimes(1);
  expect(clickedAnchor).not.toBeNull();
  expect(clickedAnchor.download).toBe('chat-history.json');
  expect(clickedAnchor.getAttribute('href')).toBe('blob:test-url');
  expect(clickedAnchor.isConnected).toBe(false);
  expect(document.querySelector('a')).toBeNull();

  const blob = createObjectURL.mock.calls[0][0];
  expect(blob).toBeInstanceOf(Blob);
  expect(blob.type).toBe('application/json');
  expect(blob.size).toBe('{"a":1}'.length);

  expect(revokeObjectURL).not.toHaveBeenCalled();
  jest.runOnlyPendingTimers();
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:test-url');
});

test('respects the requested MIME type', () => {
  const createObjectURL = jest.fn(() => 'blob:typed');
  setObjectUrlSupport(createObjectURL, jest.fn());
  jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

  expect(downloadTextFile('notes.txt', 'hello', 'text/plain')).toBe(true);
  expect(createObjectURL.mock.calls[0][0].type).toBe('text/plain');
});

test('returns false when object URLs are not supported', () => {
  setObjectUrlSupport(undefined, undefined);
  expect(downloadTextFile('chat.json', '{}')).toBe(false);
});

test('returns false when creating the object URL throws', () => {
  setObjectUrlSupport(jest.fn(() => { throw new Error('denied'); }), jest.fn());
  expect(downloadTextFile('chat.json', '{}')).toBe(false);
  expect(document.querySelector('a')).toBeNull();
});

test('cleans up the anchor and object URL when the click throws', () => {
  const revokeObjectURL = jest.fn();
  setObjectUrlSupport(jest.fn(() => 'blob:broken'), revokeObjectURL);
  jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
    throw new Error('Not allowed');
  });

  expect(downloadTextFile('chat.json', '{}')).toBe(false);
  expect(document.querySelector('a')).toBeNull();
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:broken');
});
