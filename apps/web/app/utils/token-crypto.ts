import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

// Any secret string works: it is hashed into a 256-bit AES key
function getKey(secret = process.env.TOKEN_ENCRYPTION_KEY) {
  return secret ? createHash('sha256').update(secret).digest() : null;
}

// Returns null when no key is configured: the token is then not stored
export function encryptToken(token: string, secret?: string) {
  const key = getKey(secret);
  if (!key) return null;

  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);

  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString('base64')).join('.');
}

// Returns null when the key is missing or changed, or the value was tampered with
export function decryptToken(value: string, secret?: string) {
  const key = getKey(secret);
  const [iv, tag, encrypted] = value.split('.').map((part) => Buffer.from(part, 'base64'));
  if (!key || !iv || !tag || !encrypted) return null;

  try {
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);

    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
