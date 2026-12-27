import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  dayFromSearchParam,
  formatShortWeek,
  formatWeek,
  getPeriodQuery,
  getTracesHref,
  periodFromSearchParams,
  periodToSearchParams,
} from '../app/utils/period.ts';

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

test('opens the traces of a day without leaving the period, or of a whole month', () => {
  const year = {
    type: 'year',
    startDate: new Date(2025, 0, 1, 12),
    endDate: new Date(2025, 11, 31),
  };

  assert.equal(
    getTracesHref(year, 'day', new Date(2025, 2, 9)),
    '/dashboard/traces?period=year&start=2025-01-01&day=2025-03-09',
  );
  assert.equal(
    getTracesHref(year, 'month', new Date(2025, 2, 1)),
    '/dashboard/traces?period=month&start=2025-03-01',
  );
  assert.deepEqual(dayFromSearchParam('2025-03-09'), new Date(2025, 2, 9, 12));
  assert.equal(dayFromSearchParam('nope'), null);
});

test('shares the period only, not the filters', () => {
  assert.equal(
    getPeriodQuery(new URLSearchParams('title=a&period=week&start=2026-12-07&day=2026-12-08')),
    '?period=week&start=2026-12-07',
  );
  assert.equal(getPeriodQuery(new URLSearchParams('type=commute')), '');
});

test('names a week', () => {
  const week = (startDate, endDate) => formatWeek({ type: 'week', startDate, endDate });

  assert.equal(week(new Date(2026, 11, 7), new Date(2026, 11, 13)), 'du 7 au 13 déc. 2026');
  assert.equal(week(new Date(2026, 10, 30), new Date(2026, 11, 6)), 'du 30 nov. au 6 déc. 2026');
  assert.equal(
    week(new Date(2025, 11, 29), new Date(2026, 0, 4)),
    'du 29 déc. 2025 au 4 janv. 2026',
  );
});

test('names a week in short, its year apart', () => {
  const week = (startDate, endDate) => formatShortWeek({ type: 'week', startDate, endDate });

  assert.deepEqual(week(new Date(2026, 11, 7), new Date(2026, 11, 13)), {
    days: '7 – 13 déc.',
    year: '2026',
  });
  assert.deepEqual(week(new Date(2026, 10, 30), new Date(2026, 11, 6)), {
    days: '30 nov. – 6 déc.',
    year: '2026',
  });
  assert.deepEqual(week(new Date(2025, 11, 29), new Date(2026, 0, 4)), {
    days: '29 déc. – 4 janv.',
    year: '2025 – 2026',
  });
});
