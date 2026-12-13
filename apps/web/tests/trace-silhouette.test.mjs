import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getSilhouettePath, SILHOUETTE_SIZE } from '../app/utils/geometry.ts';

const toPoints = (path) =>
  path
    .slice(1)
    .split(/L/)
    .map((point) => point.split(' ').map(Number));

test('fits the trace in the square, north up and centered on the shorter axis', () => {
  const points = toPoints(
    getSilhouettePath({
      type: 'LineString',
      coordinates: [
        [2.35, 48.85],
        [2.35, 48.86],
        [2.351, 48.86],
      ],
    }),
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
  assert.equal(getSilhouettePath(null), null);
  assert.equal(getSilhouettePath({ type: 'LineString', coordinates: [[2.35, 48.85]] }), null);
});
