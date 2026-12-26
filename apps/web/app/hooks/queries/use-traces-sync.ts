import { TUser } from '@repo/models';
import { useQuery } from '@tanstack/react-query';

import { ApiError, fetchApi } from '../../utils/fetch-api';

export function useTracesSync(user: TUser | null | undefined) {
  const userId = user?.id;

  return useQuery({
    queryKey: ['tracesSync', userId],
    queryFn: async ({ client }) => {
      const response = await fetchApi(`/api/users/${userId}/traces_sync`, { method: 'POST' });
      // Their distance comes from the traces
      client.invalidateQueries({ queryKey: ['bikes', userId] });

      const { traces_synced_at } = (await response.json()) as { traces_synced_at: string };

      return new Date(traces_synced_at);
    },
    enabled: !!userId,
    // Fetches the new traces when the user comes back to the app
    staleTime: 5 * 60 * 1000,
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.status === 401) && failureCount < 1,
  });
}

export function useTracesSyncProgress(user: TUser | null | undefined, syncing: boolean) {
  const userId = user?.id;

  return useQuery({
    queryKey: ['tracesSyncProgress', userId],
    queryFn: async () => {
      const response = await fetchApi(`/api/users/${userId}/traces_sync`);

      const { progress } = (await response.json()) as {
        progress: { page: number; pages: number | null } | null;
      };

      return progress;
    },
    enabled: !!userId && syncing,
    refetchInterval: 2000,
  });
}

// null until the sync knows how many pages it reads
export function getSyncPercent(
  progress: { page: number; pages: number | null } | null | undefined,
) {
  return progress?.pages ? Math.round((progress.page / progress.pages) * 100) : null;
}
