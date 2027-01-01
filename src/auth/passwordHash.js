export const HASH_SCHEME = 'pbkdf2-sha256';
export const PBKDF2_ITERATIONS = 310000;
export const SALT_BYTES = 16;
export const HASH_BYTES = 32;
export const MIN_ITERATIONS = 1000;
export const MAX_ITERATIONS = 10000000;

function getSubtleCrypto() {
  const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (!cryptoApi || !cryptoApi.subtle || typeof cryptoApi.getRandomValues !== 'function') {
    throw new Error('Web Crypto API is unavailable in this browser context.');
  }
  return cryptoApi;
}

function isSupportedIterations(iterations) {
  return Number.isSafeInteger(iterations)
    && iterations >= MIN_ITERATIONS
    && iterations <= MAX_ITERATIONS;
}

export function bytesToBase64(bytes) {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary);
}

export function base64ToBytes(value) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error('Base64 value must be a non-empty string.');
  }
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/**
 * Derives a 256-bit key from a password with PBKDF2-HMAC-SHA-256.
 */
export async function derivePasswordHash(password, salt, iterations = PBKDF2_ITERATIONS) {
  if (typeof password !== 'string') {
    throw new TypeError('Password must be a string.');
  }
  if (!(salt instanceof Uint8Array) || salt.length !== SALT_BYTES) {
    throw new TypeError(`Salt must be a ${SALT_BYTES}-byte Uint8Array.`);
  }
  if (!isSupportedIterations(iterations)) {
    throw new RangeError('Iteration count is out of range.');
  }

  const cryptoApi = getSubtleCrypto();
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await cryptoApi.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    HASH_BYTES * 8,
  );
  return new Uint8Array(bits);
}

/**
 * Serialises a password record as
 * pbkdf2-sha256$<iterations>$<base64 salt>$<base64 hash>
 */
export function encodePasswordRecord({ salt, hash, iterations = PBKDF2_ITERATIONS }) {
  if (!(salt instanceof Uint8Array) || salt.length !== SALT_BYTES) {
    throw new TypeError(`Salt must be a ${SALT_BYTES}-byte Uint8Array.`);
  }
  if (!(hash instanceof Uint8Array) || hash.length !== HASH_BYTES) {
    throw new TypeError(`Hash must be a ${HASH_BYTES}-byte Uint8Array.`);
  }
  if (!isSupportedIterations(iterations)) {
    throw new RangeError('Iteration count is out of range.');
  }
  return [HASH_SCHEME, iterations, bytesToBase64(salt), bytesToBase64(hash)].join('$');
}

export function isPasswordRecord(value) {
  return typeof value === 'string' && value.startsWith(`${HASH_SCHEME}$`);
}

/**
 * Parses a stored record. Returns null for anything that is not a complete,
 * well-formed PBKDF2 record, so callers never mistake arbitrary text for one.
 */
export function parsePasswordRecord(value) {
  if (!isPasswordRecord(value)) return null;
  const parts = value.split('$');
  if (parts.length !== 4) return null;

  const [, iterationText, saltText, hashText] = parts;
  if (!/^\d{1,8}$/.test(iterationText)) return null;
  const iterations = Number(iterationText);
  if (!isSupportedIterations(iterations)) return null;

  let salt;
  let hash;
  try {
    salt = base64ToBytes(saltText);
    hash = base64ToBytes(hashText);
  } catch {
    return null;
  }
  if (salt.length !== SALT_BYTES || hash.length !== HASH_BYTES) return null;

  return { iterations, salt, hash };
}

export async function createPasswordRecord(password, iterations = PBKDF2_ITERATIONS) {
  const cryptoApi = getSubtleCrypto();
  const salt = cryptoApi.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derivePasswordHash(password, salt, iterations);
  return encodePasswordRecord({ salt, hash, iterations });
}

/**
 * Compares two byte arrays without exiting early on the first mismatch.
 */
export function constantTimeEqual(left, right) {
  if (!(left instanceof Uint8Array) || !(right instanceof Uint8Array) || left.length !== right.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
}

export async function verifyPassword(password, record) {
  if (typeof password !== 'string') return false;
  const parsed = parsePasswordRecord(record);
  if (!parsed) return false;
  const candidate = await derivePasswordHash(password, parsed.salt, parsed.iterations);
  return constantTimeEqual(candidate, parsed.hash);
}
