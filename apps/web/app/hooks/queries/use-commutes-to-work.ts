import {
  TCommuteToWork,
  TCommuteToWorkOccurence,
  TCommuteToWorkOccurencesMap,
  TPeriod,
  TUser,
} from '@repo/models';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { TCommuteSave } from '../../utils/commutes';
import { ApiError, fetchApi } from '../../utils/fetch-api';
import { getPeriodBounds } from '../../utils/period';
import type { TTracePhoto } from '../../utils/trace-photos';

import type { TTraceType } from './use-traces-list';
import { useTracesSync } from './use-traces-sync';

// Archived commutes included: their past still counts
export function useCommutesToWork({ user }: { user: TUser | null | undefined }) {
  const userId = user?.id;
  // Refetched once the sync stored the changes
  const { data: syncedAt } = useTracesSync(user);

  return useQuery({
    queryKey: ['commuteToWork', userId, syncedAt?.getTime()],
    queryFn: async () => {
      const response = await fetchApi(`/api/users/${userId}/commutes`);

      return response.json() as Promise<TCommuteToWork[]>;
    },
    enabled: !!userId,
  });
}

// The commutes and their occurrences both change: a saved commute is matched with the traces
function useCommuteMutation<T>(
  user: TUser | null | undefined,
  getRequest: (variables: T) => { path?: string; method: string; body?: object },
) {
  const userId = user?.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (variables: T) => {
      const { path = '', method, body } = getRequest(variables);
      await fetchApi(`/api/users/${userId}/commutes${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body),
      });
    },
    onSuccess: () =>
      Promise.all(
        ['commuteToWork', 'commuteToWorkOccurrences'].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key, userId] }),
        ),
      ),
  });
}

export const useSaveCommute = (user: TUser | null | undefined) =>
  useCommuteMutation(user, ({ id, ...body }: TCommuteSave & { id?: number }) => ({
    path: id ? `/${id}` : '',
    method: id ? 'PUT' : 'POST',
    body,
  }));

// Archives the commute after that day, or takes it up again with null
export const useSetCommuteEndDate = (user: TUser | null | undefined) =>
  useCommuteMutation(user, ({ id, endDate }: { id: number; endDate: string | null }) => ({
    path: `/${id}`,
    method: 'PATCH',
    body: { endDate },
  }));

export const useDeleteCommute = (user: TUser | null | undefined) =>
  useCommuteMutation(user, (id: number) => ({ path: `/${id}`, method: 'DELETE' }));

export function useAddressSearch(user: TUser | null | undefined, query: string) {
  const userId = user?.id;

  return useQuery({
    queryKey: ['addressSearch', userId, query],
    queryFn: async () => {
      const response = await fetchApi(`/api/users/${userId}/geocode`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });

      return response.json() as Promise<{ label: string; point: [number, number] }[]>;
    },
    enabled: !!userId && query.length >= 3,
    // Keeps the results in place while typing
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    retry: false,
  });
}

type TOccurrence = Omit<TCommuteToWorkOccurence, 'date' | 'order'> & { date: string };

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
  const { data: syncedAt } = useTracesSync(user);
  const { start, end } = getPeriodBounds(period);

  return useQuery({
    queryKey: [
      'commuteToWorkOccurrences',
      userId,
      start.toISOString(),
      end.toISOString(),
      syncedAt?.getTime(),
    ],
    queryFn: async () => {
      const searchParams = new URLSearchParams({
        start: start.toISOString(),
        end: end.toISOString(),
      });
      const response = await fetchApi(`/api/users/${userId}/commute_occurrences?${searchParams}`);

      return response.json() as Promise<TOccurrence[]>;
    },
    // Waits for the commutes, or for the caller to need the occurrences
    enabled: !!userId && !!commuteToWorkIds,
  });
}

type TOccurrencesData = ReturnType<typeof useCommutesToWorkOccurrences>['data'];

// Occurrences by day and direction, the ones the calendar shows first
export function toOccurrencesMap(data: TOccurrencesData): TCommuteToWorkOccurencesMap | undefined {
  return data?.reduce<TCommuteToWorkOccurencesMap>((res, { date: day, ...occurrence }) => {
    const { direction, status } = occurrence;
    const value: TCommuteToWorkOccurence = {
      ...occurrence,
      date: new Date(day),
      order: { validated: 1, potential: 2, refused: 3 }[status],
    };

    res[day] ??= { homeToWork: [], workToHome: [] };
    res[day][direction].push(value);
    res[day][direction].sort((a, b) => a.order - b.order);

    return res;
  }, {});
}

function useSetOccurrenceEnabled(user: TUser | null | undefined, enabled: boolean) {
  const userId = user?.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id }: TCommuteToWorkOccurence) => {
      await fetchApi(`/api/users/${userId}/commute_occurrences/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['commuteToWorkOccurrences', userId] }),
  });
}

export const useDisableOccurrence = (user: TUser | null | undefined) =>
  useSetOccurrenceEnabled(user, false);

// Turns a suggestion, or a refused one, into a validated commute
export const useAddOccurrence = (user: TUser | null | undefined) =>
  useSetOccurrenceEnabled(user, true);

// Creates a manual occurrence on a day without any detected trip
export function useCreateOccurrence(user: TUser | null | undefined) {
  const userId = user?.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (occurrence: {
      commuteToWorkId: number;
      date: string;
      direction: TCommuteToWorkOccurence['direction'];
    }) => {
      await fetchApi(`/api/users/${userId}/commute_occurrences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(occurrence),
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
        bike_id: number | null;
        distance: number | null;
        duration: number;
        end_datetime: string | null;
        geometry: GeoJSON.LineString;
        is_public: boolean;
        photos: TTracePhoto[];
        public_id: string;
        source: string;
        start_datetime: string | null;
        title: string | null;
        type: TTraceType | null;
      }>;
    },
    // A deleted trace stays deleted
    retry: (failureCount, error) =>
      !(error instanceof ApiError && [401, 404].includes(error.status)) && failureCount < 3,
    enabled: !!userId && !!traceId,
  });
}
