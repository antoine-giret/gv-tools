import { TPeriod } from '@repo/models';

import { Skeleton } from '../../../components';
import { statsMap, TValues } from '../types';

import { DistanceChart } from './chart';
import { getComparison } from './comparison';
import { DistanceHeader } from './header';

const { format: formatDistance } = statsMap.distance;

export function Distance({
  period,
  prevValues,
  values,
}: {
  period: TPeriod;
  prevValues: TValues | null | undefined;
  values: TValues | undefined;
}) {
  return (
    <section aria-label="Distance parcourue" className="flex flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-3">
        {values ? (
          <p className="font-display text-[clamp(4.5rem,15cqw,11.5rem)] font-extrabold leading-[0.85] tracking-tight">
            {formatDistance(values.distance)}&nbsp;km
          </p>
        ) : (
          <div className="h-[clamp(4rem,13cqw,10rem)] w-[min(28rem,70cqw)] animate-pulse rounded-md bg-line" />
        )}
        {values ? (
          <p className="max-w-[34em] text-xl">
            {getComparison(period, values.distance, prevValues?.distance)}
          </p>
        ) : (
          <Skeleton size="lg" variant="text" width="w-[300px]" />
        )}
      </div>
      <DistanceHeader period={period} values={values} />
      <DistanceChart period={period} values={values} />
    </section>
  );
}
