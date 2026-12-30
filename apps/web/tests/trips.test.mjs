import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// The app imports its files without their extension
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\/[^.]+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { getSummary, insertTrace, moveItem, parseStage, parseTrip, sortTrips, TRIP_COLORS } =
  await import('../app/utils/trips.ts');

const input = (overrides) => ({
  departure: ' Nantes ',
  arrival: 'Angers',
  description: '',
  traceIds: [],
  startDate: null,
  endDate: null,
  distance: null,
  ...overrides,
});
const trace = (id, day) => ({
  id,
  startedAt: `${day}T10:00:00Z`,
  endedAt: `${day}T12:00:00Z`,
  distance: 1000,
});
const stage = (overrides) => ({ ...input(), id: 1, traces: [], ...overrides });

test('parseTrip needs a title and a color of the palette', () => {
  const color = TRIP_COLORS[0].value;
  assert.deepEqual(parseTrip({ title: ' Loire ', color, description: '', isPublic: true }), {
    title: 'Loire',
    color,
    description: '',
    isPublic: true,
  });
  assert.equal(parseTrip({ title: 'Loire', color, description: '', isPublic: 1 }), null);
  assert.equal(parseTrip({ title: ' ', color, description: '' }), null);
  assert.equal(parseTrip({ title: 'Loire', color: 'red', description: '' }), null);
  assert.equal(parseTrip(null), null);
});

test('parseStage keeps the typed figures only without traces', () => {
  const figures = { startDate: '2026-07-12', distance: 85000 };

  assert.equal(parseStage(input(figures)).endDate, '2026-07-12');
  assert.equal(parseStage(input(figures)).departure, 'Nantes');
  assert.deepEqual(
    parseStage(input({ ...figures, traceIds: [2, 1] })),
    input({ departure: 'Nantes', traceIds: [2, 1] }),
  );
});

test('parseStage refuses invalid values', () => {
  for (const overrides of [
    { arrival: '' },
    { departure: 'a'.repeat(101) },
    { traceIds: [1, 1] },
    { traceIds: ['1'] },
    { endDate: '2026-07-12' },
    { startDate: '2026-07-12', endDate: '2026-07-11' },
    { startDate: '2026-02-30' },
    { distance: -1 },
  ])
    assert.equal(parseStage(input(overrides)), null, JSON.stringify(overrides));
});

test('getSummary adds the traces and the typed figures up', () => {
  assert.deepEqual(
    getSummary([
      stage({ traces: [trace(1, '2026-07-13'), trace(2, '2026-07-14')] }),
      stage({ startDate: '2026-07-12', endDate: '2026-07-12', distance: 500 }),
      stage(),
    ]),
    { startDate: '2026-07-12', endDate: '2026-07-14', distance: 2500 },
  );
});

test('sortTrips puts the latest trips first, after the ones without a date', () => {
  const trip = (id, startDate) => ({ id, stages: [stage({ startDate, endDate: startDate })] });

  assert.deepEqual(
    sortTrips([trip(1, '2025-07-12'), trip(2, '2026-07-12'), trip(3, null)]).map(({ id }) => id),
    [3, 2, 1],
  );
});

test('traces are inserted by date, then moved by hand', () => {
  const traces = [trace(1, '2026-07-12'), trace(3, '2026-07-14')];
  const ids = (list) => list.map(({ id }) => id);

  assert.deepEqual(ids(insertTrace(traces, trace(2, '2026-07-13'))), [1, 2, 3]);
  assert.deepEqual(ids(insertTrace(traces, trace(4, '2026-07-15'))), [1, 3, 4]);
  assert.deepEqual(ids(moveItem(traces, 1, -1)), [3, 1]);
});
