import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getPositionAt, processTrace } from '../app/utils/trace-points.ts';

const START = Date.parse('2026-07-12T08:00:00Z');
// ~5 m of latitude: 18 km/h at one point per second
const STEP = 0.000045;

// One point per second going north, from a number of steps and of seconds
const ride = (count, { steps = 0, seconds = 0 } = {}) =>
  Array.from({ length: count }, (_, i) => [
    2.35,
    48.85 + (steps + i) * STEP,
    null,
    START + (seconds + i) * 1000,
  ]);

const assertRide = (trace, steps, seconds, tolerance = 0) => {
  assert.ok(Math.abs(trace.distance / 5 - steps) <= tolerance + steps * 0.01, `${trace.distance}`);
  assert.ok(Math.abs(trace.duration - seconds) <= tolerance, `${trace.duration}`);
};

test('a ride has its distance, duration and bounds', () => {
  const trace = processTrace([ride(101)]);

  assertRide(trace, 100, 100);
  assert.equal(trace.startedAt, '2026-07-12T08:00:00.000Z');
  assert.equal(trace.endedAt, '2026-07-12T08:01:40.000Z');
  assert.equal(trace.geometry.coordinates.length, 101);
});

test('a stop is not counted, with noisy points or without any', () => {
  const after = ride(101, { steps: 100, seconds: 400 });
  const noise = Array.from({ length: 299 }, (_, i) => [
    // ~2 m aside every other second: 7 km/h from point to point
    2.35 + (i % 2) * 0.000027,
    48.85 + 100 * STEP,
    null,
    START + (101 + i) * 1000,
  ]);

  // The window blurs the bounds of the stop by a few seconds
  assertRide(processTrace([[...ride(101), ...noise, ...after]]), 200, 200, 10);
  assertRide(processTrace([[...ride(101), ...after]]), 200, 200);
});

test('the gap between two segments is not counted, but the bounds include it', () => {
  const trace = processTrace([ride(101), ride(101, { steps: 1000, seconds: 1000 })]);

  assertRide(trace, 200, 200);
  assert.equal(trace.endedAt, '2026-07-12T08:18:20.000Z');
});

test('the wrong points are dropped, even the first one', () => {
  const points = ride(101);
  const far = (time) => [2.5, 48.85, null, time];
  const dirty = [
    far(START - 1000),
    ...points.slice(0, 50),
    far(START + 49_500),
    // Clock going back, then values out of range or missing
    [2.35, 48.85, null, START],
    [2.35, 95, null, START + 49_600],
    [null, 48.85, null, START + 49_600],
    [2.35, 48.85, null, null],
    ...points.slice(50),
  ];

  assert.deepEqual(processTrace([dirty]), processTrace([points]));
});

test('points without time, without movement or too few do not make a ride', () => {
  assert.equal(processTrace([]), null);
  assert.equal(processTrace([ride(1)]), null);
  assert.equal(processTrace([ride(100).map(([lng, lat]) => [lng, lat, null, null])]), null);
  assert.equal(processTrace([ride(100).map(([lng, , , time]) => [lng, 48.85, null, time])]), null);
});

test('a time gives the closest position of the ride, and none out of it', () => {
  const points = ride(60);
  assert.deepEqual(getPositionAt([points], START + 10_400), points[10].slice(0, 2));
  assert.equal(getPositionAt([points], START - 1000), null);
  assert.equal(getPositionAt([points], START + 60_000), null);
});
