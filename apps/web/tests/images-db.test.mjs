// Run against a database that is wiped first and the local S3 server of docker-compose.yml:
// TEST_DATABASE_URL=postgres://localhost:5432/geovelo_tools_test
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { after, beforeEach, test } from 'node:test';

const url = process.env.TEST_DATABASE_URL;
const options = { skip: !url && 'TEST_DATABASE_URL is not set' };

let db;
let storage;
let pool;

if (url) {
  assert.match(url, /test$/, 'The name of a database that can be wiped ends with test');
  Object.assign(process.env, {
    DATABASE_URL: url,
    // Never the bucket of a real branch
    AWS_ENDPOINT_URL_S3: 'http://localhost:9090',
    AWS_REGION: 'us-east-2',
    AWS_ACCESS_KEY_ID: 'local',
    AWS_SECRET_ACCESS_KEY: 'local',
  });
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
  storage = await import('../app/utils/storage.ts');
  await db.ready();
  pool = globalThis.pgPool;
}

after(() => pool?.end());

const image = (text) => ({ data: Buffer.from(text), type: 'image/webp' });
const avatarKey = async (id) =>
  (await pool.query('SELECT "avatarKey" FROM users WHERE id = $1', [id])).rows[0].avatarKey;
const setAvatar = (id, avatar) =>
  storage.replaceImage('avatars', avatar, (stored) => db.setAvatar(id, stored));

let userId;

beforeEach(async () => {
  if (!url) return;
  await pool.query('TRUNCATE users, trace_photos CASCADE');
  userId = await db.createUser('test', null);
});

test('an avatar is stored, replaced, then deleted with its file', options, async () => {
  await setAvatar(userId, image('one'));
  const first = await avatarKey(userId);
  assert.deepEqual(await storage.loadImage(await db.getAvatar(userId)), image('one'));

  await setAvatar(userId, image('two'));
  const second = await avatarKey(userId);
  assert.deepEqual(await storage.loadImage(await db.getAvatar(userId)), image('two'));
  assert.equal(await storage.getFiles().exists(first), false);

  await setAvatar(userId, null);
  assert.equal(await db.getAvatar(userId), undefined);
  assert.equal((await db.getUser(userId)).hasAvatar, false);
  assert.equal(await storage.getFiles().exists(second), false);
});

test('the photo of a bike of another user is refused, and leaves no file', options, async () => {
  const other = await db.createUser('other', null);
  await db.addBike(other, { name: 'Ville', brand: null, model: null, isDefault: false });
  const [bike] = await db.getBikes(other);

  let key;
  const save = (id) => (stored) => {
    key = stored.key;
    return db.setBikePhoto(id, bike.id, stored);
  };
  assert.equal(await storage.replaceImage('bikes', image('photo'), save(userId)), false);
  assert.equal(await storage.getFiles().exists(key), false);

  assert.equal(await storage.replaceImage('bikes', image('photo'), save(other)), true);
  assert.equal((await db.getBikes(other))[0].photoVersion, 1);
  assert.equal(await db.deleteBike(userId, bike.id), undefined);
  assert.equal(await db.deleteBike(other, bike.id), key);
});

test('merging users returns the avatar to delete', options, async () => {
  const other = await db.createUser('other', null);
  await setAvatar(other, image('other'));
  const key = await avatarKey(other);

  assert.equal(await db.mergeUserInto(other, userId), key);
});

const addTrace = async (id, source) =>
  (
    await pool.query(
      `INSERT INTO traces ("userId", source, "externalId", "startedAt")
       VALUES ($1, $2, $2, now()) RETURNING id`,
      [id, source],
    )
  ).rows[0].id;
const getPhotoIds = async (traceId) =>
  (await db.getTrace(userId, traceId)).photos.map(({ id }) => id);
const addPhoto = async (traceId, takenAt = null, position = null) => {
  const photo = await storage.storeImage('traces', image('photo'));
  const thumbnail = await storage.storeImage('traces', image('thumbnail'));
  const added = await db.addTracePhoto(userId, traceId, photo, thumbnail, takenAt, position);

  return { added, keys: [photo.key, thumbnail.key] };
};
const exist = (keys) => Promise.all(keys.map((key) => storage.getFiles().exists(key)));

test(
  'the photos of a trace are listed in order, and only served to its owner',
  options,
  async () => {
    const other = await db.createUser('other', null);
    const traceId = await addTrace(userId, 'gpx');
    await addPhoto(traceId);
    await addPhoto(traceId);

    const photoIds = await getPhotoIds(traceId);
    assert.equal(photoIds.length, 2);
    assert.ok(photoIds[0] < photoIds[1]);
    const load = async (thumbnail) =>
      storage.loadImage(await db.getTracePhoto(userId, traceId, photoIds[0], thumbnail));
    assert.deepEqual(await load(false), image('photo'));
    assert.deepEqual(await load(true), image('thumbnail'));

    assert.equal(await db.getTracePhoto(other, traceId, photoIds[0], false), undefined);
    await db.deleteTracePhoto(other, traceId, photoIds[0]);
    assert.equal((await getPhotoIds(traceId)).length, 2);
    assert.equal((await addPhoto(await addTrace(other, 'gpx'))).added, false);
  },
);

test('the photos are sorted by date taken, those without one first', options, async () => {
  const traceId = await addTrace(userId, 'gpx');
  await addPhoto(traceId, new Date('2026-07-12T10:00:00Z'));
  await addPhoto(traceId, new Date('2026-07-12T08:00:00Z'));
  await addPhoto(traceId);

  const photoIds = await getPhotoIds(traceId);
  const [late, early, undated] = photoIds.toSorted((a, b) => a - b);
  assert.deepEqual(photoIds, [undated, early, late]);
});

test('a photo keeps when and where it was taken', options, async () => {
  const traceId = await addTrace(userId, 'gpx');
  await addPhoto(traceId, new Date('2026-07-12T10:00:00Z'), [6.12, 45.9]);

  const [photo] = (await db.getTrace(userId, traceId)).photos;
  assert.equal(Date.parse(photo.takenAt), Date.parse('2026-07-12T10:00:00Z'));
  assert.deepEqual(photo.position, [6.12, 45.9]);
});

test('deleting a photo deletes its files only', options, async () => {
  const traceId = await addTrace(userId, 'gpx');
  const [first, second] = [await addPhoto(traceId), await addPhoto(traceId)];
  const [firstId, secondId] = await getPhotoIds(traceId);

  await db.deleteTracePhoto(userId, traceId, firstId);
  await storage.purgeDeletedPhotos();
  assert.deepEqual(await getPhotoIds(traceId), [secondId]);
  assert.deepEqual(await exist([...first.keys, ...second.keys]), [false, false, true, true]);
  assert.deepEqual(await db.getDeletedPhotos(), []);
});

for (const [name, source, remove] of [
  ['an imported trace', 'gpx', (id) => db.deleteTrace(userId, id)],
  // Hidden until Geovelo is told
  ['a Geovelo trace', 'geovelo', (id) => db.deleteTrace(userId, id)],
  ['a trace deleted on Geovelo', 'geovelo', () => db.deleteTracesExcept(userId, [])],
  ['the previous Geovelo account', 'geovelo', () => db.releaseGeoveloData(userId, false)],
])
  test(`deleting ${name} deletes the files of its photos`, options, async () => {
    const traceId = await addTrace(userId, source);
    const { keys } = await addPhoto(traceId);

    await remove(traceId);
    await storage.purgeDeletedPhotos();
    assert.deepEqual(await exist(keys), [false, false]);
    assert.deepEqual(await db.getDeletedPhotos(), []);
  });
