import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getSilhouette, getTraceEnds, SILHOUETTE_SIZE } from '../app/utils/geometry.ts';

const toPoints = (path) =>
  path
    .slice(1)
    .split(/L/)
    .map((point) => point.split(' ').map(Number));

test('fits the trace in the square, north up and centered on the shorter axis', () => {
  const points = toPoints(
    getSilhouette({
      type: 'LineString',
      coordinates: [
        [2.35, 48.85],
        [2.35, 48.86],
        [2.351, 48.86],
      ],
    }).path,
  );

  for (const [x, y] of points) {
    assert.ok(x >= 0 && x <= SILHOUETTE_SIZE && y >= 0 && y <= SILHOUETTE_SIZE);
  }
  // Going north moves up
  assert.ok(points[1][1] < points[0][1]);
  // Longest axis spans the square minus the padding, the other is centered
  assert.equal(points[0][1] - points[1][1], 68);
  assert.equal(points[0][0], SILHOUETTE_SIZE - points[2][0]);
});

test('draws nothing without at least two points', () => {
  assert.equal(getSilhouette(null), null);
  assert.equal(getSilhouette({ type: 'LineString', coordinates: [[2.35, 48.85]] }), null);
});

test('marks both ends of a trace, but only the start of a loop', () => {
  const start = [2.35, 48.85];
  const far = [2.35, 48.86];
  // About 110 m and 90 m north of the start
  const apart = [2.35, 48.851];
  const close = [2.35, 48.8508];
  const toLine = (...coordinates) => ({ type: 'LineString', coordinates });

  assert.deepEqual(getTraceEnds(toLine(start, far, apart)), { start, end: apart });
  assert.deepEqual(getTraceEnds(toLine(start, far, close)), { start, end: null });
  assert.equal(getTraceEnds(toLine()), null);

  assert.deepEqual(getSilhouette(toLine(start, far)).start, ['40.0', '74.0']);
  assert.deepEqual(getSilhouette(toLine(start, far)).end, ['40.0', '6.0']);
  assert.equal(getSilhouette(toLine(start, far, close)).end, null);
});
