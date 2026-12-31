// Who can follow and what it shows, run against a database that is wiped first:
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

// Ann follows, Bob is followed. Both profiles are private
let ann;
let bob;

async function addUser(name) {
  const id = await db.createUser(name, null);

  return { id, publicId: (await db.getUser(id)).publicId };
}

const list = async ({ id }) =>
  (await db.getFollows(id)).map(({ canView, isFollower, status, username }) => [
    username,
    isFollower ? 'follower' : 'followed',
    status,
    canView,
  ]);
const getStatus = async () => (await db.getFollowProfile(bob.publicId, ann.id)).status;
const ask = () => db.requestFollow(ann.id, bob.publicId);
const accept = () => db.acceptFollower(bob.id, ann.publicId);

beforeEach(async () => {
  if (!url) return;
  await pool.query('TRUNCATE users CASCADE');
  ann = await addUser('ann');
  bob = await addUser('bob');
});

test('only an accepted follower sees what a private profile shares', options, async () => {
  const eve = await addUser('eve');
  const day = '2026-07-12';
  const addTrace = async (isPublic, startedAt) => {
    const { id } = await db.importTrace(
      bob.id,
      {
        title: null,
        type: 'leisure',
        source: 'gpx',
        startedAt: `${day}T${startedAt}:00:00Z`,
        endedAt: `${day}T${startedAt}:30:00Z`,
        distance: 2000,
        duration: 600,
        geometry: {
          type: 'LineString',
          coordinates: Array.from({ length: 21 }, (_, i) => [2.35, 48.85 + i / 1000]),
        },
        points: [],
        bikeId: null,
        isPublic,
      },
      [],
    );
    return db.getTrace(bob.id, id);
  };
  const shared = await addTrace(true, '08');
  const kept = await addTrace(false, '12');
  const image = { key: 'photo', type: 'image/webp' };
  await db.addTracePhoto(bob.id, shared.id, image, image, null, null);
  const { id: tripId } = await db.addTrip(bob.id, {
    title: 'Loire',
    color: '#2563eb',
    description: '',
  });
  await db.updateTrip(bob.id, tripId, {
    title: 'Loire',
    color: '#2563eb',
    description: '',
    isPublic: true,
  });
  const [trip] = await db.getTrips(bob.id);
  const { rows } = await pool.query('SELECT "publicId" FROM trace_photos');
  const read = async (viewerId) =>
    [
      await db.getPublicUser(bob.publicId, viewerId),
      (await db.getPublicTraces(bob.publicId, 20, 0, viewerId)).length === 1,
      await db.getPublicTrace(bob.publicId, shared.publicId, viewerId),
      (await db.getPublicTrips(bob.publicId, viewerId)).length === 1,
      await db.getPublicTrip(bob.publicId, trip.publicId, viewerId),
      await db.getPublicPhoto(bob.publicId, rows[0].publicId, false, viewerId),
    ].map(Boolean);
  const all = Array(6).fill(true);
  const nothing = Array(6).fill(false);

  await ask();
  assert.deepEqual(await read(ann.id), nothing);
  await accept();
  assert.deepEqual(await read(ann.id), all);
  assert.deepEqual(await read(bob.id), all);
  assert.deepEqual(await read(eve.id), nothing);
  assert.deepEqual(await read(undefined), nothing);
  assert.equal(await db.getPublicTrace(bob.publicId, kept.publicId, ann.id), undefined);
  // Not the other way round
  assert.equal(await db.getPublicUser(ann.publicId, bob.id), undefined);

  await db.removeFollower(bob.id, ann.publicId);
  assert.deepEqual(await read(ann.id), nothing);
});

test('a request is accepted once, by the followed user only', options, async () => {
  assert.deepEqual(await ask(), { followedId: bob.id, isNew: true });
  assert.deepEqual(await list(ann), [['bob', 'followed', 'pending', false]]);
  assert.deepEqual(await list(bob), [['ann', 'follower', 'pending', false]]);

  assert.equal(await db.acceptFollower(ann.id, bob.publicId), undefined);
  assert.equal(await accept(), ann.id);
  assert.equal(await accept(), undefined);
  assert.deepEqual(await list(ann), [['bob', 'followed', 'accepted', true]]);
  assert.deepEqual(await list(bob), [['ann', 'follower', 'accepted', false]]);

  // Asking again changes nothing
  assert.equal((await ask()).isNew, false);
  assert.equal(await getStatus(), 'accepted');
});

test('a refusal stays silent and final', options, async () => {
  await ask();
  await db.removeFollower(bob.id, ann.publicId);
  assert.equal(await getStatus(), 'pending');
  assert.deepEqual(await list(bob), []);

  await db.unfollow(ann.id, bob.publicId);
  assert.equal(await getStatus(), 'none');
  assert.equal((await ask()).isNew, false);
  assert.equal(await getStatus(), 'pending');
  assert.deepEqual(await list(bob), []);
  assert.equal(await accept(), undefined);
});

test('a follow ended by either side can be asked for again', options, async () => {
  for (const end of [
    () => db.unfollow(ann.id, bob.publicId),
    () => db.removeFollower(bob.id, ann.publicId),
  ]) {
    await ask();
    await accept();
    await end();
    assert.equal(await getStatus(), 'none');
    assert.deepEqual([await list(ann), await list(bob)], [[], []]);
  }
  assert.equal((await ask()).isNew, false);
  assert.deepEqual(await list(bob), [['ann', 'follower', 'pending', false]]);

  // Cancelled meanwhile
  await db.unfollow(ann.id, bob.publicId);
  assert.equal(await accept(), undefined);
});

test('20 new requests a day, never to oneself', options, async () => {
  assert.equal(await db.requestFollow(ann.id, ann.publicId), 'not_found');
  assert.equal(await db.requestFollow(ann.id, '00000000-0000-4000-8000-000000000000'), 'not_found');

  const others = await Promise.all(Array.from({ length: 21 }, (_, i) => addUser(`user ${i}`)));
  const results = await Promise.all(
    others.map(({ publicId }) => db.requestFollow(ann.id, publicId)),
  );
  assert.equal(results.filter((result) => result === 'limited').length, 1);

  await pool.query(`UPDATE follows SET "createdAt" = now() - interval '25 hours'`);
  assert.equal((await ask()).isNew, true);
});

test('merging two users keeps their follows', options, async () => {
  const eve = await addUser('eve');
  await ask();
  await accept();
  await db.requestFollow(eve.id, bob.publicId);
  await db.requestFollow(eve.id, ann.publicId);
  await db.requestFollow(ann.id, eve.publicId);

  // Neither a duplicate nor a follow of oneself
  await db.mergeUserInto(ann.id, eve.id);
  assert.deepEqual(await list(eve), [['bob', 'followed', 'pending', false]]);

  const zoe = await addUser('zoe');
  await db.mergeUserInto(bob.id, zoe.id);
  assert.deepEqual(await list(zoe), [['eve', 'follower', 'pending', false]]);
});
