import { TPeriod, TUser } from '@repo/models';
import { useQuery } from '@tanstack/react-query';

import { fetchApi } from '../../utils/fetch-api';
import { getPeriodBounds } from '../../utils/period';

import { useTracesSync } from './use-traces-sync';

export type TStatsData = {
  count: number;
  data: Array<{ count: number; distance: number; duration: number; unit: string }>;
  distance: number;
  duration: number;
};

export function useStats({
  user,
  period,
}: {
  user: TUser | null | undefined;
  period: TPeriod | null;
}) {
  const userId = user?.id;
  // Refetched once the sync stored the new traces
  const { data: syncedAt } = useTracesSync(user);
  const bounds = period && getPeriodBounds(period);
  const start = bounds?.start.toISOString() ?? '';
  const end = bounds?.end.toISOString() ?? '';

  return useQuery({
    queryKey: ['stats', userId, start, end, syncedAt?.getTime()],
    queryFn: async () => {
      const searchParams = new URLSearchParams({ start, end });

      const response = await fetchApi(`/api/users/${userId}/stats_traces?${searchParams}`);

      return response.json() as Promise<TStatsData>;
    },
    enabled: !!userId && !!period,
  });
}
