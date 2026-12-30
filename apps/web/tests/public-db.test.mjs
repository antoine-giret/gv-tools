// What strangers can read, run against a database that is wiped first:
// TEST_DATABASE_URL=postgres://localhost:5432/geovelo_tools_test
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { after, beforeEach, test } from 'node:test';

const url = process.env.TEST_DATABASE_URL;
const options = { skip: !url && 'TEST_DATABASE_URL is not set' };

let db;
let pool;

if (url) {
  assert.match(url, /test$/, 'The name of a database that can be wiped ends with test');
  process.env.DATABASE_URL = url;
  // The app imports its files without their extension
  registerHooks({
    resolve: (specifier, context, next) =>
      next(
        context.parentURL?.includes('/app/utils/') && /^\.\/[^.]+$/.test(specifier)
          ? `${specifier}.ts`
          : specifier,
        context,
      ),
  });
  db = await import('../app/utils/db.ts');
  await db.ready();
  pool = globalThis.pgPool;
}

after(() => pool?.end());

let userId;
let publicId;

// About 111 m between two points
const coordinates = Array.from({ length: 21 }, (_, i) => [2.35, 48.85 + i / 1000]);
const hidden = coordinates.slice(3, -3);

async function addTrace(day, isPublic, user = userId) {
  const { id } = await db.importTrace(
    user,
    {
      title: day,
      type: 'leisure',
      source: 'gpx',
      // The next day in Paris
      startedAt: `${day}T22:30:00Z`,
      endedAt: `${day}T23:00:00Z`,
      distance: 2000,
      duration: 600,
      geometry: { type: 'LineString', coordinates },
      points: [],
      bikeId: null,
      isPublic,
    },
    [],
  );

  return db.getTrace(user, id);
}

const setPublic = (isPublic) =>
  db.updateProfile(userId, { username: 'test', city: 'Tours', isPublic });

beforeEach(async () => {
  if (!url) return;
  await pool.query('TRUNCATE users CASCADE');
  userId = await db.createUser('test', null);
  ({ publicId } = await db.getUser(userId));
});

test('nothing can be read while the profile is private, its default', options, async () => {
  const trace = await addTrace('2026-07-12', true);
  const { id } = await db.addTrip(userId, { title: 'Loire', color: '#2563eb', description: '' });
  const values = { title: 'Loire', color: '#2563eb', description: '' };
  await db.updateTrip(userId, id, { ...values, isPublic: true });
  const [trip] = await db.getTrips(userId);
  const read = () =>
    Promise.all([
      db.getPublicUser(publicId),
      db.getPublicTraces(publicId, 20, 0),
      db.getPublicTrace(publicId, trace.publicId),
      db.getPublicTrips(publicId),
      db.getPublicTrip(publicId, trip.publicId),
    ]);

  assert.deepEqual(await read(), [undefined, [], undefined, [], undefined]);

  await setPublic(true);
  const [user, traces, oneTrace, trips, oneTrip] = await read();
  assert.equal(user.city, 'Tours');
  assert.deepEqual([traces.length, trips.length], [1, 1]);
  assert.ok(oneTrace && oneTrip);

  // Kept by a page opened before the option existed
  await db.updateTrip(userId, id, values);
  assert.equal((await db.getTrips(userId))[0].isPublic, true);
});

test('the figures cover every trace, but only the public ones are shown', options, async () => {
  await setPublic(true);
  const shown = await addTrace('2026-07-12', true);
  const kept = await addTrace('2026-07-14', false);
  const user = await db.getPublicUser(publicId);
  assert.deepEqual([user.distance, user.tracesCount], [4000, 2]);

  const expected = {
    publicId: shown.publicId,
    title: '2026-07-12',
    type: 'leisure',
    distance: 2000,
    duration: 600,
    day: '2026-07-13',
    geometry: { type: 'LineString', coordinates: hidden },
  };
  assert.deepEqual(await db.getPublicTraces(publicId, 20, 0), [expected]);
  assert.deepEqual(await db.getPublicTrace(publicId, shown.publicId), expected);
  assert.equal(await db.getPublicTrace(publicId, kept.publicId), undefined);

  // Not through the profile of someone else
  const other = await db.createUser('other', null);
  await db.updateProfile(other, { username: 'other', city: null, isPublic: true });
  const otherId = (await db.getUser(other)).publicId;
  assert.equal(await db.getPublicTrace(otherId, shown.publicId), undefined);
});

test('a public trip shows its private traces, without their ends', options, async () => {
  await setPublic(true);
  const trace = await addTrace('2026-07-12', false);
  const values = { title: 'Loire', color: '#2563eb', description: '' };
  const { id } = await db.addTrip(userId, values);
  await db.saveStage(userId, id, null, {
    departure: 'Nantes',
    arrival: 'Angers',
    description: '',
    startDate: null,
    endDate: null,
    distance: null,
    traceIds: [trace.id],
  });
  const { publicId: tripId } = (await db.getTrips(userId))[0];
  assert.equal(await db.getPublicTrip(publicId, tripId), undefined);

  await db.updateTrip(userId, id, { ...values, isPublic: true });
  const [stage] = (await db.getPublicTrip(publicId, tripId)).stages;
  assert.deepEqual(stage.traces[0].geometry.coordinates, hidden);
  assert.equal(stage.traces[0].photos, undefined);
  assert.deepEqual(await db.getPublicTraces(publicId, 20, 0), []);
});

test('the sign-up date is not the one of the Geovelo account', options, async () => {
  await setPublic(true);
  const { signedUpAt } = await db.getPublicUser(publicId);
  await db.linkGeovelo(userId, { geoveloId: '1', email: null, createdAt: '2019-01-01T00:00:00Z' });

  assert.deepEqual((await db.getPublicUser(publicId)).signedUpAt, signedUpAt);
});
