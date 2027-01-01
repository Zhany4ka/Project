import {
  HASH_BYTES,
  HASH_SCHEME,
  PBKDF2_ITERATIONS,
  SALT_BYTES,
  base64ToBytes,
  bytesToBase64,
  constantTimeEqual,
  createPasswordRecord,
  derivePasswordHash,
  encodePasswordRecord,
  isPasswordRecord,
  parsePasswordRecord,
  verifyPassword,
} from './passwordHash';

const FAST_ITERATIONS = 1000;
const salt = new Uint8Array(SALT_BYTES).fill(7);

describe('base64 helpers', () => {
  it('round-trips arbitrary bytes', () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, index) => index);
    expect(Array.from(base64ToBytes(bytesToBase64(bytes)))).toEqual(Array.from(bytes));
  });

  it('rejects empty or non-string input', () => {
    expect(() => base64ToBytes('')).toThrow();
    expect(() => base64ToBytes(null)).toThrow();
  });
});

describe('derivePasswordHash', () => {
  it('is deterministic for the same password and salt', async () => {
    const first = await derivePasswordHash('sample-password', salt, FAST_ITERATIONS);
    const second = await derivePasswordHash('sample-password', salt, FAST_ITERATIONS);
    expect(first).toHaveLength(HASH_BYTES);
    expect(Array.from(first)).toEqual(Array.from(second));
  });

  it('produces a different key for a different password or salt', async () => {
    const base = await derivePasswordHash('sample-password', salt, FAST_ITERATIONS);
    const otherPassword = await derivePasswordHash('another-password', salt, FAST_ITERATIONS);
    const otherSalt = await derivePasswordHash(
      'sample-password',
      new Uint8Array(SALT_BYTES).fill(8),
      FAST_ITERATIONS,
    );
    expect(Array.from(base)).not.toEqual(Array.from(otherPassword));
    expect(Array.from(base)).not.toEqual(Array.from(otherSalt));
  });

  it('defaults to the production iteration count', () => {
    expect(PBKDF2_ITERATIONS).toBeGreaterThanOrEqual(210000);
  });

  it('rejects invalid inputs', async () => {
    await expect(derivePasswordHash(42, salt, FAST_ITERATIONS)).rejects.toThrow(TypeError);
    await expect(derivePasswordHash('pw', salt, 1)).rejects.toThrow(RangeError);
    await expect(derivePasswordHash('pw', new Uint8Array(4), FAST_ITERATIONS)).rejects.toThrow();
  });
});

describe('password records', () => {
  it('creates a salted record that does not contain the password', async () => {
    const record = await createPasswordRecord('sample-password', FAST_ITERATIONS);
    expect(isPasswordRecord(record)).toBe(true);
    expect(record.startsWith(`${HASH_SCHEME}$${FAST_ITERATIONS}$`)).toBe(true);
    expect(record).not.toContain('sample-password');
  });

  it('uses a fresh random salt for every record', async () => {
    const first = await createPasswordRecord('sample-password', FAST_ITERATIONS);
    const second = await createPasswordRecord('sample-password', FAST_ITERATIONS);
    expect(first).not.toBe(second);
    expect(parsePasswordRecord(first).salt).not.toEqual(parsePasswordRecord(second).salt);
  });

  it('recognises only values that use the PBKDF2 scheme', () => {
    expect(isPasswordRecord(`${HASH_SCHEME}$1000$c2FsdA==$aGFzaA==`)).toBe(true);
    expect(isPasswordRecord('sample-password')).toBe(false);
    expect(isPasswordRecord('')).toBe(false);
    expect(isPasswordRecord(null)).toBe(false);
    expect(isPasswordRecord({ scheme: HASH_SCHEME })).toBe(false);
  });

  it('parses its own records', async () => {
    const record = await createPasswordRecord('sample-password', FAST_ITERATIONS);
    const parsed = parsePasswordRecord(record);
    expect(parsed.iterations).toBe(FAST_ITERATIONS);
    expect(parsed.salt).toHaveLength(SALT_BYTES);
    expect(parsed.hash).toHaveLength(HASH_BYTES);
    expect(parsed.salt).not.toEqual(parsed.hash);
  });

  it('verifies the right password and rejects a wrong one', async () => {
    const record = await createPasswordRecord('sample-password', FAST_ITERATIONS);
    await expect(verifyPassword('sample-password', record)).resolves.toBe(true);
    await expect(verifyPassword('wrong-password', record)).resolves.toBe(false);
  });

  it('verifies a record encoded with explicit iteration count', async () => {
    const hash = await derivePasswordHash('sample-password', salt, 2000);
    const record = encodePasswordRecord({ salt, hash, iterations: 2000 });
    await expect(verifyPassword('sample-password', record)).resolves.toBe(true);
  });

  it.each([
    ['plain text', 'sample-password'],
    ['empty string', ''],
    ['wrong scheme', `sha1$1000$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(HASH_BYTES))}`],
    ['too few parts', `${HASH_SCHEME}$1000$${bytesToBase64(salt)}`],
    ['too many parts', `${HASH_SCHEME}$1000$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(HASH_BYTES))}$extra`],
    ['non-numeric iterations', `${HASH_SCHEME}$many$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(HASH_BYTES))}`],
    ['too few iterations', `${HASH_SCHEME}$1$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(HASH_BYTES))}`],
    ['too many iterations', `${HASH_SCHEME}$999999999$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(HASH_BYTES))}`],
    ['invalid base64 salt', `${HASH_SCHEME}$1000$***$${bytesToBase64(new Uint8Array(HASH_BYTES))}`],
    ['short salt', `${HASH_SCHEME}$1000$${bytesToBase64(new Uint8Array(4))}$${bytesToBase64(new Uint8Array(HASH_BYTES))}`],
    ['short hash', `${HASH_SCHEME}$1000$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(4))}`],
  ])('refuses to parse a malformed record: %s', (_label, value) => {
    expect(parsePasswordRecord(value)).toBeNull();
  });

  it('resolves false instead of throwing for malformed records or passwords', async () => {
    await expect(verifyPassword('sample-password', 'not-a-record')).resolves.toBe(false);
    await expect(verifyPassword('sample-password', null)).resolves.toBe(false);
    const record = await createPasswordRecord('sample-password', FAST_ITERATIONS);
    await expect(verifyPassword(null, record)).resolves.toBe(false);
  });

  it('rejects inconsistent input when encoding', () => {
    expect(() => encodePasswordRecord({ salt: new Uint8Array(4), hash: new Uint8Array(HASH_BYTES) })).toThrow();
    expect(() => encodePasswordRecord({ salt, hash: new Uint8Array(4) })).toThrow();
    expect(() => encodePasswordRecord({ salt, hash: new Uint8Array(HASH_BYTES), iterations: 0 })).toThrow();
  });
});

describe('constantTimeEqual', () => {
  it('compares equal and different byte arrays', () => {
    expect(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]))).toBe(true);
    expect(constantTimeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4]))).toBe(false);
    expect(constantTimeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2, 3]))).toBe(false);
    expect(constantTimeEqual('abc', 'abc')).toBe(false);
  });
});
