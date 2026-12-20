import assert from 'node:assert/strict';
import { test } from 'node:test';

import { matchCommute, simplifyLineString } from '../app/utils/geometry.ts';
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

test('commutes are matched within 300 m of the addresses', () => {
  const home = [2.35, 48.85];
  const work = [2.4, 48.87];
  const elsewhere = [2.3, 48.8];
  // 0.0026° of latitude is ~289 m, 0.0028° is ~311 m. A degree of longitude is shorter here:
  // 0.004° is ~293 m, 0.0042° is ~307 m
  const nearHome = [2.35, 48.8526];
  const nearWork = [2.404, 48.87];
  const match = (start, end) => matchCommute(start, end, home, work);

  assert.deepEqual(match(nearHome, nearWork), { direction: 'homeToWork', status: 'validated' });
  assert.deepEqual(match(nearWork, nearHome), { direction: 'workToHome', status: 'validated' });
  assert.deepEqual(match(elsewhere, work), { direction: 'homeToWork', status: 'potential' });
  assert.deepEqual(match(work, elsewhere), { direction: 'workToHome', status: 'potential' });
  assert.equal(match([2.35, 48.8528], work).status, 'potential');
  assert.equal(match(home, [2.4042, 48.87]), null);
  // Home only, and loops from work
  assert.equal(match(home, elsewhere), null);
  assert.equal(match(work, nearWork), null);
});
