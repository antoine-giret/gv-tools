import { TPeriod } from '@repo/models';
import { Ref } from 'react';

import { ExportHero, ExportLayout } from '../layouts/export';
import { statsMap, TValues } from '../types';

import { DistanceChart } from './chart';
import { getComparison } from './comparison';
import { DistanceHeader, getDistanceAverage } from './header';

const { format: formatDistance } = statsMap.distance;

export function DistanceExport({
  ref,
  period,
  periodLabel,
  prevValues,
  values,
  setReady,
}: {
  period: TPeriod;
  periodLabel: string;
  prevValues: TValues | null | undefined;
  ref: Ref<HTMLDivElement>;
  setReady?: (ready: boolean) => void;
  values: TValues;
}) {
  const average = getDistanceAverage(period, values);

  return (
    <ExportLayout period={periodLabel} ref={ref}>
      <ExportHero unit="km" value={formatDistance(values.distance)} />
      <p className="mt-[40px] text-[44px] leading-tight">
        {getComparison(period, values.distance, prevValues?.distance, true)}{' '}
        <span className="text-muted">
          En moyenne {average.distance} {average.label}.
        </span>
      </p>
      <div className="my-auto flex flex-col gap-[48px]">
        <DistanceHeader exported period={period} values={values} />
        <div className="flex h-[720px] flex-col">
          <DistanceChart exported period={period} setReady={setReady} values={values} />
        </div>
      </div>
    </ExportLayout>
  );
}
