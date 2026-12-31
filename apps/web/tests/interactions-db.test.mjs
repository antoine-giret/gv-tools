// Who can react and comment, and who sees it, run against a database that is wiped first:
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

// Ann and Zoe follow Bob, Eve does not. Bob shares a trace and a trip
let ann;
let bob;
let eve;
let zoe;
let trace;
let trip;

async function addUser(name) {
  const id = await db.createUser(name, null);

  return { id, publicId: (await db.getUser(id)).publicId };
}

async function follow(follower, followed) {
  await db.requestFollow(follower.id, followed.publicId);
  await db.acceptFollower(followed.id, follower.publicId);
}

const setTracePublic = (isPublic) =>
  db.updateTrace(bob.id, trace.id, { title: null, type: 'leisure', bikeId: null, isPublic });
const comment = (user, text = 'Bien roulé', kind = 'trace') =>
  db.addComment(user.id, kind, (kind === 'trace' ? trace : trip).publicId, text);
const readComments = async (user, kind = 'trace') =>
  (await db.getComments(user.id, kind, (kind === 'trace' ? trace : trip).publicId)).map(
    ({ canDelete, text, username }) => [username, text, canDelete],
  );
const readReactions = async (user) =>
  (await db.getReactions(user.id, 'trace', trace.publicId)).map(({ username }) => username);
const readCounts = async (user) =>
  (await db.getActivity(user.id, 'trace', trace.publicId))?.interactions;

beforeEach(async () => {
  if (!url) return;
  await pool.query('TRUNCATE users CASCADE');
  [ann, bob, eve, zoe] = await Promise.all(['ann', 'bob', 'eve', 'zoe'].map(addUser));
  await follow(ann, bob);
  await follow(zoe, bob);
  const { id } = await db.importTrace(
    bob.id,
    {
      title: null,
      type: 'leisure',
      source: 'gpx',
      startedAt: '2026-07-12T08:00:00Z',
      endedAt: '2026-07-12T08:30:00Z',
      distance: 2000,
      duration: 600,
      geometry: null,
      points: [],
      bikeId: null,
      isPublic: true,
    },
    [],
  );
  trace = await db.getTrace(bob.id, id);
  const values = { title: 'Loire', color: '#2563eb', description: '' };
  const { id: tripId } = await db.addTrip(bob.id, values);
  await db.updateTrip(bob.id, tripId, { ...values, isPublic: true });
  [trip] = await db.getTrips(bob.id);
});

test(
  'only the author and their followers take part, even on a public profile',
  options,
  async () => {
    await db.updateProfile(bob.id, {
      username: 'bob',
      city: null,
      communityEmails: true,
      isPublic: true,
    });
    for (const user of [ann, bob, eve, zoe]) await db.addReaction(user.id, 'trace', trace.publicId);
    await db.addReaction(ann.id, 'trace', trace.publicId);
    await comment(ann);
    await comment(bob, 'Merci');
    assert.equal(await comment(eve), 'not_found');
    await comment(ann, 'Beau voyage', 'trip');

    // Zoe does not follow Ann. The author does not react
    assert.deepEqual(await readReactions(zoe), ['zoe', 'ann']);
    assert.deepEqual(await readComments(zoe), [
      ['ann', 'Bien roulé', false],
      ['bob', 'Merci', false],
    ]);
    assert.deepEqual(await readComments(ann, 'trip'), [['ann', 'Beau voyage', true]]);
    assert.deepEqual(await readCounts(ann), {
      commentsCount: 2,
      hasReacted: true,
      reactionsCount: 2,
    });
    assert.equal((await readCounts(bob)).hasReacted, false);
    const feed = await db.getFeed(zoe.id, 20, 0);
    assert.equal(feed.find((entry) => entry.trace).interactions.commentsCount, 2);

    assert.deepEqual(await readReactions(eve), []);
    assert.deepEqual(await readComments(eve), []);
    assert.equal(await readCounts(eve), undefined);

    await db.deleteReaction(ann.id, 'trace', trace.publicId);
    assert.deepEqual(await readReactions(bob), ['zoe']);
  },
);

test('a comment is deleted by its writer or the author of the activity', options, async () => {
  await comment(ann);
  await comment(zoe);
  const [first, second] = await db.getComments(bob.id, 'trace', trace.publicId);

  await db.deleteComment(zoe.id, first.id);
  await db.deleteComment(eve.id, first.id);
  assert.equal((await readComments(bob)).length, 2);
  await db.deleteComment(ann.id, first.id);
  await db.deleteComment(bob.id, second.id);
  assert.deepEqual(await readComments(bob), []);

  await comment(ann, 'Beau voyage', 'trip');
  const [onTrip] = await db.getComments(bob.id, 'trip', trip.publicId);
  await db.deleteComment(bob.id, onTrip.id);
  assert.deepEqual(await readComments(bob, 'trip'), []);
});

test('all is hidden, not lost, once the follow ends or the trace is private', options, async () => {
  await comment(ann);
  await db.addReaction(ann.id, 'trace', trace.publicId);

  await db.removeFollower(bob.id, ann.publicId);
  assert.equal(await comment(ann), 'not_found');
  assert.deepEqual([await readComments(bob), await readReactions(zoe)], [[], []]);
  assert.deepEqual(await readCounts(zoe), {
    commentsCount: 0,
    hasReacted: false,
    reactionsCount: 0,
  });
  await follow(ann, bob);
  assert.equal((await readCounts(zoe)).commentsCount, 1);

  await setTracePublic(false);
  assert.deepEqual([await readComments(ann), await readReactions(bob)], [[], []]);
  assert.equal(await comment(ann), 'not_found');
  await setTracePublic(true);
  assert.deepEqual([(await readComments(ann)).length, await readReactions(bob)], [1, ['ann']]);
});

test('a deleted Geovelo trace loses them at once', options, async () => {
  await comment(ann);
  await db.addReaction(ann.id, 'trace', trace.publicId);
  await pool.query(`UPDATE traces SET source = 'geovelo'`);
  await db.deleteTrace(bob.id, trace.id);

  const { rows } = await pool.query(
    `SELECT (SELECT count(*)::int FROM traces) AS traces,
       (SELECT count(*)::int FROM comments) AS comments,
       (SELECT count(*)::int FROM reactions) AS reactions`,
  );
  assert.deepEqual(rows, [{ traces: 1, comments: 0, reactions: 0 }]);
});

test('the author is emailed once a day for each activity', options, async () => {
  assert.deepEqual(await comment(bob), { emailedId: undefined });
  assert.deepEqual(await comment(ann), { emailedId: bob.id });
  assert.deepEqual(await comment(zoe), { emailedId: undefined });
  assert.deepEqual(await comment(zoe, 'Bravo', 'trip'), { emailedId: bob.id });

  await pool.query(`UPDATE traces SET "commentsEmailedAt" = now() - interval '25 hours'`);
  assert.deepEqual(await comment(ann), { emailedId: bob.id });
});

test('100 comments a day', options, async () => {
  await pool.query(
    `INSERT INTO comments ("userId", "traceId", text) SELECT $1, $2, '' FROM generate_series(1, 99)`,
    [ann.id, trace.id],
  );
  const results = await Promise.all([comment(ann), comment(ann)]);
  assert.equal(results.filter((result) => result === 'limited').length, 1);

  await pool.query(`UPDATE comments SET "createdAt" = now() - interval '25 hours'`);
  assert.notEqual(await comment(ann), 'limited');
});

test('merging two users keeps their reactions and comments', options, async () => {
  await comment(ann);
  await comment(zoe);
  await db.addReaction(ann.id, 'trace', trace.publicId);
  await db.addReaction(zoe.id, 'trace', trace.publicId);

  await db.mergeUserInto(ann.id, zoe.id);
  assert.deepEqual(await readReactions(bob), ['zoe']);
  assert.deepEqual(
    (await readComments(bob)).map(([name]) => name),
    ['zoe', 'zoe'],
  );
});
