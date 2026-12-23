import { createHash } from 'node:crypto';

import { decryptToken, encryptToken } from './token-crypto';

// The providers refuse web views, so the Android app signs in from the browser. The browser only
// knows the hash of the nonce kept in the app's cookie: a code read by another app is useless
const CODE_MAX_AGE_MS = 60 * 1000;

export const getChallenge = (nonce: string) =>
  createHash('sha256').update(nonce).digest('base64url');

export const isChallenge = (value: string) => /^[\w-]{43}$/.test(value);

// Null when no encryption key is configured
export function createAppCode<T>(identity: T, challenge: string, now = Date.now()) {
  return encryptToken(JSON.stringify({ identity, challenge, expiresAt: now + CODE_MAX_AGE_MS }));
}

// Null unless the code is recent and made for the sign-in this nonce started
export function readAppCode<T>(code: string, nonce: string, now = Date.now()): T | null {
  const payload = decryptToken(code);
  if (!payload) return null;

  const { identity, challenge, expiresAt } = JSON.parse(payload) as {
    identity: T;
    challenge: string;
    expiresAt: number;
  };

  return challenge === getChallenge(nonce) && now < expiresAt ? identity : null;
}
