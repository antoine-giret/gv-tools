import { BicycleIcon, TrendUpIcon } from '@phosphor-icons/react/ssr';
import { TPeriod } from '@repo/models';
import { Ref } from 'react';

import { getExportGain } from '../distance/comparison';
import { ExportHero, ExportHighlight, ExportLayout } from '../layouts/export';
import { statsMap, TValues } from '../types';

import { getCo2Saved, getEquivalence, getProfile, getTops } from './recap';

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

// Shorter labels than the page: four of them share one row of the image.
const exportLabels = {
  activeDays: 'jours actifs',
  journeys: 'trajets',
  duration: 'heures en selle',
  maxActiveDaysInARow: 'jours de suite au plus',
};

export function GlobalStatsExport({
  ref,
  period,
  periodLabel,
  prevValues,
  values,
  newZones,
}: {
  newZones: number | undefined;
  period: TPeriod;
  periodLabel: string;
  prevValues: TValues | null | undefined;
  ref: Ref<HTMLDivElement>;
  values: TValues;
}) {
  const gain = getExportGain(period, values.distance, prevValues?.distance);
  const equivalence = getEquivalence(values.distance);
  const profile = getProfile(period, values);
  const tops = getTops(period, values);
  const co2 = getCo2Saved(values.distance);
  const tiles = [
    newZones ? { value: newZones.toString(), label: 'nouvelles zones explorées' } : null,
    co2 ? { value: co2, label: 'de CO₂ évités' } : null,
  ].filter((tile) => tile !== null);

  return (
    <ExportLayout
      brand
      period={
        period.type === 'year' ? `Mon année ${period.startDate.getFullYear()} à vélo` : periodLabel
      }
      ref={ref}
    >
      <ExportHero unit="km" value={statsMap.distance.format(values.distance)} />
      {equivalence && <p className="mt-[24px] text-[44px] leading-tight">{equivalence}</p>}
      {gain && <ExportHighlight Icon={TrendUpIcon}>{gain}</ExportHighlight>}
      <div className="my-auto flex flex-col gap-[40px] pt-[32px]">
        {profile && (
          <div className="flex items-center justify-between gap-[32px] rounded-[32px] bg-accent px-[48px] py-[32px] text-on-accent">
            <div className="flex flex-col gap-[8px]">
              <span className="text-[30px] font-semibold uppercase tracking-wider">Mon profil</span>
              <span className="font-display text-[72px] font-extrabold leading-[0.95]">
                {profile.name}
              </span>
              <span className="text-[32px] font-medium">{profile.detail}</span>
            </div>
            <BicycleIcon className="size-[120px] shrink-0" weight="bold" />
          </div>
        )}
        {tops.length > 0 && (
          <div className="grid grid-cols-2 gap-[64px]">
            {tops.map(({ title, items }) => (
              <div className="flex flex-col gap-[14px]" key={title}>
                <span className="text-[30px] font-semibold uppercase tracking-wider text-muted">
                  {title}
                </span>
                {items.map(({ label, distance }, index) => (
                  <div
                    className="flex items-baseline gap-[20px] border-t-2 border-line pt-[16px]"
                    key={label}
                  >
                    <span className="w-[36px] font-display text-[48px] font-extrabold text-accent">
                      {index + 1}
                    </span>
                    <span className="grow truncate text-[42px] font-semibold">{label}</span>
                    <span className="text-[32px] text-muted">
                      {statsMap.distance.format(distance)} km
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
        <div className="grid grid-cols-4 gap-[32px] border-t-2 border-line pt-[48px]">
          {rowStats.map(({ key, format }) => (
            <div className="flex flex-col gap-[4px]" key={key}>
              <span className="font-display text-[88px] font-bold leading-none">
                {format(values[key])}
              </span>
              <span className="text-[26px] leading-tight text-muted">{exportLabels[key]}</span>
            </div>
          ))}
        </div>
        {tiles.length > 0 && (
          <div className="flex gap-[24px]">
            {tiles.map(({ value, label }) => (
              <p
                className="m-0 flex flex-1 flex-col rounded-[24px] bg-subtle px-[32px] py-[20px] text-[30px] leading-tight"
                key={label}
              >
                <span className="font-display text-[52px] font-extrabold text-accent">{value}</span>
                {label}
              </p>
            ))}
          </div>
        )}
      </div>
    </ExportLayout>
  );
}
