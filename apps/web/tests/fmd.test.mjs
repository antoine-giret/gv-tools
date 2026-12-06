import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getCompensation, getCycle, getWeekdays, parseFmdConfig } from '../app/utils/fmd.ts';

const commutesToWork = [{ id: 1, homeToWorkDistance: 10000, workToHomeDistance: 12000 }];

const occurrence = (direction, candidate = false) => ({
  commuteToWorkId: 1,
  direction,
  enabled: true,
  candidate,
});

// Every weekday of January 2026 with a validated outward trip and a candidate return trip
const map = {};
for (let day = 1; day <= 31; day++) {
  const key = `2026-01-${String(day).padStart(2, '0')}`;
  map[key] = {
    homeToWork: [occurrence('homeToWork')],
    workToHome: [occurrence('workToHome', true)],
  };
}

const config = (overrides) => ({
  id: 1,
  type: 'perKm',
  amount: 0.25,
  annualCap: null,
  startDate: '2026-01-01',
  endDate: null,
  weekdays: [1, 2, 3, 4, 5],
  ...overrides,
});

test('counts validated trips on applicable days only', () => {
  // January 2026 has 22 weekdays, candidates are not counted
  const { period } = getCompensation(config(), '2026-01-01', '2026-01-31', map, commutesToWork);
  assert.equal(period, 22 * 10 * 0.25);

  const perDay = getCompensation(
    config({ type: 'perDay', amount: 3.5, weekdays: [1] }),
    '2026-01-01',
    '2026-01-31',
    map,
    commutesToWork,
  );
  assert.equal(perDay.period, 4 * 3.5);
});

test('caps the yearly cycle and the month within it', () => {
  const capped = config({ annualCap: 20 });
  assert.equal(getCompensation(capped, '2026-01-01', '2026-01-31', map, commutesToWork).period, 20);
  assert.equal(getCompensation(capped, '2026-02-01', '2026-02-28', map, commutesToWork).period, 0);
  assert.equal(getCompensation(capped, '2026-02-01', '2026-02-28', map, commutesToWork).year, 20);
});

test('builds yearly cycles from the start date, cut at the end date', () => {
  assert.deepEqual(getCycle(config({ startDate: '2025-03-15' }), '2026-01-10'), {
    start: '2025-03-15',
    end: '2026-03-14',
  });
  assert.deepEqual(getCycle(config({ endDate: '2026-06-30' }), '2026-02-01'), {
    start: '2026-01-01',
    end: '2026-06-30',
  });
});

test('uses the weekdays of the config covering the day, or Monday to Friday', () => {
  const configs = [config({ endDate: '2026-01-31', weekdays: [2, 4] })];
  assert.deepEqual(getWeekdays(configs, '2026-01-15'), [2, 4]);
  assert.deepEqual(getWeekdays(configs, '2026-02-15'), [1, 2, 3, 4, 5]);
});

test('rejects invalid configs and drops the cap of a fixed one', () => {
  assert.equal(parseFmdConfig({ ...config(), endDate: '2025-12-31' }), null);
  assert.equal(parseFmdConfig({ ...config(), weekdays: [] }), null);
  assert.equal(parseFmdConfig({ ...config(), amount: -1 }), null);
  assert.equal(parseFmdConfig({ ...config(), type: 'fixed', annualCap: 800 }).annualCap, null);
});
