import assert from 'node:assert/strict';
import { test } from 'node:test';

import { periodFromSearchParams, periodToSearchParams } from '../app/utils/period.ts';

const firstDate = new Date(2024, 4, 10);

test('reads back the period written in the URL', () => {
  for (const [type, startDate, endDate] of [
    ['week', new Date(2026, 11, 7, 12), new Date(2026, 11, 13, 12)],
    ['month', new Date(2026, 1, 1, 12), new Date(2026, 1, 28, 12)],
    ['year', new Date(2025, 0, 1, 12), new Date(2025, 11, 31, 12)],
  ]) {
    const { period, start } = periodToSearchParams({ type, startDate, endDate });

    assert.deepEqual(periodFromSearchParams(period, start, firstDate), {
      type,
      startDate,
      endDate,
    });
  }
});

test('starts all time at the first date', () => {
  const { startDate } = periodFromSearchParams('allTime', null, firstDate);

  assert.deepEqual(startDate, new Date(2024, 4, 10, 12));
});

test('falls back to the current month', () => {
  assert.equal(periodFromSearchParams('day', '2026-01-01', firstDate).type, 'month');
  assert.equal(periodFromSearchParams('week', 'nope', firstDate).type, 'month');
});
