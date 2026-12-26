import { TPeriod } from '@repo/models';
import { match } from 'ts-pattern';

import { Skeleton } from '../../components';
import { formatWeek } from '../../utils/period';
import { formatNumber } from '../../utils/stats';
import { statsMap } from '../stats/types';

function getSentence({
  distance,
  exploredZones,
  newZones,
  period,
}: {
  distance: number;
  exploredZones: number;
  newZones: number | undefined;
  period: TPeriod;
}) {
  const when = match(period.type)
    .with('allTime', () => 'depuis le début')
    .with('week', () => formatWeek(period))
    .otherwise(
      () =>
        `en ${new Intl.DateTimeFormat('fr', period.type === 'year' ? { year: 'numeric' } : { month: 'long', year: 'numeric' }).format(period.startDate)}`,
    );
  const label = exploredZones > 1 ? 'zones explorées' : 'zone explorée';
  const news =
    newZones === undefined
      ? ''
      : newZones === 0
        ? ', aucune nouvelle'
        : `, dont ${formatNumber(newZones)} ${newZones > 1 ? 'nouvelles' : 'nouvelle'}`;

  return `${label} ${when}${news}, sur ${statsMap.distance.format(distance)} km parcourus.`;
}

export function HeatmapHero({
  distance,
  exploredZones,
  newZones,
  period,
}: {
  distance: number | undefined;
  exploredZones: number | undefined;
  // undefined while loading, or for allTime which has no previous period
  newZones: number | undefined;
  period: TPeriod;
}) {
  const ready =
    distance !== undefined &&
    exploredZones !== undefined &&
    (period.type === 'allTime' || newZones !== undefined);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {exploredZones !== undefined ? (
        <p className="font-display text-[clamp(4rem,12cqw,8.5rem)] font-extrabold leading-[0.85] tracking-tight">
          {formatNumber(exploredZones)}
        </p>
      ) : (
        <div className="h-[clamp(3.5rem,10cqw,7.5rem)] w-[min(16rem,50cqw)] animate-pulse rounded-md bg-line" />
      )}
      {ready ? (
        <p className="max-w-[34em] text-xl">
          {getSentence({
            distance,
            exploredZones,
            newZones: period.type === 'allTime' ? undefined : newZones,
            period,
          })}
        </p>
      ) : (
        <Skeleton size="lg" variant="text" width="w-[300px]" />
      )}
    </div>
  );
}
