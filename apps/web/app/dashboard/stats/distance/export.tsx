import { TPeriod } from '@repo/models';
import { Ref } from 'react';

import { ExportHero, ExportLayout } from '../layouts/export';
import { statsMap, TValues } from '../types';

import { DistanceChart } from './chart';
import { getComparison } from './comparison';
import { DistanceHeader } from './header';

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
  return (
    <ExportLayout period={periodLabel} ref={ref}>
      <ExportHero unit="km" value={formatDistance(values.distance)} />
      <p className="mt-[40px] text-[44px] leading-tight">
        {getComparison(period, values.distance, prevValues?.distance, true)}
      </p>
      <div className="mt-[96px] flex min-h-0 grow flex-col gap-[48px]">
        <DistanceHeader exported period={period} values={values} />
        <DistanceChart exported period={period} setReady={setReady} values={values} />
      </div>
    </ExportLayout>
  );
}
