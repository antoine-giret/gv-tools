import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';

import type { TCommuteToWork, TCommuteToWorkOccurence } from '@repo/models';
import { Pool, type PoolClient } from 'pg';

import type { TBike, TBikeInput } from './bikes';
import type { TAddressInput, TCommuteSave } from './commutes';
import type { TActivityKind, TInteractions } from './feed';
import type { TFmdConfig, TFmdConfigInput } from './fmd';
import type { TFollowStatus } from './follows';
import { hideTraceEnds, isNear, matchCommute, type TCommuteMatch } from './geometry';
import type { TMaintenance, TMaintenanceInput } from './maintenances';
import { decryptToken, encryptToken } from './token-crypto';
import type { TTracePhoto } from './trace-photos';
import type { TTracePoint } from './trace-points';
import type { TStage, TStageInput, TTrip, TTripInput } from './trips';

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
  // Commutes are only imported from Geovelo once, then detected here
  `CREATE TABLE addresses (
     id SERIAL PRIMARY KEY,
     "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     type TEXT NOT NULL CHECK (type IN ('home', 'work')),
     title TEXT,
     point JSONB NOT NULL
   );
   CREATE INDEX addresses_user ON addresses ("userId");
   INSERT INTO addresses ("userId", type, title, point)
     SELECT "userId", 'home', "homeTitle", home FROM commutes
     UNION SELECT "userId", 'work', "workTitle", work FROM commutes;
   ALTER TABLE commutes ADD COLUMN "homeAddressId" INTEGER REFERENCES addresses(id),
     ADD COLUMN "workAddressId" INTEGER REFERENCES addresses(id);
   UPDATE commutes SET "homeAddressId" = home.id, "workAddressId" = work.id
     FROM addresses AS home, addresses AS work
     WHERE home."userId" = commutes."userId" AND home.type = 'home'
       AND home.point = commutes.home AND home.title IS NOT DISTINCT FROM commutes."homeTitle"
       AND work."userId" = commutes."userId" AND work.type = 'work'
       AND work.point = commutes.work AND work.title IS NOT DISTINCT FROM commutes."workTitle";
   ALTER TABLE commutes ALTER COLUMN "homeAddressId" SET NOT NULL,
     ALTER COLUMN "workAddressId" SET NOT NULL, DROP COLUMN "externalId", DROP COLUMN home,
     DROP COLUMN "homeTitle", DROP COLUMN work, DROP COLUMN "workTitle";

   -- An occurrence without a trace was added manually
   ALTER TABLE commute_occurrences ADD COLUMN status TEXT
     CHECK (status IN ('validated', 'potential', 'refused'));
   UPDATE commute_occurrences SET status = CASE WHEN NOT enabled THEN 'refused'
     WHEN candidate THEN 'potential' ELSE 'validated' END;
   DELETE FROM commute_occurrences WHERE id IN (
     SELECT id FROM (
       SELECT id, row_number() OVER (
         PARTITION BY "commuteId", "traceId", direction
         ORDER BY array_position(ARRAY['validated', 'refused', 'potential'], status), id
       ) AS rank
       FROM commute_occurrences WHERE "traceId" IS NOT NULL
     ) AS ranked WHERE rank > 1
   );
   ALTER TABLE commute_occurrences ALTER COLUMN status SET NOT NULL, DROP COLUMN source,
     DROP COLUMN "externalId", DROP COLUMN enabled, DROP COLUMN candidate, DROP COLUMN manual,
     DROP COLUMN "pendingAt", ADD UNIQUE ("commuteId", "traceId", direction);
   CREATE INDEX commute_occurrences_trace ON commute_occurrences ("traceId");

   -- The past traces are only checked when they have no occurrence yet
   ALTER TABLE traces ADD COLUMN "commutesDetected" BOOLEAN NOT NULL DEFAULT false;
   UPDATE traces SET "commutesDetected" = true
     WHERE id IN (SELECT "traceId" FROM commute_occurrences);
   ALTER TABLE users ADD COLUMN "commutesImportedAt" TIMESTAMPTZ;
   UPDATE users SET "commutesImportedAt" = now()
     WHERE id IN (SELECT "userId" FROM commutes);`,
  // First and last day of a commute, null when unbounded. An ended one is archived
  `ALTER TABLE commutes ADD COLUMN "startDate" DATE, ADD COLUMN "endDate" DATE,
     ADD CHECK ("startDate" <= "endDate");`,
  // The dates and figures of a stage are only typed when it has no trace. A trace belongs to
  // one stage at most
  `CREATE TABLE trips (
     id SERIAL PRIMARY KEY,
     "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     title TEXT NOT NULL,
     color TEXT NOT NULL,
     description TEXT NOT NULL
   );
   CREATE INDEX trips_user ON trips ("userId");
   CREATE TABLE trip_stages (
     id SERIAL PRIMARY KEY,
     "tripId" INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
     position INTEGER NOT NULL,
     departure TEXT NOT NULL,
     arrival TEXT NOT NULL,
     description TEXT NOT NULL,
     "startDate" DATE,
     "endDate" DATE,
     distance DOUBLE PRECISION,
     CHECK ("startDate" <= "endDate")
   );
   CREATE INDEX trip_stages_trip ON trip_stages ("tripId");
   CREATE TABLE trip_stage_traces (
     "traceId" INTEGER PRIMARY KEY REFERENCES traces(id) ON DELETE CASCADE,
     "stageId" INTEGER NOT NULL REFERENCES trip_stages(id) ON DELETE CASCADE,
     position INTEGER NOT NULL
   );
   CREATE INDEX trip_stage_traces_stage ON trip_stage_traces ("stageId");`,
  // The segments of an imported trace as received, to compute everything again if needed
  `ALTER TABLE traces ADD COLUMN points JSONB;`,
  `ALTER TABLE traces DROP CONSTRAINT traces_type_check;
   ALTER TABLE traces ADD CONSTRAINT traces_type_check
     CHECK (type IN ('daily', 'commute', 'leisure', 'sport', 'other'));`,
  // Without a name, a bike goes by its brand and model
  `CREATE TABLE bikes (
     id SERIAL PRIMARY KEY,
     "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     name TEXT,
     brand TEXT,
     model TEXT,
     CHECK (name IS NOT NULL OR (brand IS NOT NULL AND model IS NOT NULL))
   );
   CREATE INDEX bikes_user ON bikes ("userId");
   ALTER TABLE users ADD COLUMN "defaultBikeId" INTEGER REFERENCES bikes(id) ON DELETE SET NULL;
   ALTER TABLE traces ADD COLUMN "bikeId" INTEGER REFERENCES bikes(id) ON DELETE SET NULL;
   CREATE INDEX traces_bike ON traces ("bikeId");`,
  // The distance typed by the user, in meters, which covers the rides started until then
  `ALTER TABLE bikes ADD COLUMN odometer DOUBLE PRECISION CHECK (odometer >= 0),
     ADD COLUMN "odometerAt" TIMESTAMPTZ,
     ADD CHECK ((odometer IS NULL) = ("odometerAt" IS NULL));`,
  `ALTER TABLE bikes ADD COLUMN photo BYTEA, ADD COLUMN "photoType" TEXT,
     ADD COLUMN "photoVersion" INTEGER NOT NULL DEFAULT 0;
   CREATE TABLE bike_maintenances (
     id SERIAL PRIMARY KEY,
     "bikeId" INTEGER NOT NULL REFERENCES bikes(id) ON DELETE CASCADE,
     type TEXT NOT NULL,
     date DATE NOT NULL,
     distance DOUBLE PRECISION CHECK (distance >= 0),
     note TEXT NOT NULL
   );
   CREATE INDEX bike_maintenances_bike ON bike_maintenances ("bikeId");`,
  // The images move to the object storage. The BYTEA columns are dropped once all are copied
  `ALTER TABLE users ADD COLUMN "avatarKey" TEXT;
   ALTER TABLE bikes ADD COLUMN "photoKey" TEXT;`,
  // All copied
  `ALTER TABLE users DROP COLUMN avatar;
   ALTER TABLE bikes DROP COLUMN photo;`,
  // Without a trace, deleted by any means, a photo waits for its files to be deleted
  `CREATE TABLE trace_photos (
     id SERIAL PRIMARY KEY,
     "traceId" INTEGER REFERENCES traces(id) ON DELETE SET NULL,
     key TEXT NOT NULL,
     type TEXT NOT NULL,
     "thumbnailKey" TEXT NOT NULL,
     "thumbnailType" TEXT NOT NULL
   );
   CREATE INDEX trace_photos_trace ON trace_photos ("traceId");`,
  // Unknown for the photos added before: their EXIF data was not kept
  `ALTER TABLE trace_photos ADD COLUMN "takenAt" TIMESTAMPTZ;`,
  // Longitude and latitude, null when unknown
  `ALTER TABLE trace_photos ADD COLUMN position JSONB;`,
  // "createdAt" becomes the one of the Geovelo account once linked, which the sync needs. The
  // sign-ups lost that way are given the day this project started
  `ALTER TABLE users ADD COLUMN "publicId" UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
     ADD COLUMN "isPublic" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN city TEXT,
     ADD COLUMN "signedUpAt" TIMESTAMPTZ NOT NULL DEFAULT now();
   UPDATE users SET "signedUpAt" = CASE WHEN "geoveloId" IS NULL AND "createdAt" IS NOT NULL
     THEN "createdAt"::timestamptz ELSE '2026-01-05T10:39:37Z' END;
   ALTER TABLE traces ADD COLUMN "publicId" UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
     ADD COLUMN "isPublic" BOOLEAN NOT NULL DEFAULT false;
   ALTER TABLE trips ADD COLUMN "publicId" UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
     ADD COLUMN "isPublic" BOOLEAN NOT NULL DEFAULT false;`,
  // Shown with its trace or trip, unless hidden one by one
  `ALTER TABLE trace_photos ADD COLUMN "publicId" UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
     ADD COLUMN "isHidden" BOOLEAN NOT NULL DEFAULT false;`,
  // An email signs in: it belongs to one user. A code is found by the token of the browser that
  // asked for it, and its username is only set by a sign-up
  `CREATE UNIQUE INDEX users_email ON users (lower(email));
   CREATE TABLE sign_in_codes (
     "tokenHash" TEXT PRIMARY KEY,
     "codeHash" TEXT,
     email TEXT NOT NULL,
     "ipHash" TEXT NOT NULL,
     username TEXT,
     attempts INTEGER NOT NULL DEFAULT 0,
     "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
   );`,
  // The row stays once the follow is over: it tells that the request was already emailed. A refused
  // request still looks pending to the follower, whatever they do, but the followed user never sees it
  `CREATE TABLE follows (
     "followerId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     "followedId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('none', 'pending', 'accepted')),
     "isRefused" BOOLEAN NOT NULL DEFAULT false,
     "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY ("followerId", "followedId"),
     CHECK ("followerId" <> "followedId")
   );
   CREATE INDEX follows_followed ON follows ("followedId");
   ALTER TABLE users ADD COLUMN "communityEmails" BOOLEAN NOT NULL DEFAULT true;`,
  // Of an activity: either a trace or a trip. "commentsEmailedAt" is when its author was last told
  `CREATE TABLE reactions (
     "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     "traceId" INTEGER REFERENCES traces(id) ON DELETE CASCADE,
     "tripId" INTEGER REFERENCES trips(id) ON DELETE CASCADE,
     "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
     CHECK (num_nonnulls("traceId", "tripId") = 1),
     UNIQUE ("traceId", "userId"),
     UNIQUE ("tripId", "userId")
   );
   CREATE INDEX reactions_user ON reactions ("userId");
   CREATE TABLE comments (
     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     "traceId" INTEGER REFERENCES traces(id) ON DELETE CASCADE,
     "tripId" INTEGER REFERENCES trips(id) ON DELETE CASCADE,
     text TEXT NOT NULL,
     "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
     CHECK (num_nonnulls("traceId", "tripId") = 1)
   );
   CREATE INDEX comments_trace ON comments ("traceId");
   CREATE INDEX comments_trip ON comments ("tripId");
   CREATE INDEX comments_user ON comments ("userId", "createdAt");
   ALTER TABLE traces ADD COLUMN "commentsEmailedAt" TIMESTAMPTZ;
   ALTER TABLE trips ADD COLUMN "commentsEmailedAt" TIMESTAMPTZ;`,
  // The searches of other users made on the last day there was one
  `ALTER TABLE users ADD COLUMN "searchedOn" DATE,
     ADD COLUMN "searchesCount" INTEGER NOT NULL DEFAULT 0;
   CREATE INDEX users_username ON users (lower(username));`,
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
  firstTraceAt: Date | null;
  geoveloLinked: boolean;
  city: string | null;
  isPublic: boolean;
  publicId: string;
  communityEmails: boolean;
};

const USER_COLUMNS = `users.id::text, users."geoveloId", users."googleId", users.email,
  users.username, users."avatarKey" IS NOT NULL AS "hasAvatar",
  users."avatarVersion", users."createdAt", users.city, users."isPublic", users."publicId",
  users."communityEmails",
  (SELECT MIN("startedAt") FROM traces
   WHERE traces."userId" = users.id AND traces."deletedAt" IS NULL) AS "firstTraceAt",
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

export async function findUserByEmail(email: string) {
  const { rows } = await query<TUserRow>(
    `SELECT ${USER_COLUMNS} FROM users WHERE lower(email) = lower($1)`,
    [email],
  );

  return rows[0];
}

export type TImage = { data: Buffer; type: string };
// Its key in the object storage
export type TStoredImage = { key: string; type: string };

// The profile is only set here: neither later sign-ins nor linked providers change it
export async function createUser(
  username: string | null,
  avatar: TStoredImage | null,
  email: string | null = null,
) {
  const { rows } = await query<{ id: string }>(
    `INSERT INTO users ("createdAt", username, "avatarKey", "avatarType", email)
     VALUES ($1, $2, $3, $4, $5) RETURNING id::text`,
    [new Date().toISOString(), username, avatar?.key ?? null, avatar?.type ?? null, email],
  );

  return (rows[0] as { id: string }).id;
}

export async function linkGeovelo(
  userId: string,
  account: { geoveloId: string; createdAt: string | null },
) {
  await query(
    `UPDATE users SET "geoveloId" = $2, "createdAt" = COALESCE($3, "createdAt") WHERE id = $1`,
    [userId, account.geoveloId, account.createdAt],
  );
}

// The email is left out when it already signs another user in
export async function linkGoogle(
  userId: string,
  account: { googleId: string; email: string | null },
) {
  await query(
    `UPDATE users SET "googleId" = $2, email = COALESCE(email, (
       SELECT $3::text WHERE NOT EXISTS (SELECT 1 FROM users WHERE lower(email) = lower($3))
     )) WHERE id = $1`,
    [userId, account.googleId, account.email],
  );
}

export async function updateProfile(
  userId: string,
  {
    city,
    communityEmails,
    isPublic,
    username,
  }: { city: string | null; communityEmails: boolean; isPublic: boolean; username: string },
) {
  await query(
    `UPDATE users SET username = $2, city = $3, "isPublic" = $4, "communityEmails" = $5
     WHERE id = $1`,
    [userId, username, city, isPublic, communityEmails],
  );
}

// The version changes the avatar URL, so browsers can cache each one for good. Returns the key of
// the previous avatar, whose file must be deleted
export async function setAvatar(userId: string, avatar: TStoredImage | null) {
  const { rows } = await query<{ previousKey: string | null }>(
    `WITH previous AS (SELECT id, "avatarKey" FROM users WHERE id = $1 FOR UPDATE)
     UPDATE users SET "avatarKey" = $2, "avatarType" = $3,
       "avatarVersion" = "avatarVersion" + 1, "profilePicture" = NULL
     FROM previous WHERE users.id = previous.id
     RETURNING previous."avatarKey" AS "previousKey"`,
    [userId, avatar?.key ?? null, avatar?.type ?? null],
  );

  return rows[0];
}

export async function getAvatar(userId: string) {
  const { rows } = await query<TStoredImage>(
    `SELECT "avatarKey" AS key, "avatarType" AS type
     FROM users WHERE id = $1 AND "avatarKey" IS NOT NULL`,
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
  avatar: TStoredImage | null,
) {
  const { rows } = await query<{ previousKey: string | null }>(
    `WITH previous AS (
       SELECT id, "avatarKey" FROM users WHERE id = $1 AND "profilePicture" = $2 FOR UPDATE
     )
     UPDATE users SET "avatarKey" = $3, "avatarType" = $4,
       "avatarVersion" = "avatarVersion" + 1, "profilePicture" = NULL
     FROM previous WHERE users.id = previous.id
     RETURNING previous."avatarKey" AS "previousKey"`,
    [userId, profilePicture, avatar?.key ?? null, avatar?.type ?? null],
  );

  return rows[0];
}

// Moves what a user without Geovelo data has (its FMD configs, commutes, trips, imported traces
// and Google sign-in) to another user, then deletes it. The email given stays, else the one of the
// other user. Returns the key of the avatar of the deleted user, whose file must be deleted
export async function mergeUserInto(fromId: string, intoId: string, email: string | null = null) {
  return transaction(async (client) => {
    await lockCommutes(client, intoId);
    // Deleted with the user otherwise: moved first
    await client.query('UPDATE fmd_configs SET "userId" = $2 WHERE "userId" = $1', [
      fromId,
      intoId,
    ]);
    await client.query('UPDATE trips SET "userId" = $2 WHERE "userId" = $1', [fromId, intoId]);
    await client.query('UPDATE bikes SET "userId" = $2 WHERE "userId" = $1', [fromId, intoId]);
    await client.query(
      'UPDATE traces SET "userId" = $2, "commutesDetected" = false WHERE "userId" = $1',
      [fromId, intoId],
    );
    await client.query('UPDATE user_h3_cells SET "userId" = $2 WHERE "userId" = $1', [
      fromId,
      intoId,
    ]);
    await client.query('UPDATE addresses SET "userId" = $2 WHERE "userId" = $1', [fromId, intoId]);
    const { rows: commutes } = await client.query<{ startDate: string | null }>(
      `UPDATE commutes SET "userId" = $2 WHERE "userId" = $1
       RETURNING to_char("startDate", 'YYYY-MM-DD') AS "startDate"`,
      [fromId, intoId],
    );
    for (const { startDate } of commutes) await recheckTraces(client, intoId, startDate);
    await detect(client, intoId);
    // Unless both users have one with the same person: the one of the user who stays is kept
    for (const [own, other] of [
      ['"followerId"', '"followedId"'],
      ['"followedId"', '"followerId"'],
    ])
      await client.query(
        `UPDATE follows SET ${own} = $2 WHERE ${own} = $1 AND ${other} <> $2 AND NOT EXISTS (
           SELECT FROM follows AS kept WHERE kept.${own} = $2 AND kept.${other} = follows.${other}
         )`,
        [fromId, intoId],
      );
    await client.query('UPDATE comments SET "userId" = $2 WHERE "userId" = $1', [fromId, intoId]);
    // Those left are deleted with the user: the other one already reacted there
    await client.query(
      `UPDATE reactions SET "userId" = $2 WHERE "userId" = $1 AND NOT EXISTS (
         SELECT FROM reactions AS kept WHERE kept."userId" = $2
           AND (kept."traceId" = reactions."traceId" OR kept."tripId" = reactions."tripId")
       )`,
      [fromId, intoId],
    );
    const { rows } = await client.query<{
      communityEmails: boolean;
      googleId: string | null;
      email: string | null;
      defaultBikeId: number | null;
      avatarKey: string | null;
      city: string | null;
      signedUpAt: Date | null;
    }>(
      `DELETE FROM users WHERE id = $1
       RETURNING "googleId", email, "defaultBikeId", "avatarKey", city, "signedUpAt",
         "communityEmails"`,
      [fromId],
    );
    await client.query(
      `UPDATE users SET "googleId" = COALESCE("googleId", $2), email = COALESCE($7, email, $3),
         "defaultBikeId" = COALESCE("defaultBikeId", $4), city = COALESCE(city, $5),
         "signedUpAt" = LEAST("signedUpAt", $6), "communityEmails" = "communityEmails" AND $8
       WHERE id = $1`,
      [
        intoId,
        rows[0]?.googleId ?? null,
        rows[0]?.email ?? null,
        rows[0]?.defaultBikeId ?? null,
        rows[0]?.city ?? null,
        rows[0]?.signedUpAt ?? null,
        email,
        rows[0]?.communityEmails ?? true,
      ],
    );

    return rows[0]?.avatarKey ?? null;
  });
}

// Before another Geovelo account is linked: the data of the previous one is deleted, or
// kept as an archive that is never synced again
export async function releaseGeoveloData(userId: string, keep: boolean) {
  await transaction(async (client) => {
    const { rows } = await client.query<{ geoveloId: string | null }>(
      `UPDATE users SET "tracesSyncedAt" = NULL, "commutesImportedAt" = NULL
       WHERE id = $1 RETURNING "geoveloId"`,
      [userId],
    );
    const archive = `geovelo:${rows[0]?.geoveloId}`;

    if (!keep) {
      await client.query(
        `WITH removed AS (
           DELETE FROM traces WHERE "userId" = $1 AND source = 'geovelo' RETURNING *
         ) ${subtractFromBikes(`SELECT * FROM removed WHERE "deletedAt" IS NULL`)}`,
        [userId],
      );
      await client.query(`DELETE FROM commutes WHERE "userId" = $1 AND source = 'geovelo'`, [
        userId,
      ]);
      await deleteUnusedAddresses(client, userId);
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

const CODE_MAX_ATTEMPTS = 5;
const CODES_PER_EMAIL = 5;
const CODES_PER_IP = 20;

// Unlike a hash of the code alone, it cannot be reversed by trying the million codes
const hashCode = (token: string, code: string) => hashToken(`${token}:${code}`);

// A code to send, and the token kept by the browser that asked for it. It cancels the previous
// codes of the email. Null when too many were asked for: the rows of the last hour are counted.
// The username is the one of a sign-up
export async function createSignInCode(email: string, ip: string, username: string | null) {
  const token = randomBytes(32).toString('hex');
  const code = randomInt(1_000_000).toString().padStart(6, '0');

  return transaction(async (client) => {
    // One request at a time, or simultaneous ones would not count each other
    await client.query('LOCK TABLE sign_in_codes IN SHARE ROW EXCLUSIVE MODE');
    await client.query(`DELETE FROM sign_in_codes WHERE "createdAt" < now() - interval '1 hour'`);
    // A sign-up can follow at once a sign-in refused for want of an account
    const { rows } = await client.query<{ limited: boolean }>(
      `SELECT count(*) FILTER (WHERE email = $1) >= $4
         OR count(*) FILTER (WHERE "ipHash" = $2) >= $5
         OR count(*) FILTER (WHERE email = $1 AND (username IS NULL) = ($3::text IS NULL)
              AND "createdAt" > now() - interval '1 minute') > 0 AS limited
       FROM sign_in_codes`,
      [email, hashToken(ip), username, CODES_PER_EMAIL, CODES_PER_IP],
    );
    if (rows[0]?.limited) return null;

    await client.query('UPDATE sign_in_codes SET "codeHash" = NULL WHERE email = $1', [email]);
    await client.query(
      `INSERT INTO sign_in_codes ("tokenHash", "codeHash", email, "ipHash", username)
       VALUES ($1, $2, $3, $4, $5)`,
      [hashToken(token), hashCode(token, code), email, hashToken(ip), username],
    );

    return { code, token };
  });
}

// When its email could not be sent: another one can be asked for at once
export async function deleteSignInCode(token: string) {
  await query('DELETE FROM sign_in_codes WHERE "tokenHash" = $1', [hashToken(token)]);
}

// Counts the attempt and uses up a right code in one go, so that it only works once
export async function takeSignInCode(token: string, code: string) {
  const { rows } = await query<{
    attempts: number;
    email: string;
    matched: boolean;
    username: string | null;
  }>(
    `UPDATE sign_in_codes SET attempts = attempts + 1, "codeHash" = NULLIF("codeHash", $2)
     WHERE "tokenHash" = $1 AND "codeHash" IS NOT NULL AND attempts < $3
       AND "createdAt" > now() - interval '10 minutes'
     RETURNING email, username, attempts, "codeHash" IS NULL AS matched`,
    [hashToken(token), hashCode(token, code), CODE_MAX_ATTEMPTS],
  );
  const row = rows[0];
  if (row?.matched) return { email: row.email, username: row.username };

  return { error: row && row.attempts < CODE_MAX_ATTEMPTS ? 'wrong' : 'expired' } as const;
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

export type TTraceType = 'daily' | 'commute' | 'leisure' | 'sport' | 'other';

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

// Geovelo has no sport type and stores it as leisure: reading it back keeps the sport
const syncedType = (type: string) =>
  `CASE WHEN traces.type = 'sport' AND ${type} = 'leisure' THEN 'sport' ELSE ${type} END`;

// Upserts the trace and replaces its heatmap cells. The title and the bike are only set on
// creation. The history has no bike: the commutes are imported at the end of the first sync
export async function saveTrace(userId: string, trace: TTraceInput, h3Indexes: string[]) {
  await transaction(async (client) => {
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO traces ("userId", source, "externalId", title, type, "startedAt", "endedAt",
         distance, duration, "elevationGain", "cleanedVersion", geometry, "bikeId")
       SELECT id, 'geovelo', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
         CASE WHEN "commutesImportedAt" IS NOT NULL THEN "defaultBikeId" END
       FROM users
       WHERE id = $1
       ON CONFLICT ("userId", source, "externalId") DO UPDATE SET
         type = ${syncedType('EXCLUDED.type')},
         "startedAt" = EXCLUDED."startedAt", "endedAt" = EXCLUDED."endedAt",
         distance = EXCLUDED.distance, duration = EXCLUDED.duration,
         "elevationGain" = EXCLUDED."elevationGain",
         "cleanedVersion" = EXCLUDED."cleanedVersion", geometry = EXCLUDED.geometry,
         "commutesDetected" = false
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
    await saveCells(client, traceId, h3Indexes);
  });
}

async function saveCells(client: PoolClient, traceId: number, h3Indexes: string[]) {
  await client.query(
    `INSERT INTO user_h3_cells ("userId", "h3Index", "traceId", "visitedAt")
     SELECT traces."userId", cells."h3Index", traces.id, traces."startedAt"
     FROM traces, unnest($2::text[]) AS cells("h3Index")
     WHERE traces.id = $1`,
    [traceId, h3Indexes],
  );
}

export type TImportedTrace = {
  source: 'app' | 'gpx';
  title: string | null;
  type: TTraceType;
  startedAt: string;
  endedAt: string;
  distance: number;
  duration: number;
  geometry: GeoJSON.LineString;
  points: TTracePoint[][];
  bikeId: number | null;
  isPublic: boolean;
};

// Whether a trace adds up to the distance typed for its bike, rather than being covered by it
const IS_AFTER_ODOMETER = `(bikes."odometerAt" IS NULL OR traces."startedAt" > bikes."odometerAt")`;

// The typed distance of a bike also loses the traces it covers once they are deleted.
// Not counted twice: the traces already hidden ("deletedAt") must be left out
const subtractFromBikes = (deletedTraces: string) =>
  `UPDATE bikes SET odometer = GREATEST(odometer - covered.distance, 0)
   FROM (
     SELECT bikes.id, COALESCE(SUM(traces.distance), 0) AS distance
     FROM (${deletedTraces}) AS traces JOIN bikes ON bikes.id = traces."bikeId"
     WHERE ${IS_AFTER_ODOMETER} IS NOT TRUE
     GROUP BY bikes.id
   ) AS covered
   WHERE bikes.id = covered.id`;

// None when the bike was deleted meanwhile, or belongs to someone else
const ownBike = (userId: string, bikeId: string) =>
  `(SELECT id FROM bikes WHERE "userId" = ${userId} AND id = ${bikeId})`;

// Unless a trace, from any source, already covers more than half of the shorter of the two:
// its id is returned instead
export async function importTrace(userId: string, trace: TImportedTrace, h3Indexes: string[]) {
  return transaction(async (client) => {
    // Also makes the imports of a user wait for each other: the same trace may be sent twice
    await lockCommutes(client, userId);
    const { rows: duplicates } = await client.query<{ id: number }>(
      `SELECT id FROM (
         SELECT id, "startedAt" AS start,
           COALESCE("endedAt", "startedAt" + duration * interval '1 second') AS "end"
         FROM traces WHERE "userId" = $1 AND "deletedAt" IS NULL
       ) AS stored
       WHERE start < $3 AND "end" > $2
         AND (LEAST("end", $3) - GREATEST(start, $2)) * 2
           > LEAST("end" - start, $3::timestamptz - $2::timestamptz)
       ORDER BY LEAST("end", $3) - GREATEST(start, $2) DESC LIMIT 1`,
      [userId, trace.startedAt, trace.endedAt],
    );
    if (duplicates[0]) return { id: duplicates[0].id, created: false };

    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO traces ("userId", source, "externalId", title, type, "startedAt", "endedAt",
         distance, duration, geometry, points, "bikeId", "isPublic")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, ${ownBike('$1', '$12')}, $13)
       RETURNING id`,
      [
        userId,
        trace.source,
        randomUUID(),
        trace.title,
        trace.type,
        trace.startedAt,
        trace.endedAt,
        trace.distance,
        trace.duration,
        JSON.stringify(trace.geometry),
        JSON.stringify(trace.points),
        trace.bikeId,
        trace.isPublic,
      ],
    );
    const { id } = rows[0] as { id: number };
    await saveCells(client, id, h3Indexes);
    await detect(client, userId);

    return { id, created: true };
  });
}

export async function setTraceTypes(
  userId: string,
  traces: { externalId: string; type: TTraceType | null }[],
) {
  if (traces.length === 0) return;

  await query(
    `UPDATE traces SET type = ${syncedType('updates.type')}
     FROM users, unnest($2::text[], $3::text[]) AS updates("externalId", type)
     WHERE users.id = $1 AND traces."userId" = users.id AND traces.source = 'geovelo'
       AND traces."externalId" = updates."externalId" AND traces."pendingAt" IS NULL`,
    [userId, traces.map(({ externalId }) => externalId), traces.map(({ type }) => type)],
  );
}

// Traces deleted on Geovelo, with their cells
export async function deleteTracesExcept(userId: string, externalIds: string[]) {
  await query(
    `WITH removed AS (
       DELETE FROM traces
       WHERE "userId" = $1 AND source = 'geovelo' AND NOT "externalId" = ANY($2::text[])
       RETURNING *
     ) ${subtractFromBikes(`SELECT * FROM removed WHERE "deletedAt" IS NULL`)}`,
    [userId, externalIds],
  );
}

export type TCommuteOccurrenceInput = TCommuteMatch & {
  date: string;
  traceExternalId: string | null;
};

export type TCommuteInput = {
  home: GeoJSON.Point;
  homeTitle: string | null;
  work: GeoJSON.Point;
  workTitle: string | null;
  homeToWorkDistance: number | null;
  workToHomeDistance: number | null;
  enabled: boolean;
  occurrences: TCommuteOccurrenceInput[];
};

export async function areCommutesImported(userId: string) {
  const { rows } = await query<{ imported: boolean }>(
    'SELECT "commutesImportedAt" IS NOT NULL AS imported FROM users WHERE id = $1',
    [userId],
  );

  return !!rows[0]?.imported;
}

// Once per Geovelo account, all or nothing. The traces are synced before
export async function importCommutes(userId: string, commutes: TCommuteInput[]) {
  await transaction(async (client) => {
    const { rowCount } = await client.query(
      `UPDATE users SET "commutesImportedAt" = now()
       WHERE id = $1 AND "commutesImportedAt" IS NULL`,
      [userId],
    );
    if (!rowCount) return;

    const { rows: existing } = await client.query<{
      id: number;
      home: GeoJSON.Point;
      work: GeoJSON.Point;
    }>(
      `SELECT commutes.id, home.point AS home, work.point AS work ${COMMUTES_WITH_ADDRESSES}
         AND commutes.enabled
       ORDER BY commutes."endDate" DESC NULLS FIRST, commutes.id DESC`,
      [userId],
    );

    // What Geovelo knows about a trace replaces the suggestions made before the import
    await client.query(
      `DELETE FROM commute_occurrences USING traces
       WHERE traces.id = commute_occurrences."traceId" AND traces."userId" = $1
         AND traces.source = 'geovelo' AND commute_occurrences.status = 'potential'`,
      [userId],
    );

    // Commutes with the same address share it
    const saveAddress = async (
      type: 'home' | 'work',
      title: string | null,
      point: GeoJSON.Point,
    ) => {
      const { rows } = await client.query<{ id: number }>(
        `WITH existing AS (
           SELECT id FROM addresses
           WHERE "userId" = $1 AND type = $2 AND title IS NOT DISTINCT FROM $3 AND point = $4
         ), created AS (
           INSERT INTO addresses ("userId", type, title, point)
           SELECT $1, $2, $3, $4 WHERE NOT EXISTS (SELECT 1 FROM existing)
           RETURNING id
         )
         SELECT id FROM existing UNION ALL SELECT id FROM created LIMIT 1`,
        [userId, type, title, JSON.stringify(point)],
      );

      return (rows[0] as { id: number }).id;
    };

    const createCommute = async (commute: Omit<TCommuteInput, 'occurrences'>) => {
      const homeAddressId = await saveAddress('home', commute.homeTitle, commute.home);
      const workAddressId = await saveAddress('work', commute.workTitle, commute.work);
      const { rows } = await client.query<{ id: number }>(
        `INSERT INTO commutes ("userId", source, "homeAddressId", "workAddressId",
           "homeToWorkDistance", "workToHomeDistance", enabled)
         VALUES ($1, 'geovelo', $2, $3, $4, $5, $6) RETURNING id`,
        [
          userId,
          homeAddressId,
          workAddressId,
          commute.homeToWorkDistance,
          commute.workToHomeDistance,
          commute.enabled,
        ],
      );

      return rows[0]?.id;
    };

    for (const { occurrences, ...commute } of commutes) {
      // Joins the commute already created in the app, which keeps its addresses and distances
      const same = existing.find(
        ({ home, work }) =>
          isNear(commute.home.coordinates, home.coordinates) &&
          isNear(commute.work.coordinates, work.coordinates),
      );
      const commuteId = same?.id ?? (await createCommute(commute));
      await client.query(
        `INSERT INTO commute_occurrences ("commuteId", date, direction, status, "traceId")
         SELECT $1, o.date, o.direction, o.status, traces.id
         FROM unnest($3::date[], $4::text[], $5::text[], $6::text[])
           AS o(date, direction, status, "traceExternalId")
         LEFT JOIN traces ON traces."userId" = $2 AND traces.source = 'geovelo'
           AND traces."externalId" = o."traceExternalId"
         ON CONFLICT DO NOTHING`,
        [
          commuteId,
          userId,
          occurrences.map(({ date }) => date),
          occurrences.map(({ direction }) => direction),
          occurrences.map(({ status }) => status),
          occurrences.map(({ traceExternalId }) => traceExternalId),
        ],
      );
    }

    // With commutes created before the import, the traces are matched with all of them
    await client.query(
      `UPDATE traces SET "commutesDetected" = NOT $2
       WHERE "userId" = $1 AND source = 'geovelo'
         AND ($2 OR id IN (SELECT "traceId" FROM commute_occurrences))`,
      [userId, existing.length > 0],
    );
  });
}

// Commutes are changed and traces matched one transaction at a time for a user
async function lockCommutes(client: PoolClient, userId: string) {
  await client.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]);
}

// The traces from that day on are matched again by the next detection
async function recheckTraces(client: PoolClient, userId: string, startDate: string | null) {
  await client.query(
    `UPDATE traces SET "commutesDetected" = false
     WHERE "userId" = $1
       AND ($2::date IS NULL OR ("startedAt" AT TIME ZONE 'Europe/Paris')::date >= $2)`,
    [userId, startDate],
  );
}

async function deleteUnusedAddresses(client: PoolClient, userId: string) {
  await client.query(
    `DELETE FROM addresses WHERE "userId" = $1 AND NOT EXISTS (
       SELECT 1 FROM commutes WHERE addresses.id IN ("homeAddressId", "workAddressId")
     )`,
    [userId],
  );
}

const COMMUTES_WITH_ADDRESSES = `FROM commutes
  JOIN addresses AS home ON home.id = commutes."homeAddressId"
  JOIN addresses AS work ON work.id = commutes."workAddressId"
  WHERE commutes."userId" = $1`;

const COMMUTE_DATES = `to_char(commutes."startDate", 'YYYY-MM-DD') AS "startDate",
  to_char(commutes."endDate", 'YYYY-MM-DD') AS "endDate"`;

// Matches the traces added or changed since the last detection with the enabled commutes of
// their day. Validated and refused occurrences are kept, the potential ones are detected again
export async function detectCommutes(userId: string) {
  await transaction(async (client) => {
    await lockCommutes(client, userId);
    await detect(client, userId);
  });
}

async function detect(client: PoolClient, userId: string) {
  const { rows: commutes } = await client.query<{
    id: number;
    home: GeoJSON.Point;
    work: GeoJSON.Point;
    startDate: string | null;
    endDate: string | null;
  }>(
    `SELECT commutes.id, home.point AS home, work.point AS work, ${COMMUTE_DATES}
     ${COMMUTES_WITH_ADDRESSES} AND commutes.enabled
     ORDER BY commutes.id`,
    [userId],
  );
  // The traces stay to be checked until there is a commute
  if (commutes.length === 0) return;

  const { rows: traces } = await client.query<{
    id: number;
    date: string;
    start: number[];
    end: number[];
  }>(
    `SELECT id, to_char("startedAt" AT TIME ZONE 'Europe/Paris', 'YYYY-MM-DD') AS date,
       geometry->'coordinates'->0 AS start, geometry->'coordinates'->-1 AS end
     FROM traces
     WHERE "userId" = $1 AND NOT "commutesDetected" AND "deletedAt" IS NULL
       AND "startedAt" IS NOT NULL AND jsonb_array_length(geometry->'coordinates') > 0
     FOR UPDATE`,
    [userId],
  );
  if (traces.length === 0) return;

  const occurrences = traces.flatMap(({ id: traceId, date, start, end }) =>
    commutes.flatMap(({ id: commuteId, home, work, startDate, endDate }) => {
      if ((startDate && date < startDate) || (endDate && date > endDate)) return [];
      const match = matchCommute(start, end, home.coordinates, work.coordinates);

      return match ? [{ ...match, traceId, commuteId, date }] : [];
    }),
  );
  const traceIds = traces.map(({ id }) => id);

  await client.query(
    `DELETE FROM commute_occurrences WHERE "traceId" = ANY($1::int[]) AND status = 'potential'`,
    [traceIds],
  );
  await client.query(
    `INSERT INTO commute_occurrences ("commuteId", "traceId", date, direction, status)
     SELECT * FROM unnest($1::int[], $2::int[], $3::date[], $4::text[], $5::text[])
     ON CONFLICT DO NOTHING`,
    [
      occurrences.map(({ commuteId }) => commuteId),
      occurrences.map(({ traceId }) => traceId),
      occurrences.map(({ date }) => date),
      occurrences.map(({ direction }) => direction),
      occurrences.map(({ status }) => status),
    ],
  );
  await client.query('UPDATE traces SET "commutesDetected" = true WHERE id = ANY($1::int[])', [
    traceIds,
  ]);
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
  source: string;
  title: string | null;
  type: TTraceType | null;
  startedAt: Date | null;
  endedAt: Date | null;
  distance: number | null;
  duration: number | null;
  geometry: GeoJSON.LineString | null;
  bikeId: number | null;
  isPublic: boolean;
  publicId: string;
  photos: TTracePhoto[];
};

const TRACE_COLUMNS = `traces.id, traces.source, traces.title, traces.type, traces."startedAt",
  traces."endedAt", traces.distance, traces.duration, traces.geometry, traces."bikeId",
  traces."isPublic", traces."publicId",
  COALESCE((
    SELECT json_agg(
      json_build_object(
        'id', photos.id, 'takenAt', photos."takenAt", 'position', photos.position,
        'isHidden', photos."isHidden"
      ) ORDER BY photos."takenAt" NULLS FIRST, photos.id
    )
    FROM trace_photos AS photos WHERE photos."traceId" = traces.id
  ), '[]'::json) AS photos`;

// The traces of the period, latest first. 'other' also matches the traces without a type.
// bike: an id, or 'none' for the traces without one. minDistance: in meters, leaves out the traces
// without a distance
export async function getTracesPage(
  userId: string,
  startDate: Date,
  endDate: Date,
  {
    title,
    type,
    bike,
    minDistance,
    limit,
    offset,
  }: {
    title: string;
    type: TTraceType | null;
    bike: string | null;
    minDistance: number | null;
    limit: number;
    offset: number;
  },
) {
  const { rows } = await query<TTraceRow & { count: number }>(
    `SELECT ${TRACE_COLUMNS}, count(*) OVER ()::int AS count
     ${TRACES_IN_PERIOD}
       AND ($4 = '' OR traces.title ILIKE '%' || $4 || '%')
       AND ($5::text IS NULL OR traces.type = $5 OR ($5 = 'other' AND traces.type IS NULL))
       AND ($6::text IS NULL OR COALESCE(traces."bikeId"::text, 'none') = $6)
       AND ($7::float8 IS NULL OR traces.distance >= $7)
     ORDER BY traces."startedAt" DESC, traces.id DESC
     LIMIT $8 OFFSET $9`,
    // LIKE wildcards typed by the user are searched as is
    [
      userId,
      startDate,
      endDate,
      title.replace(/[\\%_]/g, '\\$&'),
      type,
      bike,
      minDistance,
      limit,
      offset,
    ],
  );

  return { count: rows[0]?.count ?? 0, traces: rows.map(({ count: _, ...trace }) => trace) };
}

// The bike and the visibility stay in the app: changing them alone sends nothing to Geovelo
export async function updateTrace(
  userId: string,
  traceId: number,
  {
    title,
    type,
    bikeId,
    isPublic,
  }: { title: string | null; type: TTraceType; bikeId: number | null; isPublic: boolean },
) {
  await query(
    `UPDATE traces SET title = $3, type = $4, "bikeId" = ${ownBike('$1', '$5')},
       "isPublic" = $6, "pendingAt" = CASE
         WHEN title IS DISTINCT FROM $3 OR COALESCE(type, 'other') <> $4 THEN now()
         ELSE "pendingAt" END
     FROM users
     WHERE users.id = $1 AND traces."userId" = users.id AND traces.id = $2`,
    [userId, traceId, title, type, bikeId, isPublic],
  );
}

// A Geovelo trace is hidden at once, without its heatmap cells, photos, trip stage, reactions and
// comments, then removed once deleted on Geovelo. The others are removed right away
export async function deleteTrace(userId: string, traceId: number) {
  await query(
    `WITH removed AS (
       DELETE FROM traces WHERE "userId" = $1 AND id = $2 AND source <> 'geovelo' RETURNING *
     ), deleted AS (
       UPDATE traces SET "deletedAt" = now(), "pendingAt" = now()
       WHERE "userId" = $1 AND id = $2 AND source = 'geovelo' AND "deletedAt" IS NULL
       RETURNING *
     ), subtracted AS (
       ${subtractFromBikes('SELECT * FROM removed UNION ALL SELECT * FROM deleted')}
     ), unlinked AS (
       DELETE FROM trip_stage_traces WHERE "traceId" IN (SELECT id FROM deleted)
     ), photos AS (
       UPDATE trace_photos SET "traceId" = NULL WHERE "traceId" IN (SELECT id FROM deleted)
     ), unreacted AS (
       DELETE FROM reactions WHERE "traceId" IN (SELECT id FROM deleted)
     ), uncommented AS (
       DELETE FROM comments WHERE "traceId" IN (SELECT id FROM deleted)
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
  const { rows } = await query<TTraceRow & { externalId: string }>(
    `SELECT ${TRACE_COLUMNS}, traces."externalId"
     FROM traces JOIN users ON users.id = traces."userId"
     WHERE users.id = $1 AND traces.id = $2 AND traces."deletedAt" IS NULL`,
    [userId, traceId],
  );

  return rows[0];
}

// Null for a Geovelo trace: only its simplified geometry is stored
export async function getTracePoints(userId: string, traceId: number) {
  const { rows } = await query<{ points: TTracePoint[][] | null }>(
    `SELECT points FROM traces WHERE "userId" = $1 AND id = $2 AND "deletedAt" IS NULL`,
    [userId, traceId],
  );

  return rows[0]?.points ?? null;
}

const OWN_PHOTO = `trace_photos.id = $3 AND "traceId" = $2 AND "traceId" IN (
  SELECT id FROM traces WHERE "userId" = $1 AND "deletedAt" IS NULL)`;

// Returns whether the trace was found: else, the files must be deleted
export async function addTracePhoto(
  userId: string,
  traceId: number,
  photo: TStoredImage,
  thumbnail: TStoredImage,
  takenAt: Date | null,
  position: [number, number] | null,
) {
  const { rowCount } = await query(
    `INSERT INTO trace_photos ("traceId", key, type, "thumbnailKey", "thumbnailType",
       "takenAt", position)
     SELECT id, $3, $4, $5, $6, $7, $8 FROM traces
     WHERE "userId" = $1 AND id = $2 AND "deletedAt" IS NULL`,
    [
      userId,
      traceId,
      photo.key,
      photo.type,
      thumbnail.key,
      thumbnail.type,
      takenAt,
      position && JSON.stringify(position),
    ],
  );

  return !!rowCount;
}

export async function getTracePhoto(
  userId: string,
  traceId: number,
  photoId: number,
  thumbnail: boolean,
) {
  const { rows } = await query<TStoredImage>(
    `SELECT ${thumbnail ? '"thumbnailKey" AS key, "thumbnailType" AS type' : 'key, type'}
     FROM trace_photos WHERE ${OWN_PHOTO}`,
    [userId, traceId, photoId],
  );

  return rows[0];
}

// Returns whether the photo was found
export async function setPhotoHidden(
  userId: string,
  traceId: number,
  photoId: number,
  isHidden: boolean,
) {
  const { rowCount } = await query(`UPDATE trace_photos SET "isHidden" = $4 WHERE ${OWN_PHOTO}`, [
    userId,
    traceId,
    photoId,
    isHidden,
  ]);

  return rowCount === 1;
}

export async function deleteTracePhoto(userId: string, traceId: number, photoId: number) {
  await query(`UPDATE trace_photos SET "traceId" = NULL WHERE ${OWN_PHOTO}`, [
    userId,
    traceId,
    photoId,
  ]);
}

export async function getDeletedPhotos() {
  const { rows } = await query<{ id: number; key: string; thumbnailKey: string }>(
    'SELECT id, key, "thumbnailKey" FROM trace_photos WHERE "traceId" IS NULL',
  );

  return rows;
}

export async function forgetDeletedPhotos(ids: number[]) {
  await query('DELETE FROM trace_photos WHERE "traceId" IS NULL AND id = ANY($1::int[])', [ids]);
}

// The enabled commutes, archived ones included, in the shape of TCommuteToWork
export async function getCommutes(userId: string) {
  const { rows } = await query<TCommuteToWork>(
    `SELECT commutes.id,
       jsonb_build_object('type', 'Feature', 'geometry', home.point,
         'properties', jsonb_build_object('id', home.id, 'title', home.title)) AS home,
       jsonb_build_object('type', 'Feature', 'geometry', work.point,
         'properties', jsonb_build_object('id', work.id, 'title', work.title)) AS work,
       commutes."homeToWorkDistance", commutes."workToHomeDistance", ${COMMUTE_DATES}
     ${COMMUTES_WITH_ADDRESSES} AND commutes.enabled
     ORDER BY commutes.id`,
    [userId],
  );

  return rows;
}

// The id of the address at that point: the given one, renamed if needed, or a new one
async function saveAddress(
  client: PoolClient,
  userId: string,
  type: 'home' | 'work',
  { id, title, point: [lng, lat] }: TAddressInput,
) {
  const { rows: kept } = await client.query<{ id: number }>(
    `UPDATE addresses SET title = $4
     WHERE "userId" = $1 AND type = $2 AND id = $3
       AND (point->'coordinates'->0)::float8 = $5 AND (point->'coordinates'->1)::float8 = $6
     RETURNING id`,
    [userId, type, id, title, lng, lat],
  );
  if (kept[0]) return kept[0].id;

  const { rows } = await client.query<{ id: number }>(
    'INSERT INTO addresses ("userId", type, title, point) VALUES ($1, $2, $3, $4) RETURNING id',
    [userId, type, title, JSON.stringify({ type: 'Point', coordinates: [lng, lat] })],
  );

  return (rows[0] as { id: number }).id;
}

type TStoredCommute = {
  homeAddressId: number;
  workAddressId: number;
  startDate: string | null;
  endDate: string | null;
};

async function findCommute(client: PoolClient, userId: string, commuteId: number) {
  const { rows } = await client.query<TStoredCommute>(
    `SELECT "homeAddressId", "workAddressId", ${COMMUTE_DATES}
     FROM commutes WHERE "userId" = $1 AND id = $2 AND enabled`,
    [userId, commuteId],
  );

  return rows[0];
}

export async function addCommute(
  userId: string,
  { home, work, homeToWorkDistance, workToHomeDistance, startDate }: TCommuteSave,
) {
  await transaction(async (client) => {
    await lockCommutes(client, userId);
    await client.query(
      `INSERT INTO commutes ("userId", source, "homeAddressId", "workAddressId",
         "homeToWorkDistance", "workToHomeDistance", enabled, "startDate")
       VALUES ($1, 'app', $2, $3, $4, $5, true, $6)`,
      [
        userId,
        await saveAddress(client, userId, 'home', home),
        await saveAddress(client, userId, 'work', work),
        homeToWorkDistance,
        workToHomeDistance,
        startDate,
      ],
    );
    await recheckTraces(client, userId, startDate);
    await detect(client, userId);
  });
}

// Changes the names and distances in place. Once an address moved, the commute ends the day
// before startDate and a new one takes over, with the occurrences the user already settled
export async function updateCommute(
  userId: string,
  commuteId: number,
  { home, work, homeToWorkDistance, workToHomeDistance, startDate }: TCommuteSave,
): Promise<'updated' | 'not_found' | 'invalid_date'> {
  return transaction(async (client) => {
    await lockCommutes(client, userId);
    const commute = await findCommute(client, userId, commuteId);
    if (!commute) return 'not_found';

    const homeAddressId = await saveAddress(client, userId, 'home', home);
    const workAddressId = await saveAddress(client, userId, 'work', work);
    const moved =
      homeAddressId !== commute.homeAddressId || workAddressId !== commute.workAddressId;

    if (moved && (!startDate || (commute.endDate && startDate > commute.endDate))) {
      await deleteUnusedAddresses(client, userId);
      return 'invalid_date';
    }

    if (!moved) {
      await client.query(
        `UPDATE commutes SET "homeToWorkDistance" = $2, "workToHomeDistance" = $3 WHERE id = $1`,
        [commuteId, homeToWorkDistance, workToHomeDistance],
      );
      return 'updated';
    }

    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO commutes ("userId", source, "homeAddressId", "workAddressId",
         "homeToWorkDistance", "workToHomeDistance", enabled, "startDate", "endDate")
       SELECT "userId", source, $2, $3, $4, $5, true, $6, "endDate" FROM commutes WHERE id = $1
       RETURNING id`,
      [commuteId, homeAddressId, workAddressId, homeToWorkDistance, workToHomeDistance, startDate],
    );
    // Without a day left, the old commute goes away: nothing it counted may be lost
    const replaced = commute.startDate !== null && (startDate as string) <= commute.startDate;
    await client.query(
      `UPDATE commute_occurrences SET "commuteId" = $2
       WHERE "commuteId" = $1 AND status <> 'potential' AND ($4 OR date >= $3::date)`,
      [commuteId, rows[0]?.id, startDate, replaced],
    );
    if (replaced) await client.query('DELETE FROM commutes WHERE id = $1', [commuteId]);
    else {
      await client.query(
        `DELETE FROM commute_occurrences
         WHERE "commuteId" = $1 AND status = 'potential' AND date >= $2`,
        [commuteId, startDate],
      );
      await client.query(`UPDATE commutes SET "endDate" = $2::date - 1 WHERE id = $1`, [
        commuteId,
        startDate,
      ]);
    }
    await deleteUnusedAddresses(client, userId);
    await recheckTraces(client, userId, startDate);
    await detect(client, userId);

    return 'updated';
  });
}

// Archives a commute after its last day, or takes it up again with null: the traces recorded
// since it ended are then matched. What was validated after the last day still counts
export async function setCommuteEndDate(
  userId: string,
  commuteId: number,
  endDate: string | null,
): Promise<'updated' | 'not_found' | 'invalid_date'> {
  return transaction(async (client) => {
    await lockCommutes(client, userId);
    const commute = await findCommute(client, userId, commuteId);
    if (!commute) return 'not_found';
    if (endDate && commute.startDate && endDate < commute.startDate) return 'invalid_date';

    await client.query('UPDATE commutes SET "endDate" = $2 WHERE id = $1', [commuteId, endDate]);
    await client.query(
      `DELETE FROM commute_occurrences
       WHERE "commuteId" = $1 AND status = 'potential' AND date > $2`,
      [commuteId, endDate],
    );
    if (commute.endDate) {
      await recheckTraces(client, userId, commute.endDate);
      await detect(client, userId);
    }

    return 'updated';
  });
}

// With its occurrences, validated ones included
export async function deleteCommute(userId: string, commuteId: number) {
  await transaction(async (client) => {
    await lockCommutes(client, userId);
    await client.query('DELETE FROM commutes WHERE "userId" = $1 AND id = $2 AND enabled', [
      userId,
      commuteId,
    ]);
    await deleteUnusedAddresses(client, userId);
  });
}

const OCCURRENCE_COLUMNS = `commute_occurrences.id,
  commute_occurrences."commuteId" AS "commuteToWorkId",
  to_char(commute_occurrences.date, 'YYYY-MM-DD') AS date, commute_occurrences.direction,
  commute_occurrences.status,
  CASE WHEN traces."deletedAt" IS NULL THEN traces.id END AS "userTraceId"`;

export type TCommuteOccurrenceRow = {
  id: number;
  commuteToWorkId: number;
  date: string;
  direction: 'homeToWork' | 'workToHome';
  status: TCommuteToWorkOccurence['status'];
  userTraceId: number | null;
};

// Occurrences of the enabled commutes on the local days within [startDate, endDate). Once its
// trace is deleted, a validated one is kept like a manual one and the others are hidden
export async function getCommuteOccurrences(userId: string, startDate: Date, endDate: Date) {
  const { rows } = await query<TCommuteOccurrenceRow>(
    `SELECT ${OCCURRENCE_COLUMNS}
     FROM commute_occurrences
     JOIN commutes ON commutes.id = commute_occurrences."commuteId"
     JOIN users ON users.id = commutes."userId"
     LEFT JOIN traces ON traces.id = commute_occurrences."traceId"
     WHERE users.id = $1 AND commutes.enabled
       AND (commute_occurrences.status = 'validated'
         OR (traces.id IS NOT NULL AND traces."deletedAt" IS NULL))
       AND commute_occurrences.date >= ($2::timestamptz AT TIME ZONE 'Europe/Paris')::date
       AND commute_occurrences.date < ($3::timestamptz AT TIME ZONE 'Europe/Paris')::date
     ORDER BY commute_occurrences.date, commute_occurrences.id`,
    [userId, startDate, endDate],
  );

  return rows;
}

// Returns false when the occurrence is not found. A refused one is kept so that it is not
// detected again, unless it was added manually
export async function setCommuteOccurrenceEnabled(
  userId: string,
  occurrenceId: number,
  enabled: boolean,
) {
  const { rows } = await query<{ traceId: number | null }>(
    `UPDATE commute_occurrences SET status = $3
     FROM commutes
     WHERE commutes.id = commute_occurrences."commuteId" AND commutes."userId" = $1
       AND commute_occurrences.id = $2
     RETURNING commute_occurrences."traceId"`,
    [userId, occurrenceId, enabled ? 'validated' : 'refused'],
  );
  if (!rows[0]) return false;

  if (!enabled && rows[0].traceId === null)
    await query('DELETE FROM commute_occurrences WHERE id = $1', [occurrenceId]);

  return true;
}

// A manual occurrence. Returns false when the commute is not found
export async function addCommuteOccurrence(
  userId: string,
  {
    commuteId,
    date,
    direction,
  }: { commuteId: number; date: string; direction: TCommuteToWorkOccurence['direction'] },
) {
  const { rowCount } = await query(
    `INSERT INTO commute_occurrences ("commuteId", date, direction, status)
     SELECT id, $3, $4, 'validated' FROM commutes WHERE "userId" = $1 AND id = $2`,
    [userId, commuteId, date, direction],
  );

  return rowCount === 1;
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

export async function getBikes(userId: string) {
  const { rows } = await query<TBike>(
    `SELECT bikes.id, name, brand, model,
       bikes.id IS NOT DISTINCT FROM "defaultBikeId" AS "isDefault",
       CASE WHEN "photoKey" IS NOT NULL THEN "photoVersion" END AS "photoVersion",
       COALESCE(odometer, 0) + COALESCE((
         SELECT SUM(traces.distance) FROM traces
         WHERE traces."bikeId" = bikes.id AND traces."deletedAt" IS NULL AND ${IS_AFTER_ODOMETER}
       ), 0) AS distance
     FROM bikes JOIN users ON users.id = "userId"
     WHERE users.id = $1 ORDER BY bikes.id`,
    [userId],
  );

  return rows;
}

// Applied to the bike saved by the same query: at most one per user is the default
const SET_DEFAULT_BIKE = `UPDATE users SET "defaultBikeId" = CASE
    WHEN $5 THEN saved.id
    WHEN "defaultBikeId" = saved.id THEN NULL
    ELSE "defaultBikeId" END
  FROM saved WHERE users.id = $1`;

export async function addBike(
  userId: string,
  { name, brand, model, isDefault, distance }: TBikeInput,
) {
  await query(
    `WITH saved AS (
       INSERT INTO bikes ("userId", name, brand, model, odometer, "odometerAt")
       VALUES ($1, $2, $3, $4, $6, CASE WHEN $6::float8 IS NOT NULL THEN now() END) RETURNING id
     ) ${SET_DEFAULT_BIKE}`,
    [userId, name, brand, model, isDefault, distance ?? null],
  );
}

// Returns whether the bike was found
export async function updateBike(
  userId: string,
  bikeId: number,
  { name, brand, model, isDefault, distance }: TBikeInput,
) {
  const { rowCount } = await query(
    `WITH saved AS (
       UPDATE bikes SET name = $2, brand = $3, model = $4,
         odometer = CASE WHEN $7 THEN $8 ELSE odometer END,
         "odometerAt" = CASE WHEN NOT $7 THEN "odometerAt"
           WHEN $8::float8 IS NOT NULL THEN now() END
       WHERE "userId" = $1 AND id = $6 RETURNING id
     ) ${SET_DEFAULT_BIKE}`,
    [userId, name, brand, model, isDefault, bikeId, distance !== undefined, distance ?? null],
  );

  return !!rowCount;
}

// Its traces are kept without a bike. Returns the key of its photo, whose file must be deleted
export async function deleteBike(userId: string, bikeId: number) {
  const { rows } = await query<{ photoKey: string | null }>(
    'DELETE FROM bikes WHERE "userId" = $1 AND id = $2 RETURNING "photoKey"',
    [userId, bikeId],
  );

  return rows[0]?.photoKey;
}

// The version changes the photo URL, as for the avatars. Returns nothing when the bike was
// not found, else the key of the previous photo, whose file must be deleted
export async function setBikePhoto(userId: string, bikeId: number, photo: TStoredImage | null) {
  const { rows } = await query<{ previousKey: string | null }>(
    `WITH previous AS (
       SELECT id, "photoKey" FROM bikes WHERE "userId" = $1 AND id = $2 FOR UPDATE
     )
     UPDATE bikes SET "photoKey" = $3, "photoType" = $4,
       "photoVersion" = "photoVersion" + 1
     FROM previous WHERE bikes.id = previous.id
     RETURNING previous."photoKey" AS "previousKey"`,
    [userId, bikeId, photo?.key ?? null, photo?.type ?? null],
  );

  return rows[0];
}

export async function getBikePhoto(userId: string, bikeId: number) {
  const { rows } = await query<TStoredImage>(
    `SELECT "photoKey" AS key, "photoType" AS type FROM bikes
     WHERE "userId" = $1 AND id = $2 AND "photoKey" IS NOT NULL`,
    [userId, bikeId],
  );

  return rows[0];
}

// At the end of a day: the current distance without the rides started since
export async function getBikeDistance(userId: string, bikeId: number, date: string) {
  const bike = (await getBikes(userId)).find(({ id }) => id === bikeId);
  if (!bike) return null;

  const { rows } = await query<{ distance: number }>(
    `SELECT COALESCE(SUM(distance), 0) AS distance FROM traces
     WHERE "bikeId" = $1 AND "deletedAt" IS NULL
       AND ("startedAt" AT TIME ZONE 'Europe/Paris')::date > $2`,
    [bikeId, date],
  );

  return Math.max(bike.distance - (rows[0]?.distance ?? 0), 0);
}

// Latest first
export async function getMaintenances(userId: string, bikeId: number) {
  const { rows } = await query<TMaintenance>(
    `SELECT maintenances.id, type, to_char(date, 'YYYY-MM-DD') AS date, distance, note
     FROM bike_maintenances AS maintenances JOIN bikes ON bikes.id = "bikeId"
     WHERE "userId" = $1 AND bikes.id = $2
     ORDER BY maintenances.date DESC, maintenances.id DESC`,
    [userId, bikeId],
  );

  return rows;
}

// Adds a maintenance, or replaces the one with that id. Returns whether it was found
export async function saveMaintenance(
  userId: string,
  bikeId: number,
  maintenanceId: number | null,
  { type, date, distance, note }: TMaintenanceInput,
) {
  const values = [userId, bikeId, type, date, distance, note];
  const { rowCount } = await query(
    maintenanceId === null
      ? `INSERT INTO bike_maintenances ("bikeId", type, date, distance, note)
         SELECT id, $3, $4, $5, $6 FROM bikes WHERE "userId" = $1 AND id = $2`
      : `UPDATE bike_maintenances SET type = $3, date = $4, distance = $5, note = $6
         FROM bikes
         WHERE bikes.id = "bikeId" AND "userId" = $1 AND bikes.id = $2
           AND bike_maintenances.id = $7`,
    maintenanceId === null ? values : [...values, maintenanceId],
  );

  return rowCount === 1;
}

export async function deleteMaintenance(userId: string, bikeId: number, maintenanceId: number) {
  await query(
    `DELETE FROM bike_maintenances USING bikes
     WHERE bikes.id = "bikeId" AND "userId" = $1 AND bikes.id = $2 AND bike_maintenances.id = $3`,
    [userId, bikeId, maintenanceId],
  );
}

// With their stages and traces, both in the order set by the user
const selectTrips = (traceColumns: string) =>
  `SELECT id, title, color, description, "isPublic", "publicId", COALESCE((
       SELECT json_agg(json_build_object(
         'id', stages.id, 'departure', departure, 'arrival', arrival,
         'description', stages.description, 'startDate', "startDate", 'endDate', "endDate",
         'distance', distance,
         'traces', COALESCE((
           SELECT json_agg(to_json(stage_traces) ORDER BY position) FROM (
             SELECT ${traceColumns}, links.position
             FROM trip_stage_traces AS links JOIN traces ON traces.id = links."traceId"
             WHERE links."stageId" = stages.id
           ) AS stage_traces
         ), '[]'::json)
       ) ORDER BY stages.position, stages.id)
       FROM trip_stages AS stages WHERE stages."tripId" = trips.id
     ), '[]'::json) AS stages
     FROM trips`;

// shortcut: every geometry is sent at once, load them per trip if the page gets slow
export async function getTrips(userId: string) {
  const { rows } = await query<TTrip>(`${selectTrips(TRACE_COLUMNS)} WHERE "userId" = $1`, [
    userId,
  ]);

  return rows;
}

export async function addTrip(userId: string, { title, color, description }: TTripInput) {
  const { rows } = await query<{ id: number }>(
    `INSERT INTO trips ("userId", title, color, description) VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [userId, title, color, description],
  );

  return rows[0] as { id: number };
}

export async function updateTrip(
  userId: string,
  tripId: number,
  { title, color, description, isPublic }: TTripInput,
) {
  const { rowCount } = await query(
    `UPDATE trips SET title = $3, color = $4, description = $5,
       "isPublic" = COALESCE($6, "isPublic")
     WHERE "userId" = $1 AND id = $2`,
    [userId, tripId, title, color, description, isPublic],
  );

  return rowCount === 1;
}

// Never deletes the traces, only their link to the stages
export async function deleteTrip(userId: string, tripId: number) {
  await query('DELETE FROM trips WHERE "userId" = $1 AND id = $2', [userId, tripId]);
}

// Adds the stage at the end of the trip, or replaces the one with that id
export async function saveStage(
  userId: string,
  tripId: number,
  stageId: number | null,
  { traceIds, ...stage }: TStageInput,
): Promise<'saved' | 'not_found' | 'unavailable_trace'> {
  return transaction(async (client) => {
    // Serializes the saves of a user, so that two stages cannot take the same trace
    await client.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]);
    const { rowCount: available } = await client.query(
      `SELECT 1 FROM traces LEFT JOIN trip_stage_traces AS links ON links."traceId" = traces.id
       WHERE "userId" = $1 AND id = ANY($2::int[]) AND "deletedAt" IS NULL
         AND (links."stageId" IS NULL OR links."stageId" = $3)`,
      [userId, traceIds, stageId],
    );
    if (available !== traceIds.length) return 'unavailable_trace';

    const values = [
      userId,
      tripId,
      stage.departure,
      stage.arrival,
      stage.description,
      stage.startDate,
      stage.endDate,
      stage.distance,
    ];
    const { rows } = await client.query<{ id: number }>(
      stageId === null
        ? `INSERT INTO trip_stages ("tripId", position, departure, arrival, description,
             "startDate", "endDate", distance)
           SELECT id, (SELECT COALESCE(max(position), 0) + 1 FROM trip_stages WHERE "tripId" = $2),
             $3, $4, $5, $6, $7, $8
           FROM trips WHERE "userId" = $1 AND id = $2
           RETURNING id`
        : `UPDATE trip_stages SET departure = $3, arrival = $4, description = $5,
             "startDate" = $6, "endDate" = $7, distance = $8
           FROM trips
           WHERE trips.id = "tripId" AND "userId" = $1 AND trips.id = $2 AND trip_stages.id = $9
           RETURNING trip_stages.id`,
      stageId === null ? values : [...values, stageId],
    );
    if (!rows[0]) return 'not_found';

    await client.query('DELETE FROM trip_stage_traces WHERE "stageId" = $1', [rows[0].id]);
    await client.query(
      `INSERT INTO trip_stage_traces ("stageId", "traceId", position)
       SELECT $1, "traceId", position
       FROM unnest($2::int[]) WITH ORDINALITY AS ids("traceId", position)`,
      [rows[0].id, traceIds],
    );

    return 'saved';
  });
}

// A stage added meanwhile, missing from the list, goes last
export async function sortStages(userId: string, tripId: number, stageIds: number[]) {
  await query(
    `UPDATE trip_stages
     SET position = COALESCE(array_position($3::int[], trip_stages.id), cardinality($3::int[]) + 1)
     FROM trips WHERE trips.id = "tripId" AND "userId" = $1 AND trips.id = $2`,
    [userId, tripId, stageIds],
  );
}

export async function deleteStage(userId: string, tripId: number, stageId: number) {
  await query(
    `DELETE FROM trip_stages USING trips
     WHERE trips.id = "tripId" AND "userId" = $1 AND trips.id = $2 AND trip_stages.id = $3`,
    [userId, tripId, stageId],
  );
}

// What follows is read by anyone: only what was made public, by users whose profile is public or who
// accepted the viewer as a follower. The ids are the public ones, except the one of the viewer

// "$n" holds the id of the viewer, null when signed out
const canView = (viewer: string) => `(users."isPublic" OR users.id = ${viewer}::int OR EXISTS (
  SELECT FROM follows WHERE "followedId" = users.id AND "followerId" = ${viewer}::int
    AND status = 'accepted'))`;

// The figures cover every trace, private ones included
export async function getPublicUser(publicId: string, viewerId: string | null = null) {
  const { rows } = await query<{
    avatarVersion: number;
    city: string | null;
    distance: number;
    hasAvatar: boolean;
    signedUpAt: Date;
    tracesCount: number;
    username: string | null;
  }>(
    `SELECT username, city, "signedUpAt", "avatarVersion", "avatarKey" IS NOT NULL AS "hasAvatar",
       figures.*
     FROM users, LATERAL (
       SELECT count(*)::int AS "tracesCount", COALESCE(sum(distance), 0)::float8 AS distance
       FROM traces WHERE "userId" = users.id AND "deletedAt" IS NULL
     ) AS figures
     WHERE "publicId" = $1 AND ${canView('$2')}`,
    [publicId, viewerId],
  );

  return rows[0];
}

// Any signed-in user with the link sees the avatar and the name, to ask to follow a private profile
export async function getPublicAvatar(publicId: string, isSignedIn = false) {
  const { rows } = await query<TStoredImage>(
    `SELECT "avatarKey" AS key, "avatarType" AS type FROM users
     WHERE "publicId" = $1 AND ("isPublic" OR $2) AND "avatarKey" IS NOT NULL`,
    [publicId, isSignedIn],
  );

  return rows[0];
}

export type TPublicTrace = {
  // Without the time, which would tell the habits
  day: string | null;
  distance: number | null;
  duration: number | null;
  geometry: GeoJSON.LineString | null;
  publicId: string;
  title: string | null;
  type: TTraceType | null;
};

const PUBLIC_COLUMNS = `traces."publicId", traces.title, traces.type, traces.distance,
  traces.duration, traces.geometry,
  to_char(traces."startedAt" AT TIME ZONE 'Europe/Paris', 'YYYY-MM-DD') AS day`;

const PUBLIC_TRACES = `FROM traces JOIN users ON users.id = traces."userId"
  WHERE users."publicId" = $1 AND ${canView('$2')} AND traces."isPublic"
    AND traces."deletedAt" IS NULL`;

// The date only sorts them: the pages must not send it
type TPublicPhoto = { id: string; takenAt: string | null };

const PUBLIC_PHOTOS = `COALESCE((
    SELECT json_agg(
      json_build_object('id', photos."publicId", 'takenAt', photos."takenAt")
      ORDER BY photos."takenAt" NULLS FIRST, photos.id
    )
    FROM trace_photos AS photos
    WHERE photos."traceId" = traces.id AND NOT photos."isHidden"
  ), '[]'::json) AS photos`;

const hideEnds = <T extends { geometry: GeoJSON.LineString | null }>(trace: T): T => ({
  ...trace,
  geometry: hideTraceEnds(trace.geometry),
});

export async function getPublicTraces(
  userPublicId: string,
  limit: number,
  offset: number,
  viewerId: string | null = null,
) {
  const { rows } = await query<TPublicTrace>(
    `SELECT ${PUBLIC_COLUMNS} ${PUBLIC_TRACES} ORDER BY traces."startedAt" DESC NULLS LAST, traces.id DESC
     LIMIT $3 OFFSET $4`,
    [userPublicId, viewerId, limit, offset],
  );

  return rows.map(hideEnds);
}

export async function getPublicTrace(
  userPublicId: string,
  publicId: string,
  viewerId: string | null = null,
) {
  const { rows } = await query<TPublicTrace & { photos: TPublicPhoto[] }>(
    `SELECT ${PUBLIC_COLUMNS}, ${PUBLIC_PHOTOS} ${PUBLIC_TRACES} AND traces."publicId" = $3`,
    [userPublicId, viewerId, publicId],
  );

  return rows[0] && hideEnds(rows[0]);
}

const PUBLIC_TRIPS = `"isPublic" AND "userId" IN (
  SELECT id FROM users WHERE "publicId" = $1 AND ${canView('$2')})`;

type TSummaryTrace = Pick<TStage['traces'][number], 'distance' | 'endedAt' | 'startedAt'>;

type TPublicTrip<TTrace> = Omit<TTrip, 'stages'> & {
  stages: (Omit<TStage, 'traces'> & { traces: TTrace[] })[];
};

const SUMMARY_COLUMNS = 'traces.distance, traces."startedAt", traces."endedAt"';

const hideTripEnds = <T extends { geometry: GeoJSON.LineString | null }>(trip: TPublicTrip<T>) => ({
  ...trip,
  stages: trip.stages.map((stage) => ({ ...stage, traces: stage.traces.map(hideEnds) })),
});

// Without the geometries, only shown on the page of each trip
export async function getPublicTrips(userPublicId: string, viewerId: string | null = null) {
  const { rows } = await query<TPublicTrip<TSummaryTrace>>(
    `${selectTrips(SUMMARY_COLUMNS)} WHERE ${PUBLIC_TRIPS}`,
    [userPublicId, viewerId],
  );

  return rows;
}

// Its traces are shown even when they are private
export async function getPublicTrip(
  userPublicId: string,
  publicId: string,
  viewerId: string | null = null,
) {
  const { rows } = await query<
    TPublicTrip<TSummaryTrace & { geometry: GeoJSON.LineString | null; photos: TPublicPhoto[] }>
  >(
    `${selectTrips(`${SUMMARY_COLUMNS}, traces.geometry, ${PUBLIC_PHOTOS}`)}
     WHERE ${PUBLIC_TRIPS} AND "publicId" = $3`,
    [userPublicId, viewerId, publicId],
  );
  const trip = rows[0];

  return trip && hideTripEnds(trip);
}

// Shown by its trace, or by a trip even when its trace is private
export async function getPublicPhoto(
  userPublicId: string,
  publicId: string,
  thumbnail: boolean,
  viewerId: string | null = null,
) {
  const { rows } = await query<TStoredImage>(
    `SELECT ${thumbnail ? '"thumbnailKey" AS key, "thumbnailType" AS type' : 'photos.key, photos.type'}
     FROM trace_photos AS photos JOIN traces ON traces.id = photos."traceId"
       JOIN users ON users.id = traces."userId"
     WHERE users."publicId" = $1 AND ${canView('$3')} AND photos."publicId" = $2
       AND NOT photos."isHidden" AND traces."deletedAt" IS NULL
       AND (traces."isPublic" OR EXISTS (
         SELECT FROM trip_stage_traces AS links
           JOIN trip_stages AS stages ON stages.id = links."stageId"
           JOIN trips ON trips.id = stages."tripId"
         WHERE links."traceId" = traces.id AND trips."isPublic" AND trips."userId" = users.id
       ))`,
    [userPublicId, publicId, viewerId],
  );

  return rows[0];
}

const PROFILE_COLUMNS = `users."publicId", users.username, users."avatarVersion",
  users."avatarKey" IS NOT NULL AS "hasAvatar"`;

type TProfile = {
  avatarVersion: number;
  hasAvatar: boolean;
  publicId: string;
  username: string | null;
};

// What a signed-in user sees of any profile, even private, to ask to follow it
export async function getFollowProfile(publicId: string, viewerId: string) {
  const { rows } = await query<
    TProfile & { isOwn: boolean; isPublic: boolean; status: TFollowStatus }
  >(
    `SELECT ${PROFILE_COLUMNS}, users."isPublic", users.id = $2 AS "isOwn",
       COALESCE(follows.status, 'none') AS status
     FROM users LEFT JOIN follows ON "followedId" = users.id AND "followerId" = $2
     WHERE users."publicId" = $1`,
    [publicId, viewerId],
  );

  return rows[0];
}

// The reactions and comments of an activity are only for its author and their followers: those of a
// person who no longer follows the author are hidden. The author does not react
const isFollower = (user: string, author: string) => `EXISTS (
  SELECT FROM follows WHERE "followerId" = ${user} AND "followedId" = ${author}
    AND status = 'accepted')`;

const canComment = (user: string, author: string) =>
  `(${user} = ${author} OR ${isFollower(user, author)})`;

// Reads from the entries, "$1" being the user who sees them
const ofEntry = (table: 'comments' | 'reactions') => `(
  ${table}."traceId" = CASE entries.kind WHEN 'trace' THEN entries.id END
  OR ${table}."tripId" = CASE entries.kind WHEN 'trip' THEN entries.id END)`;

const ENTRY_COLUMNS = `entries.kind, entries.id, ${PROFILE_COLUMNS},
  (SELECT count(*)::int FROM comments WHERE ${ofEntry('comments')}
     AND ${canComment('comments."userId"', 'entries."userId"')}) AS "commentsCount",
  (SELECT count(*)::int FROM reactions WHERE ${ofEntry('reactions')}
     AND ${isFollower('reactions."userId"', 'entries."userId"')}) AS "reactionsCount",
  EXISTS (SELECT FROM reactions WHERE ${ofEntry('reactions')}
     AND reactions."userId" = $1) AS "hasReacted"`;

type TEntryRow = TProfile & TInteractions & { id: number; kind: TActivityKind };

async function fillEntries(rows: TEntryRow[]) {
  const getIds = (kind: TActivityKind) =>
    rows.filter((row) => row.kind === kind).map(({ id }) => id);
  const [traces, trips] = await Promise.all([
    query<TPublicTrace & { id: number; photos: TPublicPhoto[] }>(
      `SELECT traces.id, ${PUBLIC_COLUMNS}, ${PUBLIC_PHOTOS} FROM traces WHERE traces.id = ANY($1)`,
      [getIds('trace')],
    ),
    query<
      TPublicTrip<TSummaryTrace & { geometry: GeoJSON.LineString | null; photos: TPublicPhoto[] }>
    >(
      `${selectTrips(`${SUMMARY_COLUMNS}, traces.geometry, ${PUBLIC_PHOTOS}`)} WHERE id = ANY($1)`,
      [getIds('trip')],
    ),
  ]);
  const tracesById = new Map(traces.rows.map(({ id, ...trace }) => [id, hideEnds(trace)]));
  const tripsById = new Map(trips.rows.map((trip) => [trip.id, hideTripEnds(trip)]));

  return rows.map(({ id, kind, commentsCount, hasReacted, reactionsCount, ...author }) => ({
    author,
    interactions: { commentsCount, hasReacted, reactionsCount },
    // One of them, unless it was deleted meanwhile
    trace: kind === 'trace' ? tracesById.get(id) : undefined,
    trip: kind === 'trip' ? tripsById.get(id) : undefined,
  }));
}

// What the user and those they follow share, latest first. A trip is placed at its last day, and stands
// for its traces. The dates only sort: the pages must not send them
// shortcut: an entry shared between two pages shifts the next one, use a cursor if it gets noticed
export async function getFeed(userId: string, limit: number, offset: number) {
  const { rows } = await query<TEntryRow>(
    `WITH authors AS (
       SELECT $1::int AS id
       UNION SELECT "followedId" FROM follows WHERE "followerId" = $1 AND status = 'accepted'
     ), entries AS (
       SELECT 'trace' AS kind, traces.id, traces."userId", traces."startedAt" AS date
       FROM traces
       WHERE traces."userId" IN (SELECT id FROM authors) AND traces."isPublic"
         AND traces."deletedAt" IS NULL AND traces."startedAt" IS NOT NULL
         AND NOT EXISTS (
           SELECT FROM trip_stage_traces AS links
             JOIN trip_stages AS stages ON stages.id = links."stageId"
             JOIN trips ON trips.id = stages."tripId"
           WHERE links."traceId" = traces.id AND trips."isPublic"
         )
       UNION ALL
       SELECT 'trip', trips.id, trips."userId", max(GREATEST(
         traces."startedAt", traces."endedAt", stages."endDate"::timestamp AT TIME ZONE 'Europe/Paris'
       )) AS date
       FROM trips JOIN trip_stages AS stages ON stages."tripId" = trips.id
         LEFT JOIN trip_stage_traces AS links ON links."stageId" = stages.id
         LEFT JOIN traces ON traces.id = links."traceId"
       WHERE trips."userId" IN (SELECT id FROM authors) AND trips."isPublic"
       GROUP BY trips.id
     )
     SELECT ${ENTRY_COLUMNS}
     FROM entries JOIN users ON users.id = entries."userId"
     WHERE entries.date IS NOT NULL
     ORDER BY entries.date DESC, entries.kind, entries.id DESC
     LIMIT $2 OFFSET $3`,
    [userId, limit, offset],
  );

  return fillEntries(rows);
}

const ACTIVITY_TABLES = { trace: 'traces', trip: 'trips' };
const ACTIVITY_IDS = { trace: '"traceId"', trip: '"tripId"' };

// "$1" holds the id of the user, "$2" the public id of the activity: only what the feed could show
const selectActivity = (kind: TActivityKind) =>
  `SELECT '${kind}' AS kind, id, "userId" FROM ${ACTIVITY_TABLES[kind]}
   WHERE "publicId" = $2 AND "isPublic" ${kind === 'trace' ? 'AND "deletedAt" IS NULL' : ''}
     AND ${canComment('$1::int', '"userId"')}`;

export async function getActivity(userId: string, kind: TActivityKind, publicId: string) {
  const { rows } = await query<TEntryRow>(
    `WITH entries AS (${selectActivity(kind)})
     SELECT ${ENTRY_COLUMNS} FROM entries JOIN users ON users.id = entries."userId"`,
    [userId, publicId],
  );

  return (await fillEntries(rows))[0];
}

// Those who reacted, latest first, unless the user cannot see the activity
export async function getReactions(userId: string, kind: TActivityKind, publicId: string) {
  const { rows } = await query<TProfile>(
    `WITH activity AS (${selectActivity(kind)})
     SELECT ${PROFILE_COLUMNS}
     FROM activity JOIN reactions ON reactions.${ACTIVITY_IDS[kind]} = activity.id
       JOIN users ON users.id = reactions."userId"
     WHERE ${isFollower('users.id', 'activity."userId"')}
     ORDER BY reactions."createdAt" DESC, users.id`,
    [userId, publicId],
  );

  return rows;
}

export async function addReaction(userId: string, kind: TActivityKind, publicId: string) {
  await query(
    `WITH activity AS (${selectActivity(kind)})
     INSERT INTO reactions ("userId", ${ACTIVITY_IDS[kind]})
     SELECT $1, id FROM activity WHERE "userId" <> $1
     ON CONFLICT DO NOTHING`,
    [userId, publicId],
  );
}

export async function deleteReaction(userId: string, kind: TActivityKind, publicId: string) {
  await query(
    `DELETE FROM reactions USING ${ACTIVITY_TABLES[kind]} AS activity
     WHERE activity.id = reactions.${ACTIVITY_IDS[kind]} AND reactions."userId" = $1
       AND "publicId" = $2`,
    [userId, publicId],
  );
}

// Oldest first.
// shortcut: every one of them at once, to paginate when an activity has hundreds of comments
export async function getComments(userId: string, kind: TActivityKind, publicId: string) {
  const { rows } = await query<
    TProfile & { canDelete: boolean; createdAt: Date; id: string; text: string }
  >(
    `WITH activity AS (${selectActivity(kind)})
     SELECT comments.id, comments.text, comments."createdAt", ${PROFILE_COLUMNS},
       $1::int IN (comments."userId", activity."userId") AS "canDelete"
     FROM activity JOIN comments ON comments.${ACTIVITY_IDS[kind]} = activity.id
       JOIN users ON users.id = comments."userId"
     WHERE ${canComment('users.id', 'activity."userId"')}
     ORDER BY comments."createdAt", comments.id`,
    [userId, publicId],
  );

  return rows;
}

const COMMENTS_PER_DAY = 100;

// The id of the author when they are to be emailed: once a day at most for each activity
export async function addComment(
  userId: string,
  kind: TActivityKind,
  publicId: string,
  text: string,
) {
  return transaction(async (client) => {
    // One comment at a time, or simultaneous ones would not count each other
    await client.query('SELECT FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]);
    const { rows: counts } = await client.query<{ count: number }>(
      `SELECT count(*)::int FROM comments
       WHERE "userId" = $1 AND "createdAt" > now() - interval '1 day'`,
      [userId],
    );
    if ((counts[0]?.count ?? 0) >= COMMENTS_PER_DAY) return 'limited';

    const { rows } = await client.query<{ activityId: number }>(
      `WITH activity AS (${selectActivity(kind)})
       INSERT INTO comments ("userId", ${ACTIVITY_IDS[kind]}, text) SELECT $1, id, $3 FROM activity
       RETURNING ${ACTIVITY_IDS[kind]} AS "activityId"`,
      [userId, publicId, text],
    );
    if (!rows[0]) return 'not_found';

    const { rows: emailed } = await client.query<{ authorId: string }>(
      `UPDATE ${ACTIVITY_TABLES[kind]} SET "commentsEmailedAt" = now()
       WHERE id = $1 AND "userId" <> $2
         AND ("commentsEmailedAt" IS NULL OR "commentsEmailedAt" < now() - interval '1 day')
       RETURNING "userId"::text AS "authorId"`,
      [rows[0].activityId, userId],
    );

    return { emailedId: emailed[0]?.authorId };
  });
}

// By the one who wrote it, or the author of the activity
export async function deleteComment(userId: string, commentId: string) {
  await query(
    `DELETE FROM comments WHERE id = $2 AND ("userId" = $1
       OR "traceId" IN (SELECT id FROM traces WHERE "userId" = $1)
       OR "tripId" IN (SELECT id FROM trips WHERE "userId" = $1))`,
    [userId, commentId],
  );
}

const SEARCHES_PER_DAY = 50;
const SEARCH_RESULTS_MAX = 10;

// The other users with exactly this username, which is not unique, even if their profile is private
export async function searchUsers(userId: string, username: string) {
  const { rowCount } = await query(
    `UPDATE users SET "searchedOn" = current_date,
       "searchesCount" = CASE WHEN "searchedOn" = current_date THEN "searchesCount" ELSE 0 END + 1
     WHERE id = $1 AND ("searchedOn" IS DISTINCT FROM current_date OR "searchesCount" < $2)`,
    [userId, SEARCHES_PER_DAY],
  );
  if (!rowCount) return 'limited';

  const { rows } = await query<TProfile>(
    `SELECT ${PROFILE_COLUMNS} FROM users
     WHERE lower(username) = lower($2) AND id <> $1 ORDER BY id LIMIT $3`,
    [userId, username, SEARCH_RESULTS_MAX + 1],
  );

  return { hasMore: rows.length > SEARCH_RESULTS_MAX, users: rows.slice(0, SEARCH_RESULTS_MAX) };
}

const FOLLOW_REQUESTS_PER_DAY = 20;

// Whether it is the first request ever sent to this user: only that one is emailed and counted
export async function requestFollow(followerId: string, publicId: string) {
  return transaction(async (client) => {
    // One request at a time, or simultaneous ones would not count each other
    await client.query('SELECT FROM users WHERE id = $1 FOR UPDATE', [followerId]);
    const { rows } = await client.query<{ count: number; id: string; isKnown: boolean }>(
      `SELECT users.id::text, EXISTS (
           SELECT FROM follows WHERE "followerId" = $1 AND "followedId" = users.id
         ) AS "isKnown", (
           SELECT count(*)::int FROM follows
           WHERE "followerId" = $1 AND "createdAt" > now() - interval '1 day'
         ) AS count
       FROM users WHERE "publicId" = $2 AND id <> $1`,
      [followerId, publicId],
    );
    const followed = rows[0];
    if (!followed) return 'not_found';
    if (!followed.isKnown && followed.count >= FOLLOW_REQUESTS_PER_DAY) return 'limited';

    await client.query(
      `INSERT INTO follows ("followerId", "followedId") VALUES ($1, $2)
       ON CONFLICT ("followerId", "followedId") DO UPDATE SET status = 'pending'
       WHERE follows.status = 'none'`,
      [followerId, followed.id],
    );

    return { followedId: followed.id, isNew: !followed.isKnown };
  });
}

// Cancels the request, or stops following
export async function unfollow(followerId: string, publicId: string) {
  await query(
    `UPDATE follows SET status = 'none' FROM users
     WHERE users.id = "followedId" AND "followerId" = $1 AND "publicId" = $2`,
    [followerId, publicId],
  );
}

// The id of the new follower, unless the request was cancelled meanwhile
export async function acceptFollower(followedId: string, publicId: string) {
  const { rows } = await query<{ followerId: string }>(
    `UPDATE follows SET status = 'accepted' FROM users
     WHERE users.id = "followerId" AND "followedId" = $1 AND "publicId" = $2
       AND status = 'pending' AND NOT "isRefused"
     RETURNING "followerId"::text`,
    [followedId, publicId],
  );

  return rows[0]?.followerId;
}

// Refuses a request for good, or removes a follower, who can ask again
export async function removeFollower(followedId: string, publicId: string) {
  await query(
    `UPDATE follows SET "isRefused" = "isRefused" OR status = 'pending',
       status = CASE status WHEN 'accepted' THEN 'none' ELSE status END
     FROM users
     WHERE users.id = "followerId" AND "followedId" = $1 AND "publicId" = $2`,
    [followedId, publicId],
  );
}

// Those the user follows or asked to, and those who follow the user or ask to.
// shortcut: every one of them at once, to paginate when users have hundreds of followers
export async function getFollows(userId: string) {
  const { rows } = await query<
    TProfile & { canView: boolean; isFollower: boolean; status: 'accepted' | 'pending' }
  >(
    `SELECT ${PROFILE_COLUMNS}, links.status, "followedId" = $1 AS "isFollower",
       ${canView('$1')} AS "canView"
     FROM follows AS links
       JOIN users ON users.id = CASE "followedId" WHEN $1 THEN "followerId" ELSE "followedId" END
     WHERE status <> 'none'
       AND ("followerId" = $1 OR ("followedId" = $1 AND NOT "isRefused"))
     ORDER BY lower(users.username), users.id`,
    [userId],
  );

  return rows;
}
