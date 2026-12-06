import { TCommuteToWorkOccurencesMap, TPeriod } from '@repo/models';

import { Skeleton } from '../../components';
import { getWeekdays, TFmdConfig } from '../../utils/fmd';

import { getCommuteStatus } from './calendar/day';

function getCounts(
  period: TPeriod,
  occurrencesMap: TCommuteToWorkOccurencesMap,
  configs: TFmdConfig[] | undefined,
) {
  let workingDays = 0;
  let validated = 0;
  let candidates = 0;
  const day = new Date(period.startDate);

  // Same days and same status as the calendar: holidays are not taken out
  while (day.getTime() <= period.endDate.getTime()) {
    const key = day.toISOString().split('T')[0] as string;
    if (getWeekdays(configs, key).includes(day.getDay())) {
      ++workingDays;
      const occurrences = occurrencesMap[key];
      for (const direction of ['homeToWork', 'workToHome'] as const) {
        const status = occurrences ? getCommuteStatus(occurrences[direction]) : 'missing';
        if (status === 'validated') ++validated;
        if (status === 'candidate') ++candidates;
      }
    }
    day.setDate(day.getDate() + 1);
  }

  return { workingDays, validated, candidates };
}

export function FMDHero({
  configs,
  occurrencesMap,
  period,
}: {
  configs: TFmdConfig[] | undefined;
  occurrencesMap: TCommuteToWorkOccurencesMap | undefined;
  period: TPeriod;
}) {
  if (!occurrencesMap)
    return (
      <div className="flex flex-col gap-3">
        <div className="h-[clamp(3.5rem,10cqw,7.5rem)] w-[min(12rem,40cqw)] animate-pulse rounded-md bg-line" />
        <Skeleton size="lg" variant="text" width="w-[300px]" />
      </div>
    );

  const { workingDays, validated, candidates } = getCounts(period, occurrencesMap, configs);
  const month = new Intl.DateTimeFormat('fr', { month: 'long', year: 'numeric' }).format(
    period.startDate,
  );

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="font-display text-[clamp(4rem,12cqw,8.5rem)] font-extrabold leading-[0.85] tracking-tight">
        {validated}
      </p>
      <p className="max-w-[34em] text-xl">
        {validated > 1 ? 'trajets vélotaf validés' : 'trajet vélotaf validé'} en {month}, sur{' '}
        {workingDays} jours applicables.
        {candidates > 0 &&
          ` ${candidates} ${candidates > 1 ? 'trajets restent' : 'trajet reste'} à valider.`}
      </p>
    </div>
  );
}
