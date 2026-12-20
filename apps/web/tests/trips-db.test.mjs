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
let tripId;

const addTrip = async (user = userId) =>
  (await db.addTrip(user, { title: 'Loire', color: '#2563eb', description: '' })).id;

beforeEach(async () => {
  if (!url) return;
  await pool.query('TRUNCATE users CASCADE');
  userId = await db.createUser('test', null);
  tripId = await addTrip();
});

async function addTrace(externalId, user = userId) {
  const { rows } = await pool.query(
    `INSERT INTO traces ("userId", source, "externalId", "startedAt", distance)
     VALUES ($1, 'geovelo', $2, '2026-07-12T08:00:00Z', 1000) RETURNING id`,
    [user, externalId],
  );

  return rows[0].id;
}

const stage = (overrides) => ({
  departure: 'Nantes',
  arrival: 'Angers',
  description: '',
  startDate: null,
  endDate: null,
  distance: null,
  traceIds: [],
  ...overrides,
});

const getStages = async () =>
  (await db.getTrips(userId))[0].stages.map(({ id, departure, traces }) => ({
    id,
    departure,
    traceIds: traces.map(({ id }) => id),
  }));

test('a stage keeps its typed figures and the order of its traces', options, async () => {
  const [first, second] = [await addTrace('1'), await addTrace('2')];
  await db.saveStage(userId, tripId, null, stage({ traceIds: [second, first] }));
  await db.saveStage(userId, tripId, null, stage({ startDate: '2026-07-13', distance: 5 }));
  const [{ stages }] = await db.getTrips(userId);

  assert.deepEqual(
    stages[0].traces.map(({ id }) => id),
    [second, first],
  );
  assert.equal(Date.parse(stages[0].traces[0].startedAt), Date.parse('2026-07-12T08:00:00Z'));
  assert.equal(stages[1].startDate, '2026-07-13');
  assert.equal(stages[1].distance, 5);
});

test('a trace belongs to one stage only, even with concurrent saves', options, async () => {
  const traceIds = [await addTrace('1')];
  const results = await Promise.all(
    [1, 2].map(() => db.saveStage(userId, tripId, null, stage({ traceIds }))),
  );
  assert.deepEqual(results.sort(), ['saved', 'unavailable_trace']);

  const [{ id }] = await getStages();
  assert.equal(await db.saveStage(userId, tripId, id, stage({ traceIds })), 'saved');
  assert.equal((await getStages()).length, 1);
});

test('the trips and traces of another user are out of reach', options, async () => {
  const other = await db.createUser('other', null);
  const otherTrace = await addTrace('1', other);
  await db.saveStage(userId, tripId, null, stage());
  const [{ id }] = await getStages();

  assert.equal(
    await db.saveStage(userId, tripId, null, stage({ traceIds: [otherTrace] })),
    'unavailable_trace',
  );
  assert.equal(await db.saveStage(other, tripId, null, stage()), 'not_found');
  assert.equal(await db.saveStage(other, tripId, id, stage({ departure: 'X' })), 'not_found');
  assert.equal(
    await db.updateTrip(other, tripId, { title: 'X', color: '', description: '' }),
    false,
  );
  await db.sortStages(other, tripId, [id]);
  await db.deleteStage(other, tripId, id);
  await db.deleteTrip(other, tripId);

  assert.deepEqual(await getStages(), [{ id, departure: 'Nantes', traceIds: [] }]);
  assert.deepEqual(await db.getTrips(other), []);
});

test('stages are sorted by hand, the ones left out go last', options, async () => {
  for (const departure of ['A', 'B', 'C'])
    await db.saveStage(userId, tripId, null, stage({ departure }));
  const [a, , c] = await getStages();
  await db.sortStages(userId, tripId, [c.id, a.id]);

  assert.deepEqual(
    (await getStages()).map(({ departure }) => departure),
    ['C', 'A', 'B'],
  );
});

test('a deleted trace leaves its stage, a deleted trip keeps its traces', options, async () => {
  const [first, second] = [await addTrace('1'), await addTrace('2')];
  await db.saveStage(userId, tripId, null, stage({ traceIds: [first, second] }));
  await db.deleteTrace(userId, first);
  assert.deepEqual((await getStages())[0].traceIds, [second]);

  assert.equal(
    await db.saveStage(userId, tripId, null, stage({ traceIds: [first] })),
    'unavailable_trace',
  );

  await db.deleteTrip(userId, tripId);
  assert.ok(await db.getTrace(userId, second));
});

test('merged users keep their trips', options, async () => {
  const into = await db.createUser('into', null);
  await db.mergeUserInto(userId, into);

  assert.equal((await db.getTrips(into)).length, 1);
});
