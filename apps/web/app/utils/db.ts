import { createHash, randomBytes } from 'node:crypto';

import type { TCommuteToWork } from '@repo/models';
import { Pool, type PoolClient } from 'pg';

import type { TFmdConfig, TFmdConfigInput } from './fmd';
import { decryptToken, encryptToken } from './token-crypto';

const globalForPg = globalThis as unknown as { pgPool?: Pool; pgMigration?: Promise<void> };

const pool =
  globalForPg.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL || 'postgres://localhost:5432/geovelo_tools',
    // Fail fast rather than wait forever for a free connection, and detect dropped sockets
    connectionTimeoutMillis: 10_000,
    keepAlive: true,
  });

globalForPg.pgPool = pool;

// Append new migrations at the end, never edit an applied one
const MIGRATIONS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
     id SERIAL PRIMARY KEY,
     "geoveloId" TEXT NOT NULL UNIQUE,
     username TEXT,
     "profilePicture" TEXT,
     "createdAt" TEXT
   );
   CREATE TABLE IF NOT EXISTS sessions (
     "tokenHash" TEXT PRIMARY KEY,
     "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     "createdAt" BIGINT NOT NULL
   );`,
  `ALTER TABLE users ADD COLUMN "tracesSyncedAt" TIMESTAMPTZ;
   CREATE TABLE IF NOT EXISTS user_h3_cells (
     "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     "h3Index" TEXT NOT NULL,
     "traceId" BIGINT NOT NULL,
     "visitedAt" TIMESTAMPTZ,
     PRIMARY KEY ("userId", "h3Index", "traceId")
   );`,
  // Uncleaned traces used to be stored: start over with a full sync
  `DELETE FROM user_h3_cells;
   UPDATE users SET "tracesSyncedAt" = NULL;
   CREATE INDEX IF NOT EXISTS user_h3_cells_trace ON user_h3_cells ("userId", "traceId");`,
  `CREATE TABLE IF NOT EXISTS fmd_configs (
     id SERIAL PRIMARY KEY,
     "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     type TEXT NOT NULL CHECK (type IN ('fixed', 'perKm', 'perDay')),
     amount NUMERIC NOT NULL CHECK (amount >= 0),
     "annualCap" NUMERIC CHECK ("annualCap" >= 0),
     "startDate" DATE NOT NULL,
     "endDate" DATE CHECK ("endDate" >= "startDate"),
     weekdays SMALLINT[] NOT NULL
   );
   CREATE INDEX IF NOT EXISTS fmd_configs_user ON fmd_configs ("userId");`,
  // Traces and commutes are stored per source so that other apps can be synced later
  `CREATE TABLE connections (
     "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     source TEXT NOT NULL,
     token TEXT NOT NULL,
     "syncedAt" TIMESTAMPTZ,
     "fullSyncedAt" TIMESTAMPTZ,
     PRIMARY KEY ("userId", source)
   );
   CREATE TABLE traces (
     id SERIAL PRIMARY KEY,
     "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     source TEXT NOT NULL,
     "externalId" TEXT NOT NULL,
     title TEXT,
     type TEXT CHECK (type IN ('commute', 'leisure', 'work', 'other')),
     "startedAt" TIMESTAMPTZ,
     "endedAt" TIMESTAMPTZ,
     distance DOUBLE PRECISION,
     duration DOUBLE PRECISION,
     "elevationGain" DOUBLE PRECISION,
     "cleanedVersion" INTEGER,
     geometry JSONB,
     UNIQUE ("userId", source, "externalId")
   );
   CREATE INDEX traces_user_started ON traces ("userId", "startedAt");
   -- Cells now point to the stored traces: start over with a full sync
   DELETE FROM user_h3_cells;
   UPDATE users SET "tracesSyncedAt" = NULL;
   ALTER TABLE user_h3_cells ALTER COLUMN "traceId" TYPE INTEGER,
     ADD FOREIGN KEY ("traceId") REFERENCES traces(id) ON DELETE CASCADE;
   CREATE TABLE commutes (
     id SERIAL PRIMARY KEY,
     "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     source TEXT NOT NULL,
     "externalId" TEXT NOT NULL,
     home JSONB NOT NULL,
     "homeTitle" TEXT,
     work JSONB NOT NULL,
     "workTitle" TEXT,
     "homeToWorkDistance" DOUBLE PRECISION,
     "workToHomeDistance" DOUBLE PRECISION,
     enabled BOOLEAN NOT NULL,
     UNIQUE ("userId", source, "externalId")
   );
   CREATE TABLE commute_occurrences (
     id SERIAL PRIMARY KEY,
     "commuteId" INTEGER NOT NULL REFERENCES commutes(id) ON DELETE CASCADE,
     source TEXT NOT NULL,
     "externalId" TEXT NOT NULL,
     date DATE NOT NULL,
     direction TEXT NOT NULL CHECK (direction IN ('homeToWork', 'workToHome')),
     enabled BOOLEAN NOT NULL,
     candidate BOOLEAN NOT NULL,
     manual BOOLEAN NOT NULL,
     "traceId" INTEGER REFERENCES traces(id) ON DELETE SET NULL,
     UNIQUE ("commuteId", source, "externalId")
   );
   CREATE INDEX commute_occurrences_date ON commute_occurrences ("commuteId", date);`,
  // DAILY becomes its own type, PRO joins the commutes
  `ALTER TABLE traces DROP CONSTRAINT traces_type_check;
   UPDATE traces SET type = CASE type WHEN 'commute' THEN 'daily' WHEN 'work' THEN 'commute' END
     WHERE type IN ('commute', 'work');
   ALTER TABLE traces ADD CONSTRAINT traces_type_check
     CHECK (type IN ('daily', 'commute', 'leisure', 'other'));`,
  // Changes made in the app are kept until sent to Geovelo. A local occurrence has no
  // external id until then
  `ALTER TABLE traces ADD COLUMN "pendingAt" TIMESTAMPTZ, ADD COLUMN "deletedAt" TIMESTAMPTZ;
   ALTER TABLE commute_occurrences ADD COLUMN "pendingAt" TIMESTAMPTZ,
     ALTER COLUMN "externalId" DROP NOT NULL;`,
  // Accounts can be created with Google, then linked to Geovelo or not
  `ALTER TABLE users ALTER COLUMN "geoveloId" DROP NOT NULL, ADD COLUMN email TEXT,
     ADD COLUMN "googleId" TEXT UNIQUE;`,
  // Avatars are stored here, not linked: "profilePicture" only holds the provider URLs of
  // accounts created before, until they are downloaded at startup
  `ALTER TABLE users ADD COLUMN avatar BYTEA, ADD COLUMN "avatarType" TEXT,
     ADD COLUMN "avatarVersion" INTEGER NOT NULL DEFAULT 0;`,
];

const MIGRATION_LOCK_ID = 727274;

async function getSchemaVersion(client: PoolClient) {
  const { rows } = await client.query<{ version: number | null }>(
    'SELECT MAX(version) AS version FROM schema_migrations',
  );

  return rows[0]?.version ?? 0;
}

// Every new instance runs this before it serves requests: no lock unless a migration is missing
async function migrate() {
  const client = await pool.connect();

  try {
    const currentVersion = await getSchemaVersion(client).catch((err: { code?: string }) => {
      // undefined_table: the database is empty
      if (err.code === '42P01') return 0;
      throw err;
    });
    if (currentVersion >= MIGRATIONS.length) return;

    try {
      await client.query('BEGIN');
      await client.query(`SET LOCAL lock_timeout = '10s'`);
      // Serializes concurrent migrations across processes, released with the transaction
      await client.query('SELECT pg_advisory_xact_lock($1)', [MIGRATION_LOCK_ID]);
      await client.query(
        'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY)',
      );

      // Read again: another process may have migrated while this one waited for the lock
      for (let v = await getSchemaVersion(client); v < MIGRATIONS.length; v++) {
        await client.query(MIGRATIONS[v] as string);
        await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [v + 1]);
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    }
  } finally {
    client.release();
  }
}

export function ready() {
  globalForPg.pgMigration ??= migrate().catch((err) => {
    globalForPg.pgMigration = undefined;
    throw err;
  });

  return globalForPg.pgMigration;
}

async function query<T extends object = Record<string, unknown>>(text: string, values?: unknown[]) {
  await ready();

  return pool.query<T>(text, values);
}

async function transaction<T>(fn: (client: PoolClient) => Promise<T>) {
  await ready();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');

    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Runs fn unless another process holds the lock, and returns whether it ran
export async function withAdvisoryLock(lockId: number, fn: () => Promise<void>) {
  await ready();
  const client = await pool.connect();

  try {
    const { rows } = await client.query<{ locked: boolean }>(
      'SELECT pg_try_advisory_lock($1) AS locked',
      [lockId],
    );
    if (!rows[0]?.locked) return false;

    try {
      await fn();
    } finally {
      await client.query('SELECT pg_advisory_unlock($1)', [lockId]);
    }

    return true;
  } finally {
    client.release();
  }
}

export type TProvider = 'geovelo' | 'google';

const PROVIDER_COLUMNS = { geovelo: '"geoveloId"', google: '"googleId"' };

export type TUserRow = {
  id: string;
  geoveloId: string | null;
  googleId: string | null;
  email: string | null;
  username: string | null;
  hasAvatar: boolean;
  avatarVersion: number;
  createdAt: string | null;
  geoveloLinked: boolean;
};

const USER_COLUMNS = `users.id::text, users."geoveloId", users."googleId", users.email,
  users.username, users.avatar IS NOT NULL AS "hasAvatar", users."avatarVersion", users."createdAt",
  EXISTS (SELECT 1 FROM connections WHERE connections."userId" = users.id) AS "geoveloLinked"`;

export async function getUser(userId: string) {
  const { rows } = await query<TUserRow>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [
    userId,
  ]);

  return rows[0];
}

export async function findUserByProvider(provider: TProvider, providerId: string) {
  const { rows } = await query<TUserRow>(
    `SELECT ${USER_COLUMNS} FROM users WHERE ${PROVIDER_COLUMNS[provider]} = $1`,
    [providerId],
  );

  return rows[0];
}

// A user with the same email, not linked to this provider yet
export async function findUserByEmail(provider: TProvider, email: string) {
  const { rows } = await query<TUserRow>(
    `SELECT ${USER_COLUMNS} FROM users
     WHERE lower(email) = lower($1) AND ${PROVIDER_COLUMNS[provider]} IS NULL
     ORDER BY id LIMIT 1`,
    [email],
  );

  return rows[0];
}

export type TAvatar = { data: Buffer; type: string };

// The profile is only set here: neither later sign-ins nor linked providers change it
export async function createUser(username: string | null, avatar: TAvatar | null) {
  const { rows } = await query<{ id: string }>(
    `INSERT INTO users ("createdAt", username, avatar, "avatarType")
     VALUES ($1, $2, $3, $4) RETURNING id::text`,
    [new Date().toISOString(), username, avatar?.data ?? null, avatar?.type ?? null],
  );

  return (rows[0] as { id: string }).id;
}

export async function linkGeovelo(
  userId: string,
  account: { geoveloId: string; email: string | null; createdAt: string | null },
) {
  await query(
    `UPDATE users SET "geoveloId" = $2, email = COALESCE(email, $3),
       "createdAt" = COALESCE($4, "createdAt")
     WHERE id = $1`,
    [userId, account.geoveloId, account.email, account.createdAt],
  );
}

export async function linkGoogle(
  userId: string,
  account: { googleId: string; email: string | null },
) {
  await query('UPDATE users SET "googleId" = $2, email = COALESCE(email, $3) WHERE id = $1', [
    userId,
    account.googleId,
    account.email,
  ]);
}

export async function setUsername(userId: string, username: string) {
  await query('UPDATE users SET username = $2 WHERE id = $1', [userId, username]);
}

// The version changes the avatar URL, so browsers can cache each one for good
export async function setAvatar(userId: string, avatar: TAvatar | null) {
  await query(
    `UPDATE users SET avatar = $2, "avatarType" = $3, "avatarVersion" = "avatarVersion" + 1,
       "profilePicture" = NULL
     WHERE id = $1`,
    [userId, avatar?.data ?? null, avatar?.type ?? null],
  );
}

export async function getAvatar(userId: string) {
  const { rows } = await query<{ avatar: Buffer; avatarType: string }>(
    'SELECT avatar, "avatarType" FROM users WHERE id = $1 AND avatar IS NOT NULL',
    [userId],
  );

  return rows[0];
}

export async function getLegacyProfilePictures() {
  const { rows } = await query<{ id: string; profilePicture: string }>(
    'SELECT id::text, "profilePicture" FROM users WHERE "profilePicture" IS NOT NULL',
  );

  return rows;
}

// Unless the user changed the avatar meanwhile
export async function replaceLegacyProfilePicture(
  userId: string,
  profilePicture: string,
  avatar: TAvatar | null,
) {
  await query(
    `UPDATE users SET avatar = $3, "avatarType" = $4, "avatarVersion" = "avatarVersion" + 1,
       "profilePicture" = NULL
     WHERE id = $1 AND "profilePicture" = $2`,
    [userId, profilePicture, avatar?.data ?? null, avatar?.type ?? null],
  );
}

// Moves what a user without Geovelo data has (its FMD configs and Google sign-in) to
// another user, then deletes it
export async function mergeUserInto(fromId: string, intoId: string) {
  await transaction(async (client) => {
    // Deleted with the user otherwise: moved first
    await client.query('UPDATE fmd_configs SET "userId" = $2 WHERE "userId" = $1', [
      fromId,
      intoId,
    ]);
    const { rows } = await client.query<{ googleId: string | null; email: string | null }>(
      'DELETE FROM users WHERE id = $1 RETURNING "googleId", email',
      [fromId],
    );
    await client.query(
      `UPDATE users SET "googleId" = COALESCE("googleId", $2), email = COALESCE(email, $3)
       WHERE id = $1`,
      [intoId, rows[0]?.googleId ?? null, rows[0]?.email ?? null],
    );
  });
}

// Before another Geovelo account is linked: the data of the previous one is deleted, or
// kept as an archive that is never synced again
export async function releaseGeoveloData(userId: string, keep: boolean) {
  await transaction(async (client) => {
    const { rows } = await client.query<{ geoveloId: string | null }>(
      'UPDATE users SET "tracesSyncedAt" = NULL WHERE id = $1 RETURNING "geoveloId"',
      [userId],
    );
    const archive = `geovelo:${rows[0]?.geoveloId}`;

    if (!keep) {
      await client.query(`DELETE FROM traces WHERE "userId" = $1 AND source = 'geovelo'`, [userId]);
      await client.query(`DELETE FROM commutes WHERE "userId" = $1 AND source = 'geovelo'`, [
        userId,
      ]);
      return;
    }

    // Pending changes are dropped: the traces deleted in the app go for good
    await client.query(
      `DELETE FROM traces WHERE "userId" = $1 AND source = 'geovelo' AND "deletedAt" IS NOT NULL`,
      [userId],
    );
    await client.query(
      `UPDATE traces SET source = $2, "pendingAt" = NULL
       WHERE "userId" = $1 AND source = 'geovelo'`,
      [userId, archive],
    );
    await client.query(
      `UPDATE commute_occurrences SET "pendingAt" = NULL FROM commutes
       WHERE commutes.id = commute_occurrences."commuteId" AND commutes."userId" = $1
         AND commutes.source = 'geovelo'`,
      [userId],
    );
    await client.query(
      `UPDATE commutes SET source = $2 WHERE "userId" = $1 AND source = 'geovelo'`,
      [userId, archive],
    );
  });
}

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(userId: string) {
  const token = randomBytes(32).toString('hex');
  const now = Math.floor(Date.now() / 1000);

  await query('DELETE FROM sessions WHERE "createdAt" < $1', [now - SESSION_MAX_AGE_SECONDS]);
  await query(
    `INSERT INTO sessions ("tokenHash", "userId", "createdAt")
     VALUES ($1, $2, $3)`,
    [hashToken(token), userId, now],
  );

  return token;
}

export async function getSessionUserId(token: string) {
  const { rows } = await query<{ userId: string }>(
    `SELECT "userId"::text FROM sessions
     WHERE sessions."tokenHash" = $1 AND sessions."createdAt" >= $2`,
    [hashToken(token), Math.floor(Date.now() / 1000) - SESSION_MAX_AGE_SECONDS],
  );

  return rows[0]?.userId;
}

export async function deleteSession(token: string) {
  await query('DELETE FROM sessions WHERE "tokenHash" = $1', [hashToken(token)]);
}

export async function getTracesSyncedAt(userId: string) {
  const { rows } = await query<{ tracesSyncedAt: Date | null }>(
    'SELECT "tracesSyncedAt" FROM users WHERE id = $1',
    [userId],
  );

  return rows[0]?.tracesSyncedAt ?? null;
}

export async function setTracesSyncedAt(userId: string, tracesSyncedAt: Date) {
  // Never moves backwards: a resumed sync may restart before the date already saved
  await query(
    `UPDATE users SET "tracesSyncedAt" = GREATEST("tracesSyncedAt", $1)
     WHERE id = $2`,
    [tracesSyncedAt, userId],
  );
}

// The API routes and the scheduled syncs read the user's token here: it is stored encrypted
export async function saveConnection(userId: string, token: string) {
  const encrypted = encryptToken(token);
  if (!encrypted) throw new Error('TOKEN_ENCRYPTION_KEY is not set');

  await query(
    `INSERT INTO connections ("userId", source, token)
     VALUES ($1, 'geovelo', $2)
     ON CONFLICT ("userId", source) DO UPDATE SET token = EXCLUDED.token`,
    [userId, encrypted],
  );
}

// When Geovelo is unlinked or refuses the token: syncs stop until it is linked again
export async function deleteConnection(userId: string) {
  await query('DELETE FROM connections WHERE "userId" = $1', [userId]);
}

export type TGeoveloAccount = { userId: string; geoveloId: string; token: string };

// Undefined when the user has no usable Geovelo token: they have to sign in again
export async function getGeoveloAccount(userId: string): Promise<TGeoveloAccount | undefined> {
  const { rows } = await query<{ geoveloId: string; token: string }>(
    `SELECT users."geoveloId", connections.token
     FROM connections JOIN users ON users.id = connections."userId"
     WHERE users.id = $1 AND connections.source = 'geovelo'`,
    [userId],
  );
  const row = rows[0];
  const token = row && decryptToken(row.token);

  return row && token ? { userId, geoveloId: row.geoveloId, token } : undefined;
}

// Connections of users signed in on a device, not synced since syncBefore
export async function getDueConnections(syncBefore: Date, fullSyncBefore: Date) {
  const { rows } = await query<{ userId: string; geoveloId: string; token: string; full: boolean }>(
    `SELECT users.id::text AS "userId", users."geoveloId", connections.token,
       COALESCE(connections."fullSyncedAt" < $2, true) AS full
     FROM connections JOIN users ON users.id = connections."userId"
     WHERE connections.source = 'geovelo'
       AND COALESCE(connections."syncedAt" < $1, true)
       AND EXISTS (
         SELECT 1 FROM sessions WHERE sessions."userId" = users.id AND sessions."createdAt" >= $3
       )`,
    [syncBefore, fullSyncBefore, Math.floor(Date.now() / 1000) - SESSION_MAX_AGE_SECONDS],
  );

  return rows.map(({ token, ...connection }) => ({ ...connection, token: decryptToken(token) }));
}

export async function setConnectionSynced(userId: string, full: boolean) {
  await query(
    `UPDATE connections SET "syncedAt" = now(),
       "fullSyncedAt" = CASE WHEN $2 THEN now() ELSE "fullSyncedAt" END
     WHERE connections."userId" = $1 AND connections.source = 'geovelo'`,
    [userId, full],
  );
}

export type TTraceType = 'daily' | 'commute' | 'leisure' | 'other';

export type TTraceInput = {
  externalId: string;
  title: string | null;
  type: TTraceType | null;
  startedAt: string | null;
  endedAt: string | null;
  distance: number | null;
  duration: number | null;
  elevationGain: number | null;
  cleanedVersion: number | null;
  geometry: GeoJSON.LineString | null;
};

export async function getStoredTraces(userId: string, externalIds: string[]) {
  const { rows } = await query<{
    externalId: string;
    cleanedVersion: number | null;
    type: TTraceType | null;
  }>(
    `SELECT traces."externalId", traces."cleanedVersion", traces.type
     FROM traces JOIN users ON users.id = traces."userId"
     WHERE users.id = $1 AND traces.source = 'geovelo'
       AND traces."externalId" = ANY($2::text[])`,
    [userId, externalIds],
  );

  return new Map(rows.map((row) => [row.externalId, row]));
}

// Upserts the trace and replaces its heatmap cells. The title is only set on creation
export async function saveTrace(userId: string, trace: TTraceInput, h3Indexes: string[]) {
  await transaction(async (client) => {
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO traces ("userId", source, "externalId", title, type, "startedAt", "endedAt",
         distance, duration, "elevationGain", "cleanedVersion", geometry)
       SELECT id, 'geovelo', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11 FROM users
       WHERE id = $1
       ON CONFLICT ("userId", source, "externalId") DO UPDATE SET
         type = EXCLUDED.type, "startedAt" = EXCLUDED."startedAt", "endedAt" = EXCLUDED."endedAt",
         distance = EXCLUDED.distance, duration = EXCLUDED.duration,
         "elevationGain" = EXCLUDED."elevationGain",
         "cleanedVersion" = EXCLUDED."cleanedVersion", geometry = EXCLUDED.geometry
       WHERE traces."pendingAt" IS NULL
       RETURNING id, "userId"`,
      [
        userId,
        trace.externalId,
        trace.title,
        trace.type,
        trace.startedAt,
        trace.endedAt,
        trace.distance,
        trace.duration,
        trace.elevationGain,
        trace.cleanedVersion,
        trace.geometry && JSON.stringify(trace.geometry),
      ],
    );
    const traceId = rows[0]?.id;
    if (traceId === undefined) return;

    await client.query('DELETE FROM user_h3_cells WHERE "traceId" = $1', [traceId]);
    await client.query(
      `INSERT INTO user_h3_cells ("userId", "h3Index", "traceId", "visitedAt")
       SELECT traces."userId", cells."h3Index", traces.id, traces."startedAt"
       FROM traces, unnest($2::text[]) AS cells("h3Index")
       WHERE traces.id = $1`,
      [traceId, h3Indexes],
    );
  });
}

export async function setTraceTypes(
  userId: string,
  traces: { externalId: string; type: TTraceType | null }[],
) {
  if (traces.length === 0) return;

  await query(
    `UPDATE traces SET type = updates.type
     FROM users, unnest($2::text[], $3::text[]) AS updates("externalId", type)
     WHERE users.id = $1 AND traces."userId" = users.id AND traces.source = 'geovelo'
       AND traces."externalId" = updates."externalId" AND traces."pendingAt" IS NULL`,
    [userId, traces.map(({ externalId }) => externalId), traces.map(({ type }) => type)],
  );
}

// Traces deleted on Geovelo, with their cells
export async function deleteTracesExcept(userId: string, externalIds: string[]) {
  await query(
    `DELETE FROM traces USING users
     WHERE users.id = $1 AND traces."userId" = users.id AND traces.source = 'geovelo'
       AND NOT traces."externalId" = ANY($2::text[])`,
    [userId, externalIds],
  );
}

export type TCommuteInput = {
  externalId: string;
  home: GeoJSON.Point;
  homeTitle: string | null;
  work: GeoJSON.Point;
  workTitle: string | null;
  homeToWorkDistance: number | null;
  workToHomeDistance: number | null;
  enabled: boolean;
};

// Replaces all the user's commutes: the missing ones are deleted with their occurrences
export async function saveCommutes(userId: string, commutes: TCommuteInput[]) {
  await transaction(async (client) => {
    await client.query(
      `DELETE FROM commutes USING users
       WHERE users.id = $1 AND commutes."userId" = users.id
         AND commutes.source = 'geovelo' AND NOT commutes."externalId" = ANY($2::text[])`,
      [userId, commutes.map(({ externalId }) => externalId)],
    );

    for (const commute of commutes)
      await client.query(
        `INSERT INTO commutes ("userId", source, "externalId", home, "homeTitle", work,
           "workTitle", "homeToWorkDistance", "workToHomeDistance", enabled)
         SELECT id, 'geovelo', $2, $3, $4, $5, $6, $7, $8, $9 FROM users WHERE id = $1
         ON CONFLICT ("userId", source, "externalId") DO UPDATE SET
           home = EXCLUDED.home, "homeTitle" = EXCLUDED."homeTitle", work = EXCLUDED.work,
           "workTitle" = EXCLUDED."workTitle",
           "homeToWorkDistance" = EXCLUDED."homeToWorkDistance",
           "workToHomeDistance" = EXCLUDED."workToHomeDistance", enabled = EXCLUDED.enabled`,
        [
          userId,
          commute.externalId,
          JSON.stringify(commute.home),
          commute.homeTitle,
          JSON.stringify(commute.work),
          commute.workTitle,
          commute.homeToWorkDistance,
          commute.workToHomeDistance,
          commute.enabled,
        ],
      );
  });
}

export type TCommuteOccurrenceInput = {
  externalId: string;
  date: string;
  direction: 'homeToWork' | 'workToHome';
  enabled: boolean;
  candidate: boolean;
  manual: boolean;
  traceExternalId: string | null;
};

// Replaces the commute's occurrences between the two days, both included
export async function saveCommuteOccurrences(
  userId: string,
  commuteExternalId: string,
  startDate: string,
  endDate: string,
  occurrences: TCommuteOccurrenceInput[],
) {
  const column = <K extends keyof TCommuteOccurrenceInput>(key: K) =>
    occurrences.map((occurrence) => occurrence[key]);

  await transaction(async (client) => {
    const { rows } = await client.query<{ id: number; userId: number }>(
      `SELECT commutes.id, commutes."userId" FROM commutes JOIN users ON users.id = commutes."userId"
       WHERE users.id = $1 AND commutes.source = 'geovelo' AND commutes."externalId" = $2`,
      [userId, commuteExternalId],
    );
    const commute = rows[0];
    if (!commute) return;

    await client.query(
      `DELETE FROM commute_occurrences
       WHERE "commuteId" = $1 AND date BETWEEN $2 AND $3 AND "pendingAt" IS NULL
         AND NOT (source = 'geovelo' AND "externalId" = ANY($4::text[]))`,
      [commute.id, startDate, endDate, column('externalId')],
    );
    // The trace is linked once synced: traces are synced before the occurrences
    await client.query(
      `INSERT INTO commute_occurrences ("commuteId", source, "externalId", date, direction,
         enabled, candidate, manual, "traceId")
       SELECT $1, 'geovelo', o."externalId", o.date, o.direction, o.enabled, o.candidate,
         o.manual, traces.id
       FROM unnest($3::text[], $4::date[], $5::text[], $6::boolean[], $7::boolean[],
         $8::boolean[], $9::text[])
         AS o("externalId", date, direction, enabled, candidate, manual, "traceExternalId")
       LEFT JOIN traces ON traces."userId" = $2 AND traces.source = 'geovelo'
         AND traces."externalId" = o."traceExternalId"
       ON CONFLICT ("commuteId", source, "externalId") DO UPDATE SET
         date = EXCLUDED.date, direction = EXCLUDED.direction, enabled = EXCLUDED.enabled,
         candidate = EXCLUDED.candidate, manual = EXCLUDED.manual, "traceId" = EXCLUDED."traceId"
       WHERE commute_occurrences."pendingAt" IS NULL`,
      [
        commute.id,
        commute.userId,
        column('externalId'),
        column('date'),
        column('direction'),
        column('enabled'),
        column('candidate'),
        column('manual'),
        column('traceExternalId'),
      ],
    );
  });
}

// Traces starting within [startDate, endDate), from every source
const TRACES_IN_PERIOD = `FROM traces JOIN users ON users.id = traces."userId"
  WHERE users.id = $1 AND traces."startedAt" >= $2 AND traces."startedAt" < $3
    AND traces."deletedAt" IS NULL`;

// Per local day: the app is only used in France
export async function getTracesStats(userId: string, startDate: Date, endDate: Date) {
  const { rows } = await query<{ unit: string; count: number; distance: number; duration: number }>(
    `SELECT to_char(traces."startedAt" AT TIME ZONE 'Europe/Paris', 'YYYY-MM-DD') AS unit,
       count(*)::int AS count, COALESCE(sum(traces.distance), 0)::float8 AS distance,
       COALESCE(sum(traces.duration), 0)::float8 AS duration
     ${TRACES_IN_PERIOD}
     GROUP BY unit ORDER BY unit`,
    [userId, startDate, endDate],
  );

  return rows;
}

export async function getTracesGeometries(userId: string, startDate: Date, endDate: Date) {
  const { rows } = await query<{ id: number; geometry: GeoJSON.LineString }>(
    `SELECT traces.id, traces.geometry ${TRACES_IN_PERIOD} AND traces.geometry IS NOT NULL`,
    [userId, startDate, endDate],
  );

  return rows;
}

export type TTraceRow = {
  id: number;
  title: string | null;
  type: TTraceType | null;
  startedAt: Date | null;
  endedAt: Date | null;
  distance: number | null;
  duration: number | null;
  geometry: GeoJSON.LineString | null;
};

const TRACE_COLUMNS = `traces.id, traces.title, traces.type, traces."startedAt", traces."endedAt",
  traces.distance, traces.duration, traces.geometry`;

// The traces of the period, latest first. 'other' also matches the traces without a type
export async function getTracesPage(
  userId: string,
  startDate: Date,
  endDate: Date,
  {
    title,
    type,
    limit,
    offset,
  }: { title: string; type: TTraceType | null; limit: number; offset: number },
) {
  const { rows } = await query<TTraceRow & { count: number }>(
    `SELECT ${TRACE_COLUMNS}, count(*) OVER ()::int AS count
     ${TRACES_IN_PERIOD}
       AND ($4 = '' OR traces.title ILIKE '%' || $4 || '%')
       AND ($5::text IS NULL OR traces.type = $5 OR ($5 = 'other' AND traces.type IS NULL))
     ORDER BY traces."startedAt" DESC, traces.id DESC
     LIMIT $6 OFFSET $7`,
    // LIKE wildcards typed by the user are searched as is
    [userId, startDate, endDate, title.replace(/[\\%_]/g, '\\$&'), type, limit, offset],
  );

  return { count: rows[0]?.count ?? 0, traces: rows.map(({ count: _, ...trace }) => trace) };
}

export async function updateTrace(
  userId: string,
  traceId: number,
  { title, type }: { title: string | null; type: TTraceType },
) {
  await query(
    `UPDATE traces SET title = $3, type = $4, "pendingAt" = now() FROM users
     WHERE users.id = $1 AND traces."userId" = users.id AND traces.id = $2`,
    [userId, traceId, title, type],
  );
}

// Hidden at once, with its heatmap cells. Removed once deleted on Geovelo
export async function deleteTrace(userId: string, traceId: number) {
  await query(
    `WITH deleted AS (
       UPDATE traces SET "deletedAt" = now(), "pendingAt" = now()
       WHERE "userId" = $1 AND id = $2 RETURNING id
     )
     DELETE FROM user_h3_cells WHERE "traceId" IN (SELECT id FROM deleted)`,
    [userId, traceId],
  );
}

export async function getPendingTraces(userId: string) {
  const { rows } = await query<{
    id: number;
    externalId: string;
    title: string | null;
    type: TTraceType | null;
    deleted: boolean;
    pendingAt: string;
  }>(
    `SELECT id, "externalId", title, type, "deletedAt" IS NOT NULL AS deleted,
       "pendingAt"::text
     FROM traces
     WHERE "userId" = $1 AND source = 'geovelo' AND "pendingAt" IS NOT NULL
     ORDER BY "pendingAt"`,
    [userId],
  );

  return rows;
}

// pendingAt as read, in full precision: a change made since keeps the row pending
// Sent to Geovelo: unless changed again since, the trace is synced as usual, or removed
export async function settlePendingTrace(traceId: number, pendingAt: string) {
  await query(
    `WITH removed AS (
       DELETE FROM traces WHERE id = $1 AND "pendingAt" = $2::timestamptz AND "deletedAt" IS NOT NULL
     )
     UPDATE traces SET "pendingAt" = NULL
     WHERE id = $1 AND "pendingAt" = $2::timestamptz AND "deletedAt" IS NULL`,
    [traceId, pendingAt],
  );
}

export async function getTrace(userId: string, traceId: number) {
  const { rows } = await query<TTraceRow & { source: string; externalId: string }>(
    `SELECT ${TRACE_COLUMNS}, traces.source, traces."externalId"
     FROM traces JOIN users ON users.id = traces."userId"
     WHERE users.id = $1 AND traces.id = $2 AND traces."deletedAt" IS NULL`,
    [userId, traceId],
  );

  return rows[0];
}

// The enabled commutes, in the shape of TCommuteToWork
export async function getCommutes(userId: string) {
  const { rows } = await query<TCommuteToWork>(
    `SELECT commutes.id,
       jsonb_build_object('type', 'Feature', 'geometry', commutes.home,
         'properties', jsonb_build_object('title', commutes."homeTitle")) AS home,
       jsonb_build_object('type', 'Feature', 'geometry', commutes.work,
         'properties', jsonb_build_object('title', commutes."workTitle")) AS work,
       commutes."homeToWorkDistance", commutes."workToHomeDistance"
     FROM commutes JOIN users ON users.id = commutes."userId"
     WHERE users.id = $1 AND commutes.enabled
     ORDER BY commutes.id`,
    [userId],
  );

  return rows;
}

const OCCURRENCE_COLUMNS = `commute_occurrences.id,
  commute_occurrences."commuteId" AS "commuteToWorkId",
  to_char(commute_occurrences.date, 'YYYY-MM-DD') AS date, commute_occurrences.direction,
  commute_occurrences.enabled, commute_occurrences.candidate, commute_occurrences.manual,
  CASE WHEN traces."deletedAt" IS NULL THEN traces.id END AS "userTraceId"`;

export type TCommuteOccurrenceRow = {
  id: number;
  commuteToWorkId: number;
  date: string;
  direction: 'homeToWork' | 'workToHome';
  enabled: boolean;
  candidate: boolean;
  manual: boolean;
  userTraceId: number | null;
};

// Occurrences of the enabled commutes on the local days within [startDate, endDate)
export async function getCommuteOccurrences(userId: string, startDate: Date, endDate: Date) {
  const { rows } = await query<TCommuteOccurrenceRow>(
    `SELECT ${OCCURRENCE_COLUMNS}
     FROM commute_occurrences
     JOIN commutes ON commutes.id = commute_occurrences."commuteId"
     JOIN users ON users.id = commutes."userId"
     LEFT JOIN traces ON traces.id = commute_occurrences."traceId"
     WHERE users.id = $1 AND commutes.enabled
       AND commute_occurrences.date >= ($2::timestamptz AT TIME ZONE 'Europe/Paris')::date
       AND commute_occurrences.date < ($3::timestamptz AT TIME ZONE 'Europe/Paris')::date
     ORDER BY commute_occurrences.date`,
    [userId, startDate, endDate],
  );

  return rows;
}

// Returns false when the occurrence is not found. Validating a suggestion with a trace
// confirms it
export async function setCommuteOccurrenceEnabled(
  userId: string,
  occurrenceId: number,
  enabled: boolean,
) {
  const { rows } = await query<{ externalId: string | null }>(
    `UPDATE commute_occurrences SET enabled = $3, "pendingAt" = now(),
       candidate = candidate AND NOT ($3 AND "traceId" IS NOT NULL)
     FROM commutes
     WHERE commutes.id = commute_occurrences."commuteId" AND commutes."userId" = $1
       AND commute_occurrences.id = $2
     RETURNING commute_occurrences."externalId"`,
    [userId, occurrenceId, enabled],
  );
  if (!rows[0]) return false;

  // Never sent to Geovelo: nothing to undo there
  if (!enabled && rows[0].externalId === null)
    await query('DELETE FROM commute_occurrences WHERE id = $1', [occurrenceId]);

  return true;
}

// A manual occurrence, sent to Geovelo later. Returns false when the commute is not found
export async function addCommuteOccurrence(
  userId: string,
  {
    commuteId,
    date,
    direction,
  }: { commuteId: number; date: string; direction: 'homeToWork' | 'workToHome' },
) {
  const { rowCount } = await query(
    `INSERT INTO commute_occurrences ("commuteId", source, date, direction, enabled, candidate,
       manual, "pendingAt")
     SELECT id, 'geovelo', $3, $4, true, false, true, now() FROM commutes
     WHERE "userId" = $1 AND id = $2`,
    [userId, commuteId, date, direction],
  );

  return rowCount === 1;
}

export async function getPendingCommuteOccurrences(userId: string) {
  const { rows } = await query<{
    id: number;
    externalId: string | null;
    commuteExternalId: string;
    traceExternalId: string | null;
    date: string;
    direction: 'homeToWork' | 'workToHome';
    enabled: boolean;
    manual: boolean;
    pendingAt: string;
  }>(
    `SELECT o.id, o."externalId", commutes."externalId" AS "commuteExternalId",
       traces."externalId" AS "traceExternalId", to_char(o.date, 'YYYY-MM-DD') AS date,
       o.direction, o.enabled, o.manual, o."pendingAt"::text
     FROM commute_occurrences AS o
     JOIN commutes ON commutes.id = o."commuteId"
     LEFT JOIN traces ON traces.id = o."traceId"
     WHERE commutes."userId" = $1 AND commutes.source = 'geovelo' AND o."pendingAt" IS NOT NULL
     ORDER BY o."pendingAt"`,
    [userId],
  );

  return rows;
}

// Sent to Geovelo: unless changed again since, the occurrence is synced as usual. A local
// one is removed: the sync brings it back with its Geovelo id
export async function settlePendingCommuteOccurrence(occurrenceId: number, pendingAt: string) {
  await query(
    `WITH removed AS (
       DELETE FROM commute_occurrences
       WHERE id = $1 AND "pendingAt" = $2::timestamptz AND "externalId" IS NULL
     )
     UPDATE commute_occurrences SET "pendingAt" = NULL
     WHERE id = $1 AND "pendingAt" = $2::timestamptz AND "externalId" IS NOT NULL`,
    [occurrenceId, pendingAt],
  );
}

export async function getH3Cells(userId: string, startDate?: Date, endDate?: Date) {
  const { rows } = await query<{ h3Index: string }>(
    `SELECT DISTINCT cells."h3Index"
     FROM user_h3_cells AS cells JOIN users ON users.id = cells."userId"
     WHERE users.id = $1
       AND ($2::timestamptz IS NULL OR cells."visitedAt" >= $2)
       AND ($3::timestamptz IS NULL OR cells."visitedAt" < $3)`,
    [userId, startDate ?? null, endDate ?? null],
  );

  return rows.map(({ h3Index }) => h3Index);
}

// Cells whose first visit ever is within [startDate, endDate)
export async function getNewH3Cells(userId: string, startDate: Date, endDate: Date) {
  const { rows } = await query<{ h3Index: string }>(
    `SELECT "h3Index" FROM (
       SELECT cells."h3Index", MIN(cells."visitedAt") AS "firstVisitedAt"
       FROM user_h3_cells AS cells JOIN users ON users.id = cells."userId"
       WHERE users.id = $1
       GROUP BY cells."h3Index"
     ) AS first_visits
     WHERE "firstVisitedAt" >= $2 AND "firstVisitedAt" < $3`,
    [userId, startDate, endDate],
  );

  return rows.map(({ h3Index }) => h3Index);
}

// Strings and numbers rather than the Date and string types pg returns for DATE and NUMERIC
const FMD_CONFIG_COLUMNS = `fmd_configs.id, fmd_configs.type, fmd_configs.amount::float8 AS amount,
  fmd_configs."annualCap"::float8 AS "annualCap",
  to_char(fmd_configs."startDate", 'YYYY-MM-DD') AS "startDate",
  to_char(fmd_configs."endDate", 'YYYY-MM-DD') AS "endDate",
  fmd_configs.weekdays::int[] AS weekdays`;

// Parameters: $1 userId, $2 to $7 the config, $8 the config being updated
const fmdConfigParams = (userId: string, config: TFmdConfigInput, configId: number | null) => [
  userId,
  config.type,
  config.amount,
  config.annualCap,
  config.startDate,
  config.endDate,
  config.weekdays,
  configId,
];

// Another config of the same user whose period overlaps [$5, $6], both days included
const FMD_CONFIG_OVERLAP = `EXISTS (
  SELECT 1 FROM fmd_configs AS other
  WHERE other."userId" = users.id AND other.id IS DISTINCT FROM $8::int
    AND daterange(other."startDate", other."endDate", '[]') && daterange($5::date, $6::date, '[]')
)`;

export async function getFmdConfigs(userId: string) {
  const { rows } = await query<TFmdConfig>(
    `SELECT ${FMD_CONFIG_COLUMNS} FROM fmd_configs JOIN users ON users.id = fmd_configs."userId"
     WHERE users.id = $1 ORDER BY fmd_configs."startDate" DESC`,
    [userId],
  );

  return rows;
}

// Returns undefined when the period overlaps another config
export async function addFmdConfig(userId: string, config: TFmdConfigInput) {
  const { rows } = await query<TFmdConfig>(
    `INSERT INTO fmd_configs ("userId", type, amount, "annualCap", "startDate", "endDate", weekdays)
     SELECT users.id, $2, $3, $4, $5, $6, $7 FROM users
     WHERE users.id = $1 AND NOT ${FMD_CONFIG_OVERLAP}
     RETURNING ${FMD_CONFIG_COLUMNS}`,
    fmdConfigParams(userId, config, null),
  );

  return rows[0];
}

// Returns undefined when the config is not found or its new period overlaps another config
export async function updateFmdConfig(userId: string, configId: number, config: TFmdConfigInput) {
  const { rows } = await query<TFmdConfig>(
    `UPDATE fmd_configs SET type = $2, amount = $3, "annualCap" = $4, "startDate" = $5,
       "endDate" = $6, weekdays = $7
     FROM users
     WHERE fmd_configs.id = $8 AND users.id = fmd_configs."userId" AND users.id = $1
       AND NOT ${FMD_CONFIG_OVERLAP}
     RETURNING ${FMD_CONFIG_COLUMNS}`,
    fmdConfigParams(userId, config, configId),
  );

  return rows[0];
}

export async function deleteFmdConfig(userId: string, configId: number) {
  await query(
    `DELETE FROM fmd_configs USING users
     WHERE fmd_configs.id = $2 AND users.id = fmd_configs."userId" AND users.id = $1`,
    [userId, configId],
  );
}
