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

const HOME = [2.35, 48.85];
const NEW_HOME = [2.3, 48.8];
const WORK = [2.4, 48.87];

let userId;

beforeEach(async () => {
  if (!url) return;
  await pool.query('TRUNCATE users CASCADE');
  userId = await db.createUser('test', null);
});

const save = (overrides) => ({
  home: { id: null, title: 'Maison', point: HOME },
  work: { id: null, title: 'Bureau', point: WORK },
  homeToWorkDistance: 5000,
  workToHomeDistance: 6000,
  startDate: '2026-03-01',
  ...overrides,
});

let nextTraceId = 1;

// In the morning of that day
async function addTrace(day, start, end, user = userId) {
  const externalId = `${nextTraceId++}`;
  await db.saveTrace(
    user,
    {
      externalId,
      title: null,
      type: null,
      startedAt: `${day}T08:00:00Z`,
      endedAt: null,
      distance: 5000,
      duration: 1000,
      elevationGain: 0,
      cleanedVersion: 1,
      geometry: { type: 'LineString', coordinates: [start, end] },
    },
    [],
  );

  return externalId;
}

const getOccurrences = async (user = userId) =>
  (await db.getCommuteOccurrences(user, new Date('2026-01-01'), new Date('2027-01-01'))).map(
    ({ commuteToWorkId, date, status }) => ({ commuteId: commuteToWorkId, date, status }),
  );

const keep = ({ geometry, properties }) => ({ ...properties, point: geometry.coordinates });

test('a new commute only takes the traces from its first day', options, async () => {
  await addTrace('2026-02-28', HOME, WORK);
  await addTrace('2026-03-01', HOME, WORK);
  await addTrace('2026-03-02', NEW_HOME, WORK);
  await db.addCommute(userId, save());

  assert.deepEqual(
    (await getOccurrences()).map(({ date, status }) => [date, status]),
    [
      ['2026-03-01', 'validated'],
      ['2026-03-02', 'potential'],
    ],
  );
});

test('moving an address archives the commute and starts a new one that day', options, async () => {
  await db.addCommute(userId, save());
  await addTrace('2026-03-02', HOME, WORK);
  await addTrace('2026-04-02', HOME, WORK);
  await addTrace('2026-04-03', NEW_HOME, WORK);
  await db.detectCommutes(userId);
  const [old] = await db.getCommutes(userId);
  await db.addCommuteOccurrence(userId, {
    commuteId: old.id,
    date: '2026-04-04',
    direction: 'homeToWork',
  });

  const home = { ...keep(old.home), point: NEW_HOME };
  const change = save({ home, work: keep(old.work), homeToWorkDistance: 8000 });
  assert.equal(
    await db.updateCommute(userId, old.id, { ...change, startDate: null }),
    'invalid_date',
  );
  assert.equal(
    await db.updateCommute(userId, old.id, { ...change, startDate: '2026-04-01' }),
    'updated',
  );

  const commutes = await db.getCommutes(userId);
  const [archived, current] = commutes;
  assert.equal(commutes.length, 2);
  assert.deepEqual(
    [archived.id, archived.startDate, archived.endDate, archived.homeToWorkDistance],
    [old.id, '2026-03-01', '2026-03-31', 5000],
  );
  assert.deepEqual(archived.home.geometry.coordinates, HOME);
  assert.deepEqual(
    [current.startDate, current.endDate, current.homeToWorkDistance],
    ['2026-04-01', null, 8000],
  );
  assert.equal(current.work.properties.id, archived.work.properties.id);
  // The trace of 04-02 was validated: it stays so
  assert.deepEqual(await getOccurrences(), [
    { commuteId: archived.id, date: '2026-03-02', status: 'validated' },
    { commuteId: current.id, date: '2026-04-02', status: 'validated' },
    { commuteId: current.id, date: '2026-04-03', status: 'validated' },
    { commuteId: current.id, date: '2026-04-04', status: 'validated' },
  ]);

  // A trace of the old period synced late goes to the old commute
  await addTrace('2026-03-03', HOME, WORK);
  await db.detectCommutes(userId);
  assert.deepEqual(
    (await getOccurrences()).filter(({ date }) => date === '2026-03-03'),
    [{ commuteId: archived.id, date: '2026-03-03', status: 'validated' }],
  );
});

test('a commute without a day left is replaced and loses nothing', options, async () => {
  await db.addCommute(userId, save());
  const [old] = await db.getCommutes(userId);
  // Added by hand before the first day
  await db.addCommuteOccurrence(userId, {
    commuteId: old.id,
    date: '2026-02-10',
    direction: 'homeToWork',
  });
  await db.updateCommute(
    userId,
    old.id,
    save({ home: { ...keep(old.home), point: NEW_HOME }, work: keep(old.work) }),
  );

  const commutes = await db.getCommutes(userId);
  assert.equal(commutes.length, 1);
  assert.notEqual(commutes[0].id, old.id);
  assert.deepEqual(await getOccurrences(), [
    { commuteId: commutes[0].id, date: '2026-02-10', status: 'validated' },
  ]);
  const { rows } = await pool.query('SELECT count(*)::int AS count FROM addresses');
  assert.equal(rows[0].count, 2);
});

test('names and distances change in place, a name for every commute', options, async () => {
  await db.addCommute(userId, save());
  const [first] = await db.getCommutes(userId);
  await db.addCommute(
    userId,
    save({ home: keep(first.home), work: { id: null, title: 'Client', point: NEW_HOME } }),
  );
  await db.updateCommute(
    userId,
    first.id,
    save({
      home: { ...keep(first.home), title: 'Chez moi' },
      work: keep(first.work),
      homeToWorkDistance: 7000,
      startDate: null,
    }),
  );

  const commutes = await db.getCommutes(userId);
  assert.deepEqual(
    commutes.map(({ home, homeToWorkDistance }) => [home.properties.title, homeToWorkDistance]),
    [
      ['Chez moi', 7000],
      ['Chez moi', 5000],
    ],
  );
  assert.equal(commutes[0].id, first.id);
});

test('an archived commute is not detected until taken up again', options, async () => {
  await db.addCommute(userId, save());
  const [{ id }] = await db.getCommutes(userId);
  await addTrace('2026-03-10', HOME, WORK);
  await db.detectCommutes(userId);
  assert.equal(await db.setCommuteEndDate(userId, id, '2026-02-01'), 'invalid_date');
  await db.setCommuteEndDate(userId, id, '2026-03-31');
  await addTrace('2026-04-10', HOME, WORK);
  await db.detectCommutes(userId);
  assert.deepEqual(
    (await getOccurrences()).map(({ date }) => date),
    ['2026-03-10'],
  );

  await db.setCommuteEndDate(userId, id, null);
  assert.deepEqual(
    (await getOccurrences()).map(({ date }) => date),
    ['2026-03-10', '2026-04-10'],
  );
});

test('another user cannot change, archive or delete a commute', options, async () => {
  await db.addCommute(userId, save());
  const [commute] = await db.getCommutes(userId);
  const other = await db.createUser('other', null);

  assert.equal(await db.updateCommute(other, commute.id, save()), 'not_found');
  assert.equal(await db.setCommuteEndDate(other, commute.id, '2026-04-01'), 'not_found');
  await db.deleteCommute(other, commute.id);
  // The id of an address of someone else creates a new one
  await db.addCommute(other, save({ home: { ...keep(commute.home), title: 'Volée' } }));
  assert.deepEqual(await db.getCommutes(userId), [commute]);
});

const point = (coordinates) => ({ type: 'Point', coordinates });

test('the import joins the same commute and leaves nothing undetected', options, async () => {
  await db.addCommute(userId, save());
  const [mine] = await db.getCommutes(userId);
  const refused = await addTrace('2026-03-02', NEW_HOME, WORK);
  await addTrace('2026-03-03', HOME, WORK);
  // The suggestion made before the import must not hide the answer given on Geovelo
  await db.detectCommutes(userId);
  const trip = (home, occurrences) => ({
    home: point(home),
    homeTitle: 'Geovelo',
    work: point([2.4001, 48.8701]),
    workTitle: 'Geovelo',
    homeToWorkDistance: 1,
    workToHomeDistance: 1,
    enabled: true,
    occurrences,
  });
  await db.importCommutes(userId, [
    trip(
      [2.3501, 48.8501],
      [
        {
          date: '2026-03-02',
          direction: 'homeToWork',
          status: 'refused',
          traceExternalId: refused,
        },
        {
          date: '2026-01-10',
          direction: 'homeToWork',
          status: 'validated',
          traceExternalId: null,
        },
      ],
    ),
    trip([2.2, 48.7], []),
  ]);
  await db.detectCommutes(userId);

  const commutes = await db.getCommutes(userId);
  assert.equal(commutes.length, 2);
  assert.deepEqual(commutes[0], mine);
  assert.deepEqual(
    (await getOccurrences()).filter(({ commuteId }) => commuteId === mine.id),
    [
      { commuteId: mine.id, date: '2026-01-10', status: 'validated' },
      { commuteId: mine.id, date: '2026-03-02', status: 'refused' },
      { commuteId: mine.id, date: '2026-03-03', status: 'validated' },
    ],
  );

  // Geovelo data deleted: only what was created in the app stays
  await db.releaseGeoveloData(userId, false);
  assert.deepEqual(await db.getCommutes(userId), [mine]);
});

test('merging users moves the commutes and matches the traces', options, async () => {
  const google = await db.createUser('google', null);
  await db.addCommute(google, save());
  await addTrace('2026-03-02', HOME, WORK);
  await db.detectCommutes(userId);
  await db.mergeUserInto(google, userId);

  const commutes = await db.getCommutes(userId);
  assert.equal(commutes.length, 1);
  assert.deepEqual(await getOccurrences(), [
    { commuteId: commutes[0].id, date: '2026-03-02', status: 'validated' },
  ]);
});
