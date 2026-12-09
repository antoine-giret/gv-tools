import { TrendUpIcon } from '@phosphor-icons/react/ssr';
import { TPeriod } from '@repo/models';
import { Ref } from 'react';

import { getComparison, getExportGain } from '../distance/comparison';
import { ExportHero, ExportHighlight, ExportLayout } from '../layouts/export';
import { statsMap, TValues } from '../types';

// Distance is the hero, so the summary row shows the other figures plus the best streak.
export const rowStats = [
  { key: 'activeDays', ...statsMap.activeDays },
  { key: 'journeys', ...statsMap.journeys },
  { key: 'duration', ...statsMap.duration },
  {
    key: 'maxActiveDaysInARow',
    label: 'de suite au plus',
    unit: 'jours',
    format: statsMap.activeDays.format,
  },
] as const;

export function GlobalStatsExport({
  ref,
  period,
  periodLabel,
  prevValues,
  values,
}: {
  period: TPeriod;
  periodLabel: string;
  prevValues: TValues | null | undefined;
  ref: Ref<HTMLDivElement>;
  values: TValues;
}) {
  const gain = getExportGain(period, values.distance, prevValues?.distance);

  return (
    <ExportLayout period={periodLabel} ref={ref}>
      <ExportHero unit="km" value={statsMap.distance.format(values.distance)} />
      <p className="mt-[40px] text-[44px] leading-tight">
        {getComparison(period, values.distance, undefined)}
      </p>
      {gain && <ExportHighlight Icon={TrendUpIcon}>{gain}</ExportHighlight>}
      <div className="my-auto grid grid-cols-2 gap-x-[64px] gap-y-[120px] border-t-2 border-line pt-[72px]">
        {rowStats.map(({ key, label, unit, format }) => {
          const value = values[key];
          const prevValue = prevValues?.[key];
          // only a gain is worth sharing
          const diff = prevValue === undefined ? 0 : value - prevValue;

          return (
            <div className="flex flex-col gap-[12px]" key={key}>
              <span className="font-display text-[190px] font-semibold leading-none">
                {format(value)}
              </span>
              <span className="text-[40px] text-muted">
                {unit} {label}
              </span>
              {diff > 0 && format(diff) !== '0' && (
                <span className="flex items-center gap-[12px] text-[36px] text-accent">
                  <TrendUpIcon className="size-[40px] shrink-0" />+{format(diff)} {unit}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </ExportLayout>
  );
}
