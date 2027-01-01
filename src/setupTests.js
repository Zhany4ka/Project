// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

// The jsdom version bundled with react-scripts 5 does not expose the Web
// Crypto API or TextEncoder. The local authentication code relies on both, so
// provide implementations in the test environment only.
const { webcrypto } = require('crypto');
const { Buffer } = require('buffer');

if (!globalThis.crypto || !globalThis.crypto.subtle) {
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: webcrypto,
  });
}
if (typeof globalThis.TextEncoder === 'undefined') {
  // Node's TextEncoder returns a Uint8Array created in the outer realm, which
  // fails `instanceof Uint8Array` checks inside the jsdom sandbox. Going
  // through Buffer in this realm keeps the result compatible with app code.
  globalThis.TextEncoder = class TextEncoder {
    encode(value = '') {
      return Uint8Array.from(Buffer.from(String(value), 'utf8'));
    }
  };
}
