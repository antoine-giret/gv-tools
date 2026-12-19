import { TrendUpIcon } from '@phosphor-icons/react/ssr';
import { TPeriod } from '@repo/models';
import { Ref } from 'react';

import { ExportHero, ExportHighlight, ExportLayout } from '../layouts/export';
import { statsMap, TValues } from '../types';

import { DistanceChart } from './chart';
import { getComparison, getExportGain } from './comparison';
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
  const gain = getExportGain(period, values.distance, prevValues?.distance);

  return (
    <ExportLayout period={periodLabel} ref={ref}>
      <ExportHero unit="km" value={formatDistance(values.distance)} />
      <p className="mt-[24px] text-[44px] leading-tight">
        {getComparison(period, values.distance, undefined)}
      </p>
      {gain && <ExportHighlight Icon={TrendUpIcon}>{gain}</ExportHighlight>}
      <div className="my-auto flex flex-col gap-[48px] pt-[32px]">
        <div className="flex h-[720px] flex-col">
          <DistanceChart exported period={period} setReady={setReady} values={values} />
        </div>
        <div className="flex flex-col gap-[16px]">
          <DistanceHeader exported period={period} values={values} />
          <p className="text-[36px] text-muted">
            En moyenne {average.distance} {average.label}
          </p>
        </div>
      </div>
    </ExportLayout>
  );
}
