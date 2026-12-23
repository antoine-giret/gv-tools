import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

// The app imports its files without their extension
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\/[^.]+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { formatTimer, getLiveFigures, toSegments } = await import('../app/utils/recording.ts');

const START = Date.UTC(2026, 11, 23, 8);
// ~11 m between two points, one per second
const point = (id, step = id) => ({
  id,
  longitude: 5.7,
  latitude: 45.18 + step * 0.0001,
  altitude: 212.3456,
  time: START + id * 1000,
});

test('splits the points where the recording was resumed', () => {
  const points = [11, 12, 13, 14].map((id) => point(id));

  assert.deepEqual(
    toSegments(points, [0, 12]).map((segment) => segment.map(([, , , time]) => time)),
    [
      [START + 11_000, START + 12_000],
      [START + 13_000, START + 14_000],
    ],
  );
  // Resumed without any point since
  assert.equal(toSegments(points, [0, 14]).length, 1);
  assert.deepEqual(toSegments([], [0]), []);
});

test('rounds the points', () => {
  const [[[lng, lat, altitude]]] = toSegments(
    [{ ...point(1), longitude: 5.70000012345, latitude: 45.18000098765 }],
    [0],
  );

  assert.deepEqual([lng, lat, altitude], [5.7, 45.180001, 212.3]);
  assert.equal(toSegments([{ ...point(1), altitude: null }], [0])[0][0][2], null);
});

test('leaves the pauses out of the figures', () => {
  // Paused after the third point, then resumed a kilometer away
  const points = [point(1), point(2), point(3), point(103), point(104)];
  const { distance, duration } = getLiveFigures(toSegments(points, [0, 3]));

  assert.equal(duration, 3);
  assert.ok(Math.abs(distance - 33.4) < 0.5, `${distance}`);
});

test('ignores the GPS noise while standing still', () => {
  const points = Array.from({ length: 60 }, (_, i) => point(i + 1, (i % 2) * 0.3));

  assert.equal(getLiveFigures(toSegments(points, [0])).distance, 0);
});

test('formats the timer', () => {
  assert.equal(formatTimer(0), '0:00:00');
  assert.equal(formatTimer(3 * 3600 + 4 * 60 + 9), '3:04:09');
});
