const enc = new TextEncoder();
const ITERATIONS = 150000;

const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const unhex = value => Uint8Array.from(value.match(/.{2}/g) || [], pair => parseInt(pair, 16));

export async function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 1 || password.length > 128)
    throw new Error('Password length is invalid');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, key, 256);
  return { salt: hex(salt), hash: hex(new Uint8Array(bits)), iterations: ITERATIONS };
}

export async function verifyPassword(password, salt, expectedHash, iterations) {
  if (typeof password !== 'string' || !/^[a-f0-9]{32}$/i.test(salt) || !/^[a-f0-9]{64}$/i.test(expectedHash) || iterations !== ITERATIONS)
    return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(salt), iterations }, key, 256);
  const actual = new Uint8Array(bits), expected = unhex(expectedHash);
  let diff = actual.length ^ expected.length;
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ (expected[i] || 0);
  return diff === 0;
}

export const passwordIterations = ITERATIONS;
