import type { TCommuteToWorkOccurence } from '@repo/models';

import { fetchGeovelo } from '../api/utils';

import { getCommute, getCommuteOccurrence } from './db';
import { GeoveloSyncError, syncCommuteOccurrences } from './traces-sync';

// Changes are written on Geovelo, which still detects the commutes, then read back from it
export async function writeGeovelo(endpoint: string, token: string, method: string, body?: object) {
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

const fromDay = (day: string) => new Date(`${day}T00:00:00Z`);

// Returns false when the occurrence is not found
export async function setOccurrenceEnabled(
  geoveloId: string,
  token: string,
  occurrenceId: number,
  enabled: boolean,
) {
  const occurrence = await getCommuteOccurrence(geoveloId, occurrenceId);
  if (!occurrence) return false;

  const userPath = `/v3/users/${encodeURIComponent(geoveloId)}`;
  const url = `${userPath}/reference_trips/${occurrence.commuteExternalId}/occurrences/${occurrence.externalId}`;

  if (!enabled) {
    // Detected occurrences are only invalidated: Geovelo keeps them, disabled. Manual ones
    // are deleted, or they would come back as suggestions
    if (occurrence.manual) await writeGeovelo(url, token, 'DELETE');
    else await writeGeovelo(url, token, 'PUT', { enabled: false });
  } else {
    if (!occurrence.enabled) await writeGeovelo(url, token, 'PUT', { enabled: true });
    // A suggestion is confirmed on its trace
    if (occurrence.candidate && occurrence.traceExternalId)
      await writeGeovelo(
        `/v6/users/${encodeURIComponent(geoveloId)}/traces/${occurrence.traceExternalId}`,
        token,
        'PATCH',
        { commuting_status: 'COMMUTING' },
      );
  }

  const day = fromDay(occurrence.date);
  await syncCommuteOccurrences(geoveloId, token, occurrence.commuteExternalId, day, day);

  return true;
}

// Returns false when the commute is not found
export async function createOccurrence(
  geoveloId: string,
  token: string,
  {
    commuteId,
    date,
    direction,
  }: { commuteId: number; date: string; direction: TCommuteToWorkOccurence['direction'] },
) {
  const commute = await getCommute(geoveloId, commuteId);
  if (!commute) return false;

  // v4, the v3 create endpoint answers permission_denied
  await writeGeovelo(
    `/v4/users/${encodeURIComponent(geoveloId)}/user_reference_trip_occurrences`,
    token,
    'POST',
    {
      user_reference_trip: Number(commute.externalId),
      date,
      direction: direction === 'homeToWork' ? 'OUTWARD' : 'RETURN',
      enabled: true,
    },
  );

  const day = fromDay(date);
  await syncCommuteOccurrences(geoveloId, token, commute.externalId, day, day);

  return true;
}
