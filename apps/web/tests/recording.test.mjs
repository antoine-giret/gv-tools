import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

// The phone is in France
process.env.TZ = 'Europe/Paris';

// The app imports its files without their extension
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\/[^.]+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { formatTimer, getDefaultDetails, getLiveFigures, toSegments } =
  await import('../app/utils/recording.ts');

const START = Date.UTC(2026, 11, 23, 8);
// ~11 m between two points, one per second
const point = (id, step = id) => ({
  id,
  longitude: 5.7,
  latitude: 45.18 + step * 0.0001,
  altitude: 212.3456,
  accuracy: 5,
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

test('drops the imprecise points', () => {
  const points = [
    { ...point(1), accuracy: 60 },
    { ...point(2), accuracy: 25 },
    { ...point(3), accuracy: 25.1 },
    { ...point(4), accuracy: null },
  ];

  assert.deepEqual(
    toSegments(points, [0]).map((segment) => segment.map(([, , , time]) => time)),
    [[START + 2000, START + 4000]],
  );
  // Still searching for the signal
  assert.deepEqual(toSegments(points.slice(0, 1), [0]), []);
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

test('suggests a title and a type', () => {
  const home = [5.7, 45.18];
  const work = [5.75, 45.18];
  const other = [5.8, 45.18];
  const address = (coordinates) => ({ geometry: { type: 'Point', coordinates } });
  const commute = { home: address(home), work: address(work), startDate: null, endDate: null };
  const suggest = (hour, from, to, commutes = [commute], [month, minute] = [11, 0]) => {
    // Local time, as on the phone
    const time = new Date(2026, month, 23, hour, minute).getTime();
    const { title, type } = getDefaultDetails(
      [[[...from, null, time]], [[...to, null, time + 600_000]]],
      commutes,
    );
    return `${title}, ${type}`;
  };

  assert.equal(suggest(8, home, work), 'Vélotaf du matin, commute');
  assert.equal(suggest(12, work, other), 'Vélotaf du midi, commute');
  assert.equal(suggest(15, work, home), "Vélotaf de l'après-midi, commute");
  assert.equal(suggest(16, work, home), 'Vélotaf du soir, commute');
  // No night for the commutes
  assert.equal(suggest(23, work, home), 'Vélotaf du soir, commute');
  assert.equal(suggest(0, work, home), 'Vélotaf du matin, commute');
  assert.equal(suggest(8, home, other), 'Vélo le matin, daily');
  assert.equal(suggest(8, work, work), 'Vélo le matin, daily');
  assert.equal(suggest(13, home, other), 'Vélo le midi, daily');
  assert.equal(suggest(16, home, other), "Vélo l'après-midi, daily");
  // Sunset in Grenoble: 16:56 in December, 21:34 in June
  assert.equal(suggest(17, home, other), 'Vélo la nuit, daily');
  assert.equal(suggest(18, home, other, [], [5, 0]), 'Vélo le soir, daily');
  assert.equal(suggest(21, home, other, [], [5, 28]), 'Vélo le soir, daily');
  assert.equal(suggest(21, home, other, [], [5, 40]), 'Vélo la nuit, daily');
  assert.equal(suggest(4, home, other), 'Vélo la nuit, daily');
  // Still dark
  assert.equal(suggest(5, home, other), 'Vélo le matin, daily');
  // No commute, archived the day before, archived that day
  assert.equal(suggest(8, home, work, []), 'Vélo le matin, daily');
  assert.equal(
    suggest(8, home, work, [{ ...commute, endDate: '2026-12-22' }]),
    'Vélo le matin, daily',
  );
  assert.equal(
    suggest(8, home, work, [{ ...commute, endDate: '2026-12-23' }]),
    'Vélotaf du matin, commute',
  );
  assert.match(getDefaultDetails([]).title, /^Vélo l/);
});

test('formats the timer', () => {
  assert.equal(formatTimer(0), '0:00:00');
  assert.equal(formatTimer(3 * 3600 + 4 * 60 + 9), '3:04:09');
});
