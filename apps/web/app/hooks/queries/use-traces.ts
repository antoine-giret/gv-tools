import { TPeriod, TUser } from '@repo/models';
import { useQuery } from '@tanstack/react-query';

import { fetchApi } from '../../utils/fetch-api';
import { getPeriodBounds } from '../../utils/period';

import { useTracesSync } from './use-traces-sync';

export function useTraces({ user, period }: { user: TUser | null | undefined; period: TPeriod }) {
  const userId = user?.id;
  // Refetched once the sync stored the new traces
  const { data: syncedAt } = useTracesSync(user);
  const { start, end } = getPeriodBounds(period);

  return useQuery<GeoJSON.FeatureCollection<GeoJSON.LineString>>({
    queryKey: ['traces', userId, start.toISOString(), end.toISOString(), syncedAt?.getTime()],
    queryFn: async () => {
      const searchParams = new URLSearchParams({
        start: start.toISOString(),
        end: end.toISOString(),
      });

      const response = await fetchApi(`/api/users/${userId}/simplified_traces?${searchParams}`);

      return response.json() as Promise<GeoJSON.FeatureCollection<GeoJSON.LineString>>;
    },
    enabled: !!userId,
  });
}
