import { ShareNetworkIcon } from '@phosphor-icons/react/ssr';
import { TPeriod } from '@repo/models';
import { useMemo, useState } from 'react';

import { Button, Skeleton } from '../../components';

import { DaysExport } from './days-export';
import { useExport } from './hooks/export';
import { SharePrompt } from './hooks/share-prompt';
import { statsMap, TValues, weekDays, weekDaysMap } from './types';

const { format: formatDistance } = statsMap.distance;

export function getBestWeekDay(values: TValues) {
  let index = 0;
  let distance = 0;
  weekDays.forEach((weekDay) => {
    const weekDayDistance = values.distancesByWeekDays[weekDay];
    if (weekDayDistance > distance) {
      index = weekDay;
      distance = weekDayDistance;
    }
  });

  return { index, distance };
}

export function WeekDaysBars({
  exported,
  values,
}: {
  exported?: boolean;
  values: TValues | undefined;
}) {
  const best = useMemo(() => values && getBestWeekDay(values), [values]);

  return (
    <div className={`flex flex-col ${exported ? 'gap-[32px] text-[40px]' : 'gap-2.5'}`}>
      {weekDays.map((index) => {
        const { label } = weekDaysMap[index];
        const value = values ? values.distancesByWeekDays[index] || 0 : undefined;
        const percentage =
          value !== undefined && best?.distance ? (value / best.distance) * 100 : undefined;

        return (
          <div
            className={`grid items-center ${exported ? 'grid-cols-[230px_1fr_230px] gap-[24px]' : 'grid-cols-[6rem_1fr_5rem] gap-3'}`}
            key={index}
          >
            <span className="capitalize">{label}</span>
            <span
              className={`overflow-hidden bg-subtle ${exported ? 'h-[56px] rounded-[8px]' : 'h-5 rounded-sm'}`}
            >
              {percentage !== undefined ? (
                <span
                  className={`block h-full ${index === best?.index ? (exported ? 'bg-record' : 'bg-accent') : 'bg-accent-fill'}`}
                  style={{ width: `${percentage}%` }}
                />
              ) : (
                <span className="block h-full w-1/2 animate-pulse bg-line" />
              )}
            </span>
            <span className="text-right font-semibold">
              {value !== undefined ? `${formatDistance(value)} km` : ''}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function Days({ period, values }: { period: TPeriod; values: TValues | undefined }) {
  const [downloading, setDownloading] = useState(false);
  const {
    subtitle: exportPeriod,
    setExportRef,
    pendingShare,
  } = useExport({ ready: true, title: 'jours', period, setDownloading });
  const best = useMemo(() => values && getBestWeekDay(values), [values]);

  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap gap-6 items-start justify-between">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-2xl font-semibold leading-tight">
              Selon le jour de la semaine
            </h2>
            {best === undefined ? (
              <Skeleton size="sm" variant="text" width="w-[200px]" />
            ) : (
              best.distance > 0 && (
                <p className="text-muted">
                  Jour le plus roulé : le {weekDaysMap[best.index].label}, avec{' '}
                  <span className="font-semibold text-foreground">
                    {formatDistance(best.distance)} km
                  </span>
                </p>
              )
            )}
          </div>
          <Button
            disabled={!values || downloading}
            Icon={ShareNetworkIcon}
            label="Exporter les jours"
            onClick={() => setDownloading(true)}
            variant="outlined"
          />
        </div>
        <WeekDaysBars values={values} />
      </div>
      {values && downloading && (
        <DaysExport periodLabel={exportPeriod} ref={setExportRef} values={values} />
      )}
      {pendingShare && <SharePrompt {...pendingShare} />}
    </>
  );
}
