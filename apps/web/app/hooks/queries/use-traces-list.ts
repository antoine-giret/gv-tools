import { TPeriod, TUser } from '@repo/models';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchApi } from '../../utils/fetch-api';
import { getPeriodBounds } from '../../utils/period';
import type { TTracePhoto } from '../../utils/trace-photos';

import { useTracesSync } from './use-traces-sync';

export const traceTypes = ['daily', 'commute', 'leisure', 'sport', 'other'] as const;

export type TTraceType = (typeof traceTypes)[number];

// The shortest distance listed, in kilometers
export const traceDistances = ['50', '100'] as const;

export type TTraceDistance = (typeof traceDistances)[number];

export type TTraceItem = {
  bikeId: number | null;
  distance: number | null;
  duration: number | null;
  endedAt: string | null;
  geometry: GeoJSON.LineString | null;
  id: number;
  isPublic: boolean;
  photos: TTracePhoto[];
  publicId: string;
  source: string;
  startedAt: string | null;
  title: string | null;
  type: TTraceType | null;
};

export function useTracesList({
  user,
  period,
  title,
  type,
  bike,
  distance,
  page,
}: {
  // An id, or 'none' for the traces without a bike
  bike: string | null;
  distance: TTraceDistance | null;
  page: number;
  period: TPeriod;
  title: string;
  type: TTraceType | null;
  user: TUser | null | undefined;
}) {
  const userId = user?.id;
  // Refetched once the sync stored the new traces
  const { data: syncedAt } = useTracesSync(user);
  const { start, end } = getPeriodBounds(period);

  return useQuery({
    queryKey: [
      'tracesList',
      userId,
      start.toISOString(),
      end.toISOString(),
      title,
      type,
      bike,
      distance,
      page,
      syncedAt?.getTime(),
    ],
    queryFn: async () => {
      const searchParams = new URLSearchParams({
        start: start.toISOString(),
        end: end.toISOString(),
        title,
        page: `${page}`,
      });
      if (type) searchParams.set('type', type);
      if (bike) searchParams.set('bike', bike);
      if (distance) searchParams.set('distance', distance);

      const response = await fetchApi(`/api/users/${userId}/traces?${searchParams}`);

      return response.json() as Promise<{ count: number; pages: number; results: TTraceItem[] }>;
    },
    // Keeps the cards in place while the next page loads
    placeholderData: keepPreviousData,
    enabled: !!userId,
  });
}

// Everything computed from the traces, except the sync and the settings
const TRACES_QUERY_KEYS = [
  'tracesList',
  'trace',
  'traces',
  'stats',
  'h3Cells',
  'newH3Cells',
  'commuteToWorkOccurrences',
  'trips',
  // Their distance
  'bikes',
  // Its first trace
  'user',
];

export function useInvalidateTraces(userId: number | undefined) {
  const queryClient = useQueryClient();

  return () =>
    Promise.all(
      TRACES_QUERY_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key, userId] })),
    );
}

export function useUpdateTrace(user: TUser | null | undefined) {
  const userId = user?.id;
  const invalidate = useInvalidateTraces(userId);

  return useMutation({
    mutationFn: async ({
      id,
      ...trace
    }: {
      bikeId: number | null;
      id: number;
      isPublic: boolean;
      title: string;
      type: TTraceType;
    }) => {
      await fetchApi(`/api/users/${userId}/traces/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(trace),
      });
    },
    onSuccess: invalidate,
  });
}

export function useDeleteTrace(user: TUser | null | undefined) {
  const userId = user?.id;
  const invalidate = useInvalidateTraces(userId);

  return useMutation({
    mutationFn: async (id: number) => {
      await fetchApi(`/api/users/${userId}/traces/${id}`, { method: 'DELETE' });
    },
    onSuccess: invalidate,
  });
}
