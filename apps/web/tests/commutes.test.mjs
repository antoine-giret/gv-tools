import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isDay, parseCommute } from '../app/utils/commutes.ts';

const commute = (overrides) => ({
  home: { id: null, title: ' Maison ', point: [2.35, 48.85] },
  work: { id: 3, title: 'Bureau', point: [2.4, 48.87] },
  homeToWorkDistance: 5200,
  workToHomeDistance: 5400,
  startDate: '2026-03-01',
  ...overrides,
});

test('a valid commute is kept, with trimmed names', () => {
  assert.deepEqual(
    parseCommute(commute()),
    commute({ home: { id: null, title: 'Maison', point: [2.35, 48.85] } }),
  );
  assert.equal(parseCommute(commute({ startDate: null })).startDate, null);
});

test('invalid commutes are refused', () => {
  const address = { id: null, title: 'Maison', point: [2.35, 48.85] };

  for (const overrides of [
    { home: null },
    { home: { ...address, title: ' ' } },
    { home: { ...address, id: 1.5 } },
    { home: { ...address, point: [2.35] } },
    { home: { ...address, point: [2.35, 91] } },
    { homeToWorkDistance: 0 },
    { workToHomeDistance: null },
    { startDate: undefined },
    { startDate: '2026-02-30' },
  ])
    assert.equal(parseCommute(commute(overrides)), null, JSON.stringify(overrides));
  assert.equal(parseCommute(null), null);
});

test('days must exist', () => {
  assert.ok(isDay('2028-02-29'));
  assert.ok(!isDay('2026-02-29'));
  assert.ok(!isDay('2026-2-1'));
});
