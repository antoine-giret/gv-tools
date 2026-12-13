import assert from 'node:assert/strict';
import { test } from 'node:test';

import { simplifyLineString } from '../app/utils/geometry.ts';
import { decryptToken, encryptToken } from '../app/utils/token-crypto.ts';

test('simplification drops the points within 5 m of the line and keeps the turns', () => {
  // ~1 m north of the straight line, then a ~100 m turn
  const line = {
    type: 'LineString',
    coordinates: [
      [2.35, 48.85],
      [2.351, 48.85001],
      [2.352, 48.85],
      [2.352, 48.851],
    ],
  };

  assert.deepEqual(simplifyLineString(line).coordinates, [
    [2.35, 48.85],
    [2.352, 48.85],
    [2.352, 48.851],
  ]);
});

test('simplification keeps short lines as they are', () => {
  const line = { type: 'LineString', coordinates: [[2.35, 48.85]] };
  assert.equal(simplifyLineString(line), line);
});

test('stored tokens are only readable with the same key', () => {
  const encrypted = encryptToken('abc123', 'secret');

  assert.notEqual(encrypted, null);
  assert.ok(!encrypted.includes('abc123'));
  assert.equal(decryptToken(encrypted, 'secret'), 'abc123');
  assert.equal(decryptToken(encrypted, 'other'), null);
  assert.equal(decryptToken(`${encrypted.slice(0, -2)}AA`, 'secret'), null);
});

test('tokens are not stored without a key', () => {
  assert.equal(encryptToken('abc123', ''), null);
});
