import { TPeriod, TUser } from '@repo/models';
import { useMemo } from 'react';

import {
  toOccurrencesMap,
  useCommutesToWorkOccurrences,
} from '../../hooks/queries/use-commutes-to-work';
import { fromDayKey, getCycle, getPeriodConfigs, TFmdConfig, toDayKey } from '../../utils/fmd';

// The occurrences of the yearly cycles of the month's configs, whose caps need every day of the cycle
export function useCyclesOccurrences({
  user,
  configs,
  period,
  commuteToWorkIds,
}: {
  commuteToWorkIds: number[] | undefined;
  configs: TFmdConfig[] | undefined;
  period: TPeriod;
  user: TUser | null | undefined;
}) {
  const cyclesPeriod = useMemo<TPeriod | undefined>(() => {
    const monthStart = toDayKey(period.startDate);
    const monthEnd = toDayKey(period.endDate);
    const bounds = getPeriodConfigs(configs ?? [], monthStart, monthEnd)
      .filter(({ type }) => type !== 'fixed')
      // A month may cross the start of a new cycle: from the first cycle to the last one
      .flatMap((config) => {
        const { startDate, endDate } = config;

        return [
          getCycle(config, startDate > monthStart ? startDate : monthStart).start,
          getCycle(config, endDate && endDate < monthEnd ? endDate : monthEnd).end,
        ];
      })
      .sort();
    if (bounds.length === 0) return undefined;

    return {
      type: 'year',
      startDate: fromDayKey(bounds[0] as string),
      endDate: fromDayKey(bounds.at(-1) as string),
    };
  }, [configs, period]);

  const { data } = useCommutesToWorkOccurrences({
    user,
    period: cyclesPeriod ?? period,
    commuteToWorkIds: cyclesPeriod ? commuteToWorkIds : undefined,
  });

  return useMemo(() => toOccurrencesMap(data), [data]);
}
