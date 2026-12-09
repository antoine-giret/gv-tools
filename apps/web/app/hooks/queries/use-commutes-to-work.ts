import { TCommuteToWorkOccurence, TCommuteToWorkOccurencesMap, TPeriod, TUser } from '@repo/models';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchApi } from '../../utils/fetch-api';

export function useCommutesToWork({ user }: { user: TUser | null | undefined }) {
  const userId = user?.id;

  return useQuery({
    queryKey: ['commuteToWork', userId],
    queryFn: async () => {
      const response = await fetchApi(`/api/users/${userId}/reference_trips`);

      return response.json() as Promise<{
        results: Array<{
          id: number;
          distance_in_meters_end_start: number;
          distance_in_meters_start_end: number;
          enabled: boolean;
          geo_end: GeoJSON.Point;
          geo_end_title: string;
          geo_start: GeoJSON.Point;
          geo_start_title: string;
        }>;
      }>;
    },
    enabled: !!userId,
  });
}

type TOccurrence = {
  candidate: boolean;
  date: string;
  direction: 'OUTWARD' | 'RETURN';
  id: number;
  enabled: boolean;
  manually_created: boolean;
  user_reference_trip: number;
  user_trace: number | null;
};

export function useCommutesToWorkOccurrences({
  user,
  commuteToWorkIds,
  period,
}: {
  commuteToWorkIds: number[] | undefined;
  user: TUser | null | undefined;
  period: TPeriod;
}) {
  const userId = user?.id;
  const { startDate, endDate } = period;
  const startDateFormatted =
    startDate.toISOString().split('T')[0]?.split('-').reverse().join('-') || '';
  const endDateFormatted =
    endDate.toISOString().split('T')[0]?.split('-').reverse().join('-') || '';

  return useQuery({
    queryKey: [
      'commuteToWorkOccurrences',
      userId,
      startDateFormatted,
      endDateFormatted,
      commuteToWorkIds,
    ],
    queryFn: async () => {
      const searchParams = new URLSearchParams({
        period: 'custom',
        date_start: startDateFormatted,
        date_end: endDateFormatted,
      });

      const results = await Promise.all(
        commuteToWorkIds?.map(async (commuteToWorkId) => {
          const occurrences: TOccurrence[] = [];
          const pageParams = new URLSearchParams(searchParams);

          // Pages hold 200 occurrences: a year of commutes needs more than one
          for (let page = 1; ; page++) {
            pageParams.set('page', String(page));
            const response = await fetchApi(
              `/api/users/${userId}/reference_trips/${commuteToWorkId}/occurrences?${pageParams}`,
            );
            const { results, next } = (await response.json()) as {
              next: string | null;
              results: TOccurrence[];
            };

            occurrences.push(...results);
            if (!next) return occurrences;
          }
        }) || [],
      );

      return results.flat();
    },
    enabled: !!userId && !!commuteToWorkIds,
  });
}

type TOccurrencesData = ReturnType<typeof useCommutesToWorkOccurrences>['data'];

// Occurrences by day and direction, the ones the calendar shows first
export function toOccurrencesMap(data: TOccurrencesData): TCommuteToWorkOccurencesMap | undefined {
  const occurrences = data?.map<TCommuteToWorkOccurence>(
    ({
      id,
      user_reference_trip: commuteToWorkId,
      user_trace: userTraceId,
      date,
      direction,
      enabled,
      candidate,
      manually_created: manual,
    }) => ({
      id,
      userTraceId,
      commuteToWorkId,
      date: new Date(date),
      direction: direction === 'OUTWARD' ? 'homeToWork' : 'workToHome',
      enabled,
      candidate,
      manual,
      order: enabled ? (candidate ? 2 : 1) : 3,
    }),
  );

  return occurrences?.reduce<TCommuteToWorkOccurencesMap>((res, occurrence) => {
    const { date, direction } = occurrence;
    const day = date.toISOString().split('T')[0];
    if (direction === 'homeToWork') {
      if (!res[day]) {
        res[day] = { homeToWork: [occurrence], workToHome: [] };
      } else {
        res[day].homeToWork.push(occurrence);
        res[day].homeToWork.sort((a, b) => a.order - b.order);
      }
    } else {
      if (!res[day]) {
        res[day] = { homeToWork: [], workToHome: [occurrence] };
      } else {
        res[day].workToHome.push(occurrence);
        res[day].workToHome.sort((a, b) => a.order - b.order);
      }
    }

    return res;
  }, {});
}

// Detected occurrences are only invalidated: the backend keeps them, disabled. Manual ones
// are deleted, or they would come back as suggestions
export function useDisableOccurrence(user: TUser | null | undefined) {
  const userId = user?.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, commuteToWorkId, manual }: TCommuteToWorkOccurence) => {
      const url = `/api/users/${userId}/reference_trips/${commuteToWorkId}/occurrences/${id}`;

      if (manual) await fetchApi(url, { method: 'DELETE' });
      else
        await fetchApi(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: false }),
        });
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['commuteToWorkOccurrences', userId] }),
  });
}

// Turns a suggestion into a validated commute: a disabled occurrence is enabled again,
// a candidate one is confirmed on its trace
export function useAddOccurrence(user: TUser | null | undefined) {
  const userId = user?.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      commuteToWorkId,
      enabled,
      candidate,
      userTraceId,
    }: TCommuteToWorkOccurence) => {
      if (!enabled)
        await fetchApi(
          `/api/users/${userId}/reference_trips/${commuteToWorkId}/occurrences/${id}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enabled: true }),
          },
        );
      if (candidate && userTraceId)
        await fetchApi(`/api/users/${userId}/traces/${userTraceId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ commuting_status: 'COMMUTING' }),
        });
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['commuteToWorkOccurrences', userId] }),
  });
}

// Creates a manual occurrence on a day without any detected trip
export function useCreateOccurrence(user: TUser | null | undefined) {
  const userId = user?.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      commuteToWorkId,
      date,
      direction,
    }: {
      commuteToWorkId: number;
      date: string;
      direction: TCommuteToWorkOccurence['direction'];
    }) => {
      await fetchApi(`/api/users/${userId}/user_reference_trip_occurrences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_reference_trip: commuteToWorkId,
          date,
          direction: direction === 'homeToWork' ? 'OUTWARD' : 'RETURN',
          enabled: true,
        }),
      });
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['commuteToWorkOccurrences', userId] }),
  });
}

export function useTrace({
  user,
  traceId,
}: {
  traceId: number | null;
  user: TUser | null | undefined;
}) {
  const userId = user?.id;

  return useQuery({
    queryKey: ['trace', userId, traceId],
    queryFn: async () => {
      const response = await fetchApi(`/api/users/${userId}/traces/${traceId}`);

      return response.json() as Promise<{
        distance: number | null;
        duration: number;
        end_datetime: string | null;
        geometry: GeoJSON.LineString;
        start_datetime: string | null;
      }>;
    },
    enabled: !!userId && !!traceId,
  });
}
