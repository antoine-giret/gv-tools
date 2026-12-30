import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getDistance, hideTraceEnds } from '../app/utils/geometry.ts';

const line = (coordinates) => ({ type: 'LineString', coordinates });
// About 111 m between two points
const north = (count) => Array.from({ length: count }, (_, i) => [2.35, 48.85 + i / 1000]);

test('hides 300 m at both ends', () => {
  const points = north(21);
  const { coordinates } = hideTraceEnds(line(points));

  assert.deepEqual(coordinates, points.slice(3, -3));
  assert.ok(getDistance(coordinates[0], points[0]) > 300);
  assert.ok(getDistance(coordinates.at(-1), points.at(-1)) > 300);
});

test('hides the home at both ends of a loop, even when it starts with detours around it', () => {
  const points = north(11);
  const loop = [points[0], points[2], points[1], ...points.slice(2), ...points.toReversed()];

  for (const point of hideTraceEnds(line(loop)).coordinates)
    assert.ok(getDistance(point, points[0]) > 300);
});

test('shows nothing of a trace too short to hide its ends', () => {
  assert.equal(hideTraceEnds(line(north(5))), null);
  assert.equal(hideTraceEnds(line([])), null);
  assert.equal(hideTraceEnds(null), null);
});
