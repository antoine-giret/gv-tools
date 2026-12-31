// The rules written in SQL, run against a database that is wiped first:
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

beforeEach(async () => {
  if (!url) return;
  await pool.query('TRUNCATE users CASCADE');
  userId = await db.createUser('test', null);
});

const home = { type: 'Point', coordinates: [2.35, 48.85] };
const work = { type: 'Point', coordinates: [2.4, 48.87] };

// A trace from home to work, between two times of 2026-07-13
const importTrace = (start, end, user = userId, source = 'gpx') =>
  db.importTrace(
    user,
    {
      title: null,
      type: 'other',
      source,
      startedAt: `2026-07-13T${start}:00Z`,
      endedAt: `2026-07-13T${end}:00Z`,
      distance: 5000,
      duration: 1200,
      geometry: { type: 'LineString', coordinates: [home.coordinates, work.coordinates] },
      points: [[[2.35, 48.85, null, 1]]],
      isPublic: false,
    },
    ['881fb46625fffff'],
  );

const addGeoveloTrace = async (start, duration) =>
  (
    await pool.query(
      `INSERT INTO traces ("userId", source, "externalId", "startedAt", duration)
       VALUES ($1, 'geovelo', '1', $2, $3) RETURNING id`,
      [userId, `2026-07-13T${start}:00Z`, duration],
    )
  ).rows[0].id;

const count = async (table) =>
  (await pool.query(`SELECT count(*)::int AS count FROM ${table}`)).rows[0].count;

const addCommute = (user = userId) =>
  pool.query(
    `WITH home AS (INSERT INTO addresses ("userId", type, point) VALUES ($1, 'home', $2) RETURNING id),
       work AS (INSERT INTO addresses ("userId", type, point) VALUES ($1, 'work', $3) RETURNING id)
     INSERT INTO commutes ("userId", source, "homeAddressId", "workAddressId", enabled)
     SELECT $1, 'app', home.id, work.id, true FROM home, work`,
    [user, home, work],
  );

test('the same trace sent twice at once is stored once', options, async () => {
  const results = await Promise.all([importTrace('08:00', '08:30'), importTrace('08:00', '08:30')]);

  assert.deepEqual(results.map(({ created }) => created).sort(), [false, true]);
  assert.equal(results[0].id, results[1].id);
  assert.equal(await count('traces'), 1);
});

test(
  'a trace mostly covered by a Geovelo one is refused, the next ones are not',
  options,
  async () => {
    // No end: 08:00 to 08:30 from its duration
    const id = await addGeoveloTrace('08:00', 1800);

    assert.deepEqual(await importTrace('08:10', '08:35'), { id, created: false });
    assert.deepEqual(await importTrace('07:00', '10:00'), { id, created: false });
    assert.equal((await importTrace('08:25', '08:55')).created, true);
    assert.equal((await importTrace('09:00', '09:30')).created, true);

    const other = await db.createUser('other', null);
    assert.equal((await importTrace('08:00', '08:30', other)).created, true);
  },
);

test('an imported trace is removed at once and can be imported again', options, async () => {
  const { id } = await importTrace('08:00', '08:30');
  assert.deepEqual(await db.getH3Cells(userId), ['881fb46625fffff']);
  await db.updateTrace(userId, id, { title: 'Travail', type: 'commute', isPublic: false });
  assert.deepEqual(await db.getPendingTraces(userId), []);

  await db.deleteTrace(await db.createUser('other', null), id);
  assert.equal(await count('traces'), 1);
  await db.deleteTrace(userId, id);
  assert.equal(await count('traces'), 0);
  assert.equal(await count('user_h3_cells'), 0);
  assert.equal((await importTrace('08:00', '08:30')).created, true);
});

test('a deleted Geovelo trace still waits to be deleted there', options, async () => {
  const id = await addGeoveloTrace('08:00', 1800);
  await db.deleteTrace(userId, id);

  assert.equal((await db.getPendingTraces(userId))[0].deleted, true);
});

test('an import is matched with the commutes', options, async () => {
  await addCommute();
  await importTrace('08:00', '08:30');
  const { rows } = await pool.query('SELECT direction, status FROM commute_occurrences');

  assert.deepEqual(rows, [{ direction: 'homeToWork', status: 'validated' }]);
});

test('merged users keep their imported traces, matched with the commutes', options, async () => {
  const into = await db.createUser('into', null);
  await addCommute(into);
  const { id } = await importTrace('08:00', '08:30');
  await db.mergeUserInto(userId, into);

  assert.ok(await db.getTrace(into, id));
  assert.equal((await db.getH3Cells(into)).length, 1);
  assert.equal(await count('commute_occurrences'), 1);
});

test('a trace keeps its source, in the list and alone', options, async () => {
  const { id } = await importTrace('08:00', '08:30', userId, 'app');
  await importTrace('09:00', '09:30');
  const { traces } = await db.getTracesPage(
    userId,
    new Date('2026-07-13T00:00:00Z'),
    new Date('2026-07-14T00:00:00Z'),
    { title: '', type: null, bike: null, minDistance: null, limit: 12, offset: 0 },
  );

  assert.deepEqual(
    traces.map(({ source }) => source),
    ['gpx', 'app'],
  );
  assert.equal((await db.getTrace(userId, id)).source, 'app');
});

test('the traces are listed from a distance, included', options, async () => {
  for (const [hour, distance] of [49_999, 50_000, 100_000, null].entries()) {
    const { id } = await importTrace(`0${hour}:00`, `0${hour}:30`);
    await pool.query('UPDATE traces SET distance = $2 WHERE id = $1', [id, distance]);
  }
  const list = async (minDistance) => {
    const { count, traces } = await db.getTracesPage(
      userId,
      new Date('2026-07-13T00:00:00Z'),
      new Date('2026-07-14T00:00:00Z'),
      { title: '', type: null, bike: null, minDistance, limit: 12, offset: 0 },
    );
    assert.equal(count, traces.length);
    return traces.map(({ distance }) => distance);
  };

  assert.deepEqual(await list(null), [null, 100_000, 50_000, 49_999]);
  assert.deepEqual(await list(50_000), [100_000, 50_000]);
  assert.deepEqual(await list(100_000), [100_000]);
});

test('the first trace of a user ignores the deleted ones', options, async () => {
  assert.equal((await db.getUser(userId)).firstTraceAt, null);

  const { id } = await importTrace('08:00', '08:30');
  await importTrace('10:00', '10:30');
  assert.equal((await db.getUser(userId)).firstTraceAt.toISOString(), '2026-07-13T08:00:00.000Z');

  await pool.query('UPDATE traces SET "deletedAt" = now() WHERE id = $1', [id]);
  assert.equal((await db.getUser(userId)).firstTraceAt.toISOString(), '2026-07-13T10:00:00.000Z');
});

test('a sport trace stays so while Geovelo has it as leisure', options, async () => {
  const id = await addGeoveloTrace('08:00', 1200);
  const getType = async () => (await db.getTrace(userId, id)).type;
  const setType = (type) => pool.query('UPDATE traces SET type = $1 WHERE id = $2', [type, id]);
  // The two ways a sync writes the type
  const syncs = [
    (type) => db.setTraceTypes(userId, [{ externalId: '1', type }]),
    (type) =>
      db.saveTrace(userId, { externalId: '1', type, startedAt: '2026-07-13T08:00:00Z' }, []),
  ];

  for (const sync of syncs) {
    await setType('sport');
    await sync('leisure');
    assert.equal(await getType(), 'sport');
    await sync('daily');
    assert.equal(await getType(), 'daily');

    // Without a type, or with another one, leisure is stored as is
    await setType(null);
    await sync('leisure');
    assert.equal(await getType(), 'leisure');
    await setType('sport');
    await sync(null);
    assert.equal(await getType(), null);
  }
});

const bike = { name: 'Ville', brand: null, model: null, isDefault: true };
const getBikeId = async (id) => (await db.getTrace(userId, id)).bikeId;

test('a user has one default bike at most', options, async () => {
  await db.addBike(userId, bike);
  await db.addBike(userId, { ...bike, name: 'Route' });
  const [first, second] = await db.getBikes(userId);
  assert.deepEqual([first.isDefault, second.isDefault], [false, true]);

  // Saving another bike keeps the default one, unchecking it removes it
  await db.updateBike(userId, first.id, { ...bike, isDefault: false });
  assert.equal((await db.getBikes(userId))[1].isDefault, true);
  await db.updateBike(userId, second.id, { ...bike, isDefault: false });
  assert.ok((await db.getBikes(userId)).every(({ isDefault }) => !isDefault));

  const other = await db.createUser('other', null);
  assert.equal(await db.updateBike(other, first.id, bike), false);
  await db.deleteBike(other, first.id);
  assert.equal((await db.getBikes(userId)).length, 2);
});

test('only the traces synced after the first sync get the default bike', options, async () => {
  await db.addBike(userId, bike);
  const [{ id: bikeId }] = await db.getBikes(userId);
  const sync = (externalId) =>
    db.saveTrace(userId, { externalId, type: null, startedAt: '2026-07-13T08:00:00Z' }, []);
  const getBikeIds = async () =>
    (await pool.query('SELECT "bikeId" FROM traces ORDER BY "externalId"')).rows.map(
      (row) => row.bikeId,
    );

  await sync('1');
  await db.importCommutes(userId, []);
  await sync('1');
  await sync('2');
  assert.deepEqual(await getBikeIds(), [null, bikeId]);
});

test('a trace is given a bike of its user, and found by it', options, async () => {
  await db.addBike(userId, bike);
  const other = await db.createUser('other', null);
  await db.addBike(other, bike);
  const [{ id: bikeId }] = await db.getBikes(userId);
  const [{ id: otherBikeId }] = await db.getBikes(other);
  const id = await addGeoveloTrace('08:00', 1800);
  const update = (values) =>
    db.updateTrace(userId, id, { title: null, type: 'other', bikeId, isPublic: false, ...values });
  const list = async (bike) =>
    (
      await db.getTracesPage(userId, new Date('2026-07-13'), new Date('2026-07-14'), {
        title: '',
        type: null,
        bike,
        minDistance: null,
        limit: 12,
        offset: 0,
      })
    ).count;

  assert.deepEqual([await list(`${bikeId}`), await list('none')], [0, 1]);
  await update({});
  assert.equal(await getBikeId(id), bikeId);
  assert.deepEqual([await list(`${bikeId}`), await list('none')], [1, 0]);
  // The bike alone is not sent to Geovelo
  assert.deepEqual(await db.getPendingTraces(userId), []);
  await update({ title: 'Travail' });
  assert.equal((await db.getPendingTraces(userId)).length, 1);

  await update({ bikeId: otherBikeId });
  assert.equal(await getBikeId(id), null);

  await update({});
  await db.deleteBike(userId, bikeId);
  assert.equal(await getBikeId(id), null);
});

test('merged users keep their bikes and the default one of the user kept', options, async () => {
  const into = await db.createUser('into', null);
  await db.addBike(userId, bike);
  await db.addBike(into, { ...bike, name: 'Route' });
  await db.mergeUserInto(userId, into);

  assert.deepEqual(
    (await db.getBikes(into)).map(({ name, isDefault }) => [name, isDefault]),
    [
      ['Ville', false],
      ['Route', true],
    ],
  );
});

test('the distance of a bike is typed, then follows its rides and deletions', options, async () => {
  await db.addBike(userId, bike);
  const [{ id: bikeId }] = await db.getBikes(userId);
  const getDistance = async () => (await db.getBikes(userId))[0].distance;
  const addTrace = async (start, end) => {
    const { id } = await importTrace(start, end);
    await db.updateTrace(userId, id, { title: null, type: 'other', bikeId, isPublic: false });
    return id;
  };
  // Typed on 2026-07-13 at 12:00
  const type = async (distance) => {
    await db.updateBike(userId, bikeId, { ...bike, distance });
    await pool.query(`UPDATE bikes SET "odometerAt" = '2026-07-13T12:00:00Z'`);
  };

  assert.equal(await getDistance(), 0);
  const before = await addTrace('08:00', '08:30');
  assert.equal(await getDistance(), 5000);

  await type(100_000);
  assert.equal(await getDistance(), 100_000);
  const after = await addTrace('13:00', '13:30');
  assert.equal(await getDistance(), 105_000);
  // Covered by the typed distance
  const old = await addTrace('09:00', '09:30');
  assert.equal(await getDistance(), 105_000);
  await db.updateBike(userId, bikeId, { ...bike, name: 'Route' });
  assert.equal(await getDistance(), 105_000);

  await db.deleteTrace(userId, after);
  assert.equal(await getDistance(), 100_000);
  await db.deleteTrace(userId, before);
  assert.equal(await getDistance(), 95_000);

  // Hidden, then removed once deleted on Geovelo: subtracted once
  await pool.query(`UPDATE traces SET source = 'geovelo' WHERE id = $1`, [old]);
  await db.deleteTrace(userId, old);
  await db.deleteTrace(userId, old);
  assert.equal(await getDistance(), 90_000);
  await db.deleteTracesExcept(userId, []);
  assert.equal(await count('traces'), 0);
  assert.equal(await getDistance(), 90_000);

  // Deleted on Geovelo first, or with the whole account
  for (const [remove, expected] of [
    [() => db.deleteTracesExcept(userId, []), 85_000],
    [() => db.releaseGeoveloData(userId, false), 80_000],
  ]) {
    await addTrace('08:00', '08:30');
    await pool.query(`UPDATE traces SET source = 'geovelo'`);
    await remove();
    assert.equal(await getDistance(), expected);
  }

  // Never below zero, and an unknown distance changes nothing
  await type(1000);
  const unknown = await addTrace('08:00', '08:30');
  await pool.query('UPDATE traces SET distance = NULL');
  await db.deleteTrace(userId, unknown);
  assert.equal(await getDistance(), 1000);
  await db.deleteTrace(userId, await addTrace('08:00', '08:30'));
  assert.equal(await getDistance(), 0);

  // Back to the traces
  await addTrace('08:00', '08:30');
  await db.updateBike(userId, bikeId, { ...bike, distance: null });
  assert.equal(await getDistance(), 5000);
});

test('the photo of a bike is only read and changed by its user', options, async () => {
  await db.addBike(userId, bike);
  const [{ id: bikeId, photoVersion }] = await db.getBikes(userId);
  const other = await db.createUser('other', null);
  const photo = { key: 'bikes/photo', type: 'image/webp' };
  assert.equal(photoVersion, null);

  assert.equal(await db.setBikePhoto(other, bikeId, photo), undefined);
  assert.deepEqual(await db.setBikePhoto(userId, bikeId, photo), { previousKey: null });
  assert.equal((await db.getBikes(userId))[0].photoVersion, 1);
  assert.deepEqual(await db.getBikePhoto(userId, bikeId), photo);
  assert.equal(await db.getBikePhoto(other, bikeId), undefined);

  await db.setBikePhoto(userId, bikeId, null);
  assert.equal((await db.getBikes(userId))[0].photoVersion, null);
  assert.equal(await db.getBikePhoto(userId, bikeId), undefined);
});

test('the distance of a bike on a past day leaves out the rides since', options, async () => {
  await db.addBike(userId, bike);
  const [{ id: bikeId }] = await db.getBikes(userId);
  const { id } = await importTrace('08:00', '08:30');
  await db.updateTrace(userId, id, { title: null, type: 'other', bikeId, isPublic: false });

  // Typed after the ride, so it covers it
  await db.updateBike(userId, bikeId, { ...bike, distance: 100_000 });
  assert.equal(await db.getBikeDistance(userId, bikeId, '2026-07-13'), 100_000);
  assert.equal(await db.getBikeDistance(userId, bikeId, '2026-07-12'), 95_000);

  await db.updateBike(userId, bikeId, { ...bike, distance: 1000 });
  assert.equal(await db.getBikeDistance(userId, bikeId, '2026-07-12'), 0);
  assert.equal(
    await db.getBikeDistance(await db.createUser('o', null), bikeId, '2026-07-12'),
    null,
  );
});

test('the maintenances belong to a bike, and go with it', options, async () => {
  await db.addBike(userId, bike);
  const [{ id: bikeId }] = await db.getBikes(userId);
  const other = await db.createUser('other', null);
  const chain = { type: 'chain', date: '2026-07-13', distance: 3_000_000, note: '' };
  const list = () => db.getMaintenances(userId, bikeId);

  assert.equal(await db.saveMaintenance(other, bikeId, null, chain), false);
  assert.equal(await db.saveMaintenance(userId, bikeId, null, chain), true);
  await db.saveMaintenance(userId, bikeId, null, { ...chain, date: '2026-07-14', distance: null });
  const [latest, first] = await list();
  assert.deepEqual(first, { ...chain, id: first.id });
  assert.deepEqual([latest.date, latest.distance], ['2026-07-14', null]);
  assert.deepEqual(await db.getMaintenances(other, bikeId), []);

  assert.equal(await db.saveMaintenance(other, bikeId, first.id, chain), false);
  await db.deleteMaintenance(other, bikeId, first.id);
  assert.equal(await db.saveMaintenance(userId, bikeId, first.id, { ...chain, note: 'KMC' }), true);
  assert.equal((await list())[1].note, 'KMC');

  await db.deleteMaintenance(userId, bikeId, latest.id);
  assert.equal((await list()).length, 1);
  await db.deleteBike(userId, bikeId);
  assert.equal(await count('bike_maintenances'), 0);
});

test('the points are only given to the owner of the trace', options, async () => {
  const { id } = await importTrace('08:00', '08:30');
  const other = await db.createUser('other', null);

  assert.deepEqual(await db.getTracePoints(userId, id), [[[2.35, 48.85, null, 1]]]);
  assert.equal(await db.getTracePoints(other, id), null);
  assert.equal(await db.getTracePoints(userId, await addGeoveloTrace('10:00', 600)), null);
});
