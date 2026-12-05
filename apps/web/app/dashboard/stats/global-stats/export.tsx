import { ArrowTrendingDownIcon, ArrowTrendingUpIcon } from '@heroicons/react/24/solid';
import { TPeriod } from '@repo/models';
import { Ref } from 'react';

import { getComparison } from '../distance/comparison';
import { ExportHero, ExportLayout } from '../layouts/export';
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
  return (
    <ExportLayout period={periodLabel} ref={ref}>
      <ExportHero unit="km" value={statsMap.distance.format(values.distance)} />
      <p className="mt-[40px] text-[44px] leading-tight">
        {getComparison(period, values.distance, prevValues?.distance)}
      </p>
      <div className="mt-auto grid grid-cols-2 gap-x-[64px] gap-y-[120px] border-t-[6px] border-foreground pt-[72px]">
        {rowStats.map(({ key, label, unit, format }) => {
          const value = values[key];
          const prevValue = prevValues?.[key];
          const diff = prevValue === undefined ? 0 : value - prevValue;
          const DiffIcon = diff < 0 ? ArrowTrendingDownIcon : ArrowTrendingUpIcon;

          return (
            <div className="flex flex-col gap-[12px]" key={key}>
              <span className="font-display text-[190px] font-semibold leading-none">
                {format(value)}
              </span>
              <span className="text-[40px] text-muted">
                {unit} {label}
              </span>
              {format(Math.abs(diff)) !== '0' && (
                <span
                  className={`flex items-center gap-[12px] text-[36px] ${diff < 0 ? 'text-red-300' : 'text-accent'}`}
                >
                  <DiffIcon className="size-[40px] shrink-0" />
                  {diff < 0 ? '-' : '+'}
                  {format(Math.abs(diff))} {unit}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </ExportLayout>
  );
}
