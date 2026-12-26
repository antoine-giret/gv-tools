import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  getCommuteStatus,
  getCompensation,
  getCycle,
  getPeriodAmount,
  getPeriodSummary,
  getWeekdays,
  parseFmdConfig,
} from '../app/utils/fmd.ts';

const commutesToWork = [{ id: 1, homeToWorkDistance: 10000, workToHomeDistance: 12000 }];

const occurrence = (direction, status = 'validated') => ({
  commuteToWorkId: 1,
  direction,
  status,
});

// Every weekday of January 2026 with a validated outward trip and a potential return trip
const map = {};
for (let day = 1; day <= 31; day++) {
  const key = `2026-01-${String(day).padStart(2, '0')}`;
  map[key] = {
    homeToWork: [occurrence('homeToWork')],
    workToHome: [occurrence('workToHome', 'potential')],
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
  // January 2026 has 22 weekdays, potential ones are not counted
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

test('a refused trip is left to validate only when another suggestion remains', () => {
  const [validated, potential, refused] = ['validated', 'potential', 'refused'].map((status) => ({
    ...occurrence('homeToWork', status),
    userTraceId: 1,
  }));
  const status = (...occurrences) => getCommuteStatus(occurrences).status;

  assert.equal(status(), 'missing');
  assert.equal(status(refused), 'refused');
  assert.deepEqual(getCommuteStatus([refused, potential]), {
    occurrences: [potential],
    status: 'candidate',
  });
  assert.equal(status(refused, potential, validated), 'validated');
  assert.equal(status({ ...validated, userTraceId: null }), 'manual');

  // A Monday, then a Saturday that does not count
  const slots = { homeToWork: [potential], workToHome: [refused] };
  const { candidates, workingDays } = getPeriodSummary(
    { type: 'month', startDate: new Date(2026, 0, 1, 12), endDate: new Date(2026, 0, 31, 12) },
    { '2026-01-05': slots, '2026-01-10': slots },
    undefined,
  );
  assert.equal(workingDays, 22);
  assert.deepEqual(
    candidates.map(({ direction }) => direction),
    ['homeToWork'],
  );
});

test('adds up the configs of a month, without splitting a yearly amount', () => {
  const amount = (configs) =>
    getPeriodAmount(configs, '2026-01-01', '2026-01-31', map, commutesToWork);
  const capped = config({ annualCap: 600 });

  assert.equal(amount([]).type, 'none');
  assert.equal(amount([config({ startDate: '2026-02-01' })]).type, 'none');
  assert.deepEqual(amount([config({ type: 'fixed', amount: 300 })]), {
    type: 'fixed',
    amount: 300,
  });
  assert.deepEqual(amount([capped]), {
    type: 'variable',
    amount: 55,
    cycle: { start: '2026-01-01', end: '2026-12-31', amount: 55, cap: 600 },
    withFixed: false,
  });

  // 11 weekdays each side of the 16th
  const first = config({ endDate: '2026-01-15' });
  const second = config({ id: 2, type: 'perDay', amount: 2, startDate: '2026-01-16' });
  assert.deepEqual(amount([first, second]), {
    type: 'variable',
    amount: 11 * 2.5 + 11 * 2,
    cycle: null,
    withFixed: false,
  });
  assert.equal(amount([first, { ...second, type: 'fixed' }]).withFixed, true);

  // The occurrences are not loaded yet
  assert.equal(getPeriodAmount([capped], '2026-01-01', '2026-01-31', undefined, []), null);
});
