import { latLngToCell } from 'h3-js';
import { after } from 'next/server';

import { fetchGeovelo } from '../api/utils';

import {
  deleteConnection,
  deleteTracesExcept,
  getDueConnections,
  getGeoveloAccount,
  getPendingCommuteOccurrences,
  getPendingTraces,
  getStoredTraces,
  getTracesSyncedAt,
  getUser,
  saveCommuteOccurrences,
  saveCommutes,
  saveTrace,
  setConnectionSynced,
  setTracesSyncedAt,
  setTraceTypes,
  settlePendingCommuteOccurrence,
  settlePendingTrace,
  type TGeoveloAccount,
  type TTraceType,
  withAdvisoryLock,
} from './db';
import { simplifyLineString } from './geometry';

const H3_RESOLUTION = 8;
const PAGE_SIZE = 100;
const DETAILS_CONCURRENCY = 5;
const DAY_MS = 24 * 60 * 60 * 1000;
// A trace is only valid once cleaned by Geovelo, which may still happen during this delay
const CLEANING_DELAY_MS = 7 * DAY_MS;

type TTrace = {
  cleaned_version: number | null;
  distance: number | null;
  duration: number | null;
  id: number;
  label: string | null;
  start_datetime: string | null;
  title: string | null;
  vertical_gain: number | null;
};

type TTraceDetails = { end_datetime: string | null; geometry: GeoJSON.LineString | null };

type TReferenceTrip = {
  distance_in_meters_end_start: number | null;
  distance_in_meters_start_end: number | null;
  enabled: boolean;
  geo_end: GeoJSON.Point;
  geo_end_title: string | null;
  geo_start: GeoJSON.Point;
  geo_start_title: string | null;
  id: number;
};

type TOccurrence = {
  candidate: boolean;
  date: string;
  direction: 'OUTWARD' | 'RETURN';
  enabled: boolean;
  id: number;
  manually_created: boolean;
  user_trace: number | null;
};

type TSyncProgress = { page: number; pages: number | null };

export class GeoveloSyncError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const globalForSync = globalThis as unknown as {
  tracesSyncs?: Map<string, Promise<Date>>;
  tracesSyncsProgress?: Map<string, TSyncProgress>;
};
const inProgressSyncs = (globalForSync.tracesSyncs ??= new Map<string, Promise<Date>>());
// Pages processed by the sync in progress, out of the pages returned by Geovelo
const syncsProgress = (globalForSync.tracesSyncsProgress ??= new Map<string, TSyncProgress>());

// %d-%m-%Y, the format expected by Geovelo for custom periods
function formatDate(date: Date) {
  const [year, month, day] = date.toISOString().slice(0, 10).split('-');

  return `${day}-${month}-${year}`;
}

async function fetchJson<T>(endpoint: string, authorizationToken: string, search: string) {
  const response = await fetchGeovelo(endpoint, authorizationToken, search);
  if (!response.ok)
    throw new GeoveloSyncError(
      response.status,
      `Geovelo ${endpoint} responded ${response.status}: ${await response.text()}`,
    );

  return response.json() as Promise<T>;
}

// Labels of the Geovelo traces: commuting_status is a separate field used by the FMD
export const TRACE_TYPES: Record<string, TTraceType> = {
  DAILY: 'daily',
  PRO: 'commute',
  LEISURE: 'leisure',
  OTHER: 'other',
};

const toTraceType = ({ label }: TTrace) => TRACE_TYPES[label ?? ''] ?? null;

// The list endpoint rejects the geometry field, so the details are fetched trace by trace
async function saveTraces(account: TGeoveloAccount, traces: TTrace[]) {
  for (let i = 0; i < traces.length; i += DETAILS_CONCURRENCY) {
    await Promise.all(
      traces.slice(i, i + DETAILS_CONCURRENCY).map(async (trace) => {
        const details = await fetchJson<TTraceDetails>(
          `/v6/users/${encodeURIComponent(account.geoveloId)}/traces/${trace.id}`,
          account.token,
          `?${new URLSearchParams({ query: '{end_datetime, geometry}' })}`,
        );
        const geometry = details.geometry ? simplifyLineString(details.geometry) : null;

        await saveTrace(
          account.userId,
          {
            externalId: `${trace.id}`,
            title: trace.title || null,
            type: toTraceType(trace),
            startedAt: trace.start_datetime,
            endedAt: details.end_datetime,
            distance: trace.distance,
            duration: trace.duration,
            elevationGain: trace.vertical_gain,
            cleanedVersion: trace.cleaned_version,
            geometry,
          },
          // The heatmap only shows traces cleaned by Geovelo
          trace.cleaned_version === null ? [] : getTraceCells(details.geometry),
        );
      }),
    );
  }
}

// From the raw geometry: simplifying it could skip cells
function getTraceCells(geometry: GeoJSON.LineString | null | undefined) {
  const h3Indexes = new Set(
    (geometry?.coordinates ?? []).map(([lng, lat]) =>
      latLngToCell(lat as number, lng as number, H3_RESOLUTION),
    ),
  );

  return Array.from(h3Indexes);
}

async function syncUserTraces(account: TGeoveloAccount, full: boolean) {
  const syncStartedAt = new Date();
  const tracesSyncedAt = await getTracesSyncedAt(account.userId);
  // Ordered by creation so that new traces are appended to the last pages
  const search = new URLSearchParams({
    query: '{id, start_datetime, cleaned_version, label, title, distance, duration, vertical_gain}',
    ordering: 'created',
    page_size: `${PAGE_SIZE}`,
  });

  // The full sync lists every trace to find the deleted ones and the changed types
  if (tracesSyncedAt && !full) {
    // The filter is on dates only: widen it by a day to absorb timezones,
    // already stored traces are ignored on insert
    search.set('period', 'custom');
    search.set('field_name', 'created');
    search.set('date_start', formatDate(new Date(tracesSyncedAt.getTime() - DAY_MS)));
    search.set('date_end', formatDate(new Date(syncStartedAt.getTime() + DAY_MS)));
  }

  let syncedUntil = 0;
  // Start of the first trace waiting to be cleaned: the sync date must not go past it
  let pendingFrom = Infinity;
  const listedIds: string[] = [];
  const progress: TSyncProgress = { page: 0, pages: null };
  syncsProgress.set(account.userId, progress);

  for (let page = 1, hasNext = true; hasNext; page++) {
    search.set('page', `${page}`);
    const { count, results, next } = await fetchJson<{
      count?: number;
      next: string | null;
      results: TTrace[];
    }>(`/v6/users/${encodeURIComponent(account.geoveloId)}/traces`, account.token, `?${search}`);
    if (count !== undefined) progress.pages = Math.max(1, Math.ceil(count / PAGE_SIZE));

    const storedTraces = await getStoredTraces(
      account.userId,
      results.map(({ id }) => `${id}`),
    );
    listedIds.push(...results.map(({ id }) => `${id}`));

    // New traces, and the ones cleaned since they were stored
    await saveTraces(
      account,
      results.filter(
        ({ id, cleaned_version }) => storedTraces.get(`${id}`)?.cleanedVersion !== cleaned_version,
      ),
    );
    await setTraceTypes(
      account.userId,
      results
        .filter((trace) => {
          const stored = storedTraces.get(`${trace.id}`);

          return (
            stored &&
            stored.cleanedVersion === trace.cleaned_version &&
            stored.type !== toTraceType(trace)
          );
        })
        .map((trace) => ({ externalId: `${trace.id}`, type: toTraceType(trace) })),
    );

    // The creation date is not exposed, but a trace is created after it starts: the latest
    // start date processed is a lower bound of the creation of the traces left to sync
    for (const { start_datetime, cleaned_version } of results) {
      if (!start_datetime) continue;

      const startTime = new Date(start_datetime).getTime();
      if (cleaned_version === null && startTime > syncStartedAt.getTime() - CLEANING_DELAY_MS)
        pendingFrom = Math.min(pendingFrom, startTime);
      else syncedUntil = Math.max(syncedUntil, startTime);
    }
    if (syncedUntil)
      await setTracesSyncedAt(account.userId, new Date(Math.min(syncedUntil, pendingFrom)));

    progress.page = page;
    hasNext = !!next;
  }

  if (full) await deleteTracesExcept(account.userId, listedIds);
  await setTracesSyncedAt(account.userId, new Date(Math.min(syncStartedAt.getTime(), pendingFrom)));

  return syncStartedAt;
}

async function fetchAllPages<T>(endpoint: string, authorizationToken: string, search = '') {
  const results: T[] = [];

  for (let page = 1; ; page++) {
    const params = new URLSearchParams(search);
    params.set('page', `${page}`);
    const data = await fetchJson<{ next?: string | null; results: T[] }>(
      endpoint,
      authorizationToken,
      `?${params}`,
    );

    results.push(...data.results);
    if (!data.next) return results;
  }
}

const toDay = (date: Date) => date.toISOString().slice(0, 10);

// Geovelo detects and updates occurrences afterwards: the recent ones are synced every time
async function syncUserCommutes(account: TGeoveloAccount, full: boolean) {
  const userPath = `/v3/users/${encodeURIComponent(account.geoveloId)}`;
  const trips = await fetchAllPages<TReferenceTrip>(`${userPath}/reference_trips`, account.token);

  await saveCommutes(
    account.userId,
    trips.map((trip) => ({
      externalId: `${trip.id}`,
      home: trip.geo_start,
      homeTitle: trip.geo_start_title,
      work: trip.geo_end,
      workTitle: trip.geo_end_title,
      homeToWorkDistance: trip.distance_in_meters_start_end,
      workToHomeDistance: trip.distance_in_meters_end_start,
      enabled: trip.enabled,
    })),
  );

  const now = Date.now();
  const createdAt = full ? (await getUser(account.userId))?.createdAt : null;
  const start = new Date(createdAt ? createdAt : now - (full ? 20 * 365 : 30) * DAY_MS);
  // Widened by a day to absorb timezones
  const end = new Date(now + DAY_MS);

  // Disabled trips are not shown: their occurrences are not synced
  for (const trip of trips.filter(({ enabled }) => enabled))
    await syncCommuteOccurrences(account, `${trip.id}`, start, end);
}

// Replaces the occurrences of the commute between the two dates, both days included
export async function syncCommuteOccurrences(
  account: TGeoveloAccount,
  commuteExternalId: string,
  start: Date,
  end: Date,
) {
  const occurrences = await fetchAllPages<TOccurrence>(
    `/v3/users/${encodeURIComponent(account.geoveloId)}/reference_trips/${commuteExternalId}/occurrences`,
    account.token,
    `${new URLSearchParams({ period: 'custom', date_start: formatDate(start), date_end: formatDate(end) })}`,
  );

  await saveCommuteOccurrences(
    account.userId,
    commuteExternalId,
    toDay(start),
    toDay(end),
    occurrences.map((occurrence) => ({
      externalId: `${occurrence.id}`,
      // shortcut: keeps the day as written by Geovelo, assumed to be local
      date: occurrence.date.slice(0, 10),
      direction: occurrence.direction === 'OUTWARD' ? 'homeToWork' : 'workToHome',
      enabled: occurrence.enabled,
      candidate: occurrence.candidate,
      manual: occurrence.manually_created,
      traceExternalId: occurrence.user_trace === null ? null : `${occurrence.user_trace}`,
    })),
  );
}

async function writeGeovelo(endpoint: string, token: string, method: string, body?: object) {
  const response = await fetchGeovelo(endpoint, token, '', {
    method,
    body: body && JSON.stringify(body),
  });
  if (!response.ok)
    throw new GeoveloSyncError(
      response.status,
      `Geovelo ${method} ${endpoint} responded ${response.status}: ${await response.text()}`,
    );
}

const GEOVELO_LABELS = Object.fromEntries(
  Object.entries(TRACE_TYPES).map(([label, type]) => [type, label]),
) as Record<TTraceType, string>;

// Runs one change: a 404 drops it, a refused token stops the sync, other errors keep it for
// the next sync
async function pushChange(write: () => Promise<void>, settle: () => Promise<void>) {
  try {
    await write();
  } catch (err) {
    if (err instanceof GeoveloSyncError && err.status === 401) throw err;
    if (!(err instanceof GeoveloSyncError && err.status === 404)) {
      console.error('Pending change not sent to Geovelo', err);
      return false;
    }
  }
  await settle();

  return true;
}

// Sends the changes made in the app, before the sync reads Geovelo back
async function pushPendingChanges(account: TGeoveloAccount) {
  const { userId, token } = account;
  const userPath = (version: string) =>
    `/${version}/users/${encodeURIComponent(account.geoveloId)}`;

  for (const trace of await getPendingTraces(userId)) {
    const url = `${userPath('v6')}/traces/${trace.externalId}`;

    await pushChange(
      () =>
        trace.deleted
          ? writeGeovelo(url, token, 'DELETE')
          : writeGeovelo(url, token, 'PATCH', {
              title: trace.title ?? '',
              label: trace.type && GEOVELO_LABELS[trace.type],
            }),
      () => settlePendingTrace(trace.id, trace.pendingAt),
    );
  }

  for (const occurrence of await getPendingCommuteOccurrences(userId)) {
    const tripPath = `${userPath('v3')}/reference_trips/${occurrence.commuteExternalId}`;
    const url = `${tripPath}/occurrences/${occurrence.externalId}`;

    const pushed = await pushChange(
      async () => {
        // v4, the v3 create endpoint answers permission_denied
        if (occurrence.externalId === null)
          await writeGeovelo(`${userPath('v4')}/user_reference_trip_occurrences`, token, 'POST', {
            user_reference_trip: Number(occurrence.commuteExternalId),
            date: occurrence.date,
            direction: occurrence.direction === 'homeToWork' ? 'OUTWARD' : 'RETURN',
            enabled: true,
          });
        // Detected occurrences are only invalidated: Geovelo keeps them, disabled. Manual
        // ones are deleted, or they would come back as suggestions
        else if (!occurrence.enabled && occurrence.manual) await writeGeovelo(url, token, 'DELETE');
        else if (!occurrence.enabled) await writeGeovelo(url, token, 'PUT', { enabled: false });
        else {
          await writeGeovelo(url, token, 'PUT', { enabled: true });
          // A suggestion is confirmed on its trace
          if (occurrence.traceExternalId && !occurrence.manual)
            await writeGeovelo(
              `${userPath('v6')}/traces/${occurrence.traceExternalId}`,
              token,
              'PATCH',
              { commuting_status: 'COMMUTING' },
            );
        }
      },
      () => settlePendingCommuteOccurrence(occurrence.id, occurrence.pendingAt),
    );

    // Geovelo may change other occurrences of the day: read it back
    const day = new Date(`${occurrence.date}T00:00:00Z`);
    if (pushed) await syncCommuteOccurrences(account, occurrence.commuteExternalId, day, day);
  }
}

async function syncUser(account: TGeoveloAccount, full: boolean) {
  await pushPendingChanges(account);
  const syncedAt = await syncUserTraces(account, full);
  await syncUserCommutes(account, full);
  await setConnectionSynced(account.userId, full);

  return syncedAt;
}

// Concurrent calls for the same user share the sync in progress
export function syncTraces(account: TGeoveloAccount, full = false) {
  let sync = inProgressSyncs.get(account.userId);

  if (!sync) {
    sync = syncUser(account, full).finally(() => {
      inProgressSyncs.delete(account.userId);
      syncsProgress.delete(account.userId);
    });
    inProgressSyncs.set(account.userId, sync);
  }

  return sync;
}

// Sends the changes made in the app right away when Geovelo is linked, after the response
export function syncInBackground(userId: string) {
  after(() =>
    getGeoveloAccount(userId)
      .then((account) => account && syncTraces(account))
      .catch((err) => console.error('Background sync failed', err)),
  );
}

export function getTracesSyncProgress(userId: string) {
  return syncsProgress.get(userId) ?? null;
}

const SCHEDULED_SYNC_LOCK_ID = 727275;
const SCHEDULER_INTERVAL_MS = 5 * 60 * 1000;
const SYNC_INTERVAL_MS = 60 * 60 * 1000;

// Syncs the users not synced for an hour, and fully once a day. One process at a time
async function runScheduledSyncs() {
  const now = Date.now();

  await withAdvisoryLock(SCHEDULED_SYNC_LOCK_ID, async () => {
    const connections = await getDueConnections(
      new Date(now - SYNC_INTERVAL_MS),
      new Date(now - DAY_MS),
    );

    // One user at a time to spare the Geovelo API
    for (const { userId, geoveloId, token, full } of connections) {
      try {
        if (!token) throw new GeoveloSyncError(401, 'Stored token cannot be decrypted');
        await syncTraces({ userId, geoveloId, token }, full);
      } catch (err) {
        if (err instanceof GeoveloSyncError && err.status === 401) {
          await deleteConnection(userId);
        } else {
          console.error('Scheduled traces sync failed', err);
          // Retried in an hour rather than at every run
          await setConnectionSynced(userId, false);
        }
      }
    }
  });
}

export function startScheduledSyncs() {
  const globalForScheduler = globalThis as unknown as { tracesSyncScheduler?: NodeJS.Timeout };
  if (globalForScheduler.tracesSyncScheduler) return;

  let running = false;
  const run = () => {
    if (running) return;
    running = true;
    runScheduledSyncs()
      .catch((err) => console.error('Scheduled traces syncs failed', err))
      .finally(() => (running = false));
  };

  globalForScheduler.tracesSyncScheduler = setInterval(run, SCHEDULER_INTERVAL_MS);
  run();
}
