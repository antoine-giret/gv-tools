import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

process.env.TOKEN_ENCRYPTION_KEY = 'test';
// The app imports its files without their extension
registerHooks({
  resolve: (specifier, context, next) =>
    next(specifier === './token-crypto' ? './token-crypto.ts' : specifier, context),
});
const { createAppCode, getChallenge, isChallenge, readAppCode } =
  await import('../app/utils/app-sign-in.ts');

const identity = { provider: 'geovelo', id: '1', token: 'secret' };
const challenge = getChallenge('nonce');

test('gives the identity back to the app that started the sign-in', () => {
  assert.ok(isChallenge(challenge));
  assert.deepEqual(readAppCode(createAppCode(identity, challenge), 'nonce'), identity);
});

test('refuses the code of another sign-in, even with the challenge', () => {
  const code = createAppCode(identity, challenge);

  assert.equal(readAppCode(code, 'other'), null);
  assert.equal(readAppCode(code, challenge), null);
});

test('refuses an expired or altered code', () => {
  const code = createAppCode(identity, challenge, 0);

  assert.deepEqual(readAppCode(code, 'nonce', 59_999), identity);
  assert.equal(readAppCode(code, 'nonce', 60_000), null);
  assert.equal(readAppCode(`${code.slice(0, -8)}AAAAAAA=`, 'nonce', 0), null);
  assert.equal(readAppCode('', 'nonce'), null);
});

test('only accepts a hash as a challenge', () => {
  assert.equal(isChallenge('"><script>'), false);
  assert.equal(isChallenge(`${challenge}a`), false);
});
